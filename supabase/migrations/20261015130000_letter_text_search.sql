-- Include the letter's own words in archive search.
--
-- The first search vector covered only sender, title, reference and summary,
-- which misses the obvious case: a reader searching for a phrase they remember
-- reading in the letter. A generated column can't be altered in place, so it is
-- dropped and rebuilt.

drop index if exists public.letters_search_idx;

alter table public.letters drop column if exists search_vector;

alter table public.letters
  add column search_vector tsvector
  generated always as (
    to_tsvector(
      'german',
      coalesce(sender, '') || ' ' ||
      coalesce(title, '') || ' ' ||
      coalesce(reference_code, '') || ' ' ||
      coalesce(explanation, '') || ' ' ||
      coalesce(original_text, '')
    )
  ) stored;

create index letters_search_idx on public.letters using gin (search_vector);
