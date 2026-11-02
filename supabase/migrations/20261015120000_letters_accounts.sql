-- Persisting a letter, its follow-up chat, and reminder bookkeeping.

-- ---------------------------------------------------------------------------
-- letters: store the analysis and make the archive searchable
-- ---------------------------------------------------------------------------

alter table public.letters
  add column if not exists letter_type_key text,
  add column if not exists analysis jsonb,
  add column if not exists grounded boolean not null default false;

comment on column public.letters.letter_type_key is
  'The classified type; matches a key in content/official-sources.json.';
comment on column public.letters.analysis is
  'The validated extraction, kept whole so the result page can be rebuilt exactly as it was first shown.';
comment on column public.letters.grounded is
  'Whether any action step cited a retrieved official source.';

-- Full-text search for the archive. `german` is explicit (and immutable, which
-- a generated column requires) - the default config would not stem German.
alter table public.letters
  add column if not exists search_vector tsvector
  generated always as (
    to_tsvector(
      'german',
      coalesce(sender, '') || ' ' ||
      coalesce(title, '') || ' ' ||
      coalesce(reference_code, '') || ' ' ||
      coalesce(explanation, '')
    )
  ) stored;

create index if not exists letters_search_idx
  on public.letters using gin (search_vector);

-- The archive groups by sender, so that ordering needs an index of its own.
create index if not exists letters_user_sender_idx
  on public.letters (user_id, sender);

-- ---------------------------------------------------------------------------
-- Generic owner derivation
-- ---------------------------------------------------------------------------

-- Same approach as deadlines: never trust a client-supplied user_id. The row
-- gets the parent letter's owner, and the RLS WITH CHECK then rejects it if
-- that isn't the caller.
create or replace function public.set_user_id_from_letter()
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

-- ---------------------------------------------------------------------------
-- letter_messages: the follow-up conversation
-- ---------------------------------------------------------------------------

create table if not exists public.letter_messages (
  id          uuid primary key default gen_random_uuid(),
  letter_id   uuid not null references public.letters (id) on delete cascade,
  user_id     uuid not null references public.users (id) on delete cascade,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null,
  -- URLs of the official sources this answer cited, same contract as the
  -- action steps: an empty array means nothing official backed it.
  citations   jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);

comment on table public.letter_messages is
  'Follow-up questions about one letter, and the answers. Deleted with the letter.';

create index if not exists letter_messages_letter_idx
  on public.letter_messages (letter_id, created_at);

create trigger letter_messages_set_user_id
  before insert or update of letter_id on public.letter_messages
  for each row execute function public.set_user_id_from_letter();

-- ---------------------------------------------------------------------------
-- deadline_reminders: what has already been emailed
-- ---------------------------------------------------------------------------

create table if not exists public.deadline_reminders (
  id           uuid primary key default gen_random_uuid(),
  deadline_id  uuid not null references public.deadlines (id) on delete cascade,
  days_before  integer not null,
  sent_at      timestamptz not null default now(),
  -- The idempotency key. A daily cron that runs twice, or retries after a
  -- partial failure, must not email the same person about the same deadline
  -- twice.
  unique (deadline_id, days_before)
);

comment on table public.deadline_reminders is
  'One row per reminder actually sent. Written by the scheduled job only; the unique constraint is what makes a re-run safe.';

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.letter_messages enable row level security;
alter table public.deadline_reminders enable row level security;

create policy "Users can read their own letter messages"
  on public.letter_messages for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can add messages to their own letters"
  on public.letter_messages for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can delete their own letter messages"
  on public.letter_messages for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- deadline_reminders deliberately has no policy: it is written and read only
-- by the scheduled job, which uses the service role and bypasses RLS. Enabling
-- RLS without policies means no client can reach it at all.
