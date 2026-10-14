-- Row-level security for every table in `public`.
--
-- `auth.uid()` is wrapped in a scalar subquery throughout. Postgres then
-- evaluates it once per statement instead of once per row.
--
-- `countries` and `sources` are curated content: readable by everyone, writable
-- only by the service role, which bypasses RLS entirely. That is why neither
-- has an insert/update/delete policy.

alter table public.countries      enable row level security;
alter table public.users          enable row level security;
alter table public.letters        enable row level security;
alter table public.deadlines      enable row level security;
alter table public.sources        enable row level security;
alter table public.letter_sources enable row level security;

-- ---------------------------------------------------------------------------
-- countries: public read
-- ---------------------------------------------------------------------------

create policy "Countries are readable by everyone"
  on public.countries for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- users: a user sees and edits only their own profile
-- ---------------------------------------------------------------------------

create policy "Users can read their own profile"
  on public.users for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Users can update their own profile"
  on public.users for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- letters
-- ---------------------------------------------------------------------------

create policy "Users can read their own letters"
  on public.letters for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create letters for themselves"
  on public.letters for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can update their own letters"
  on public.letters for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users can delete their own letters"
  on public.letters for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- deadlines: `user_id` is set by trigger from the parent letter, so these
-- policies need no join.
-- ---------------------------------------------------------------------------

create policy "Users can read their own deadlines"
  on public.deadlines for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create deadlines on their own letters"
  on public.deadlines for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can update their own deadlines"
  on public.deadlines for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users can delete their own deadlines"
  on public.deadlines for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- sources: public read
-- ---------------------------------------------------------------------------

create policy "Sources are readable by everyone"
  on public.sources for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- letter_sources: ownership comes from the parent letter
-- ---------------------------------------------------------------------------

create policy "Users can read citations on their own letters"
  on public.letter_sources for select
  to authenticated
  using (
    exists (
      select 1 from public.letters l
      where l.id = letter_id
        and l.user_id = (select auth.uid())
    )
  );

create policy "Users can cite sources on their own letters"
  on public.letter_sources for insert
  to authenticated
  with check (
    exists (
      select 1 from public.letters l
      where l.id = letter_id
        and l.user_id = (select auth.uid())
    )
  );

create policy "Users can remove citations from their own letters"
  on public.letter_sources for delete
  to authenticated
  using (
    exists (
      select 1 from public.letters l
      where l.id = letter_id
        and l.user_id = (select auth.uid())
    )
  );
