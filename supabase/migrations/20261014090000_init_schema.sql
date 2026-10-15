-- Explain: initial schema
--
-- Countries are a lookup *table*, not a Postgres enum, so adding an EU country
-- later is an INSERT (or a flip of `is_active`) rather than a migration.
-- Every letter and every source carries a NOT NULL `country_code`.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- countries
-- ---------------------------------------------------------------------------

create table public.countries (
  code            text primary key check (code ~ '^[A-Z]{2}$'),
  name_en         text not null,
  name_local      text,
  default_locale  text not null,
  is_eu           boolean not null default false,
  is_active       boolean not null default false,
  created_at      timestamptz not null default now()
);

comment on table public.countries is
  'ISO 3166-1 alpha-2 country codes. `EU` is also stored here as an exceptional reservation, for EU-wide sources that belong to no single country.';
comment on column public.countries.default_locale is
  'BCP 47 tag used to pick a UI locale for this country, e.g. de.';
comment on column public.countries.is_active is
  'False means seeded but not launched: the country exists for planning, but no letters should be accepted for it yet.';

-- ---------------------------------------------------------------------------
-- users  (profile rows; credentials stay in auth.users)
-- ---------------------------------------------------------------------------

create table public.users (
  id                uuid primary key references auth.users (id) on delete cascade,
  email             text,
  display_name      text,
  country_code      text references public.countries (code),
  preferred_locale  text not null default 'en',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.users is
  'Application profile for an authenticated user. The row id *is* auth.users.id; Supabase Auth owns credentials and sessions.';
comment on column public.users.preferred_locale is
  'Overrides browser negotiation; expected to be one of the locales in src/i18n/routing.ts.';

create index users_country_code_idx on public.users (country_code);

create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- Create the profile row whenever Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- letters
-- ---------------------------------------------------------------------------

create table public.letters (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.users (id) on delete cascade,
  country_code    text not null references public.countries (code),
  title           text,
  sender          text,
  reference_code  text,
  language        text,
  document_date   date,
  received_on     date,
  original_text   text,
  explanation     text,
  status          text not null default 'uploaded'
                    check (status in ('uploaded', 'processing', 'explained', 'failed', 'archived')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.letters is
  'An official letter a user wants explained. `country_code` is required: it decides which rules and sources apply.';
comment on column public.letters.sender is 'Issuing authority, e.g. Bundesagentur für Arbeit.';
comment on column public.letters.reference_code is 'The authority''s own file or reference number, as printed on the letter.';
comment on column public.letters.language is 'BCP 47 tag for the language the letter itself is written in, which need not match the user''s UI locale.';

create index letters_user_id_idx on public.letters (user_id);
create index letters_country_code_idx on public.letters (country_code);
create index letters_user_received_idx on public.letters (user_id, received_on desc);

create trigger letters_set_updated_at
  before update on public.letters
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- deadlines
-- ---------------------------------------------------------------------------

create table public.deadlines (
  id            uuid primary key default gen_random_uuid(),
  letter_id     uuid not null references public.letters (id) on delete cascade,
  user_id       uuid not null references public.users (id) on delete cascade,
  title         text not null,
  description   text,
  due_on        date not null,
  kind          text check (kind in ('response', 'payment', 'appeal', 'submission', 'other')),
  status        text not null default 'open'
                  check (status in ('open', 'done', 'missed', 'dismissed')),
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.deadlines is
  'A dated obligation found in a letter. `user_id` is derived from the parent letter by trigger so row-level security can check ownership without a join.';

create index deadlines_letter_id_idx on public.deadlines (letter_id);
create index deadlines_user_due_idx on public.deadlines (user_id, due_on);
create index deadlines_open_due_idx on public.deadlines (due_on) where status = 'open';

-- `user_id` is always derived, never trusted from the client. A row pointing at
-- someone else's letter gets their id here and is then rejected by the RLS
-- WITH CHECK, which runs after BEFORE triggers.
create or replace function public.set_deadline_user_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
begin
  select l.user_id into owner_id
  from public.letters l
  where l.id = new.letter_id;

  if owner_id is null then
    raise exception 'letter % does not exist', new.letter_id;
  end if;

  new.user_id = owner_id;
  return new;
end;
$$;

create trigger deadlines_set_user_id
  before insert or update of letter_id on public.deadlines
  for each row execute function public.set_deadline_user_id();

create trigger deadlines_set_updated_at
  before update on public.deadlines
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- sources
-- ---------------------------------------------------------------------------

create table public.sources (
  id            uuid primary key default gen_random_uuid(),
  country_code  text not null references public.countries (code),
  title         text not null,
  publisher     text,
  url           text,
  citation      text,
  kind          text check (kind in ('law', 'regulation', 'agency_guidance', 'form', 'article', 'other')),
  language      text,
  retrieved_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.sources is
  'Shared library of authoritative references, not owned by any user. `country_code` is required; use the EU row for Union-wide material.';
comment on column public.sources.citation is 'Human-readable pointer, e.g. § 60 SGB I.';

create index sources_country_code_idx on public.sources (country_code);
create unique index sources_country_url_idx on public.sources (country_code, url) where url is not null;

create trigger sources_set_updated_at
  before update on public.sources
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- letter_sources  (many-to-many: one law explains many letters)
-- ---------------------------------------------------------------------------

create table public.letter_sources (
  letter_id   uuid not null references public.letters (id) on delete cascade,
  source_id   uuid not null references public.sources (id) on delete cascade,
  relevance   text,
  quote       text,
  created_at  timestamptz not null default now(),
  primary key (letter_id, source_id)
);

comment on table public.letter_sources is
  'Links a letter to the sources its explanation cites. Deliberately not constrained to matching countries, so an EU-wide source can back a national letter.';

create index letter_sources_source_id_idx on public.letter_sources (source_id);
