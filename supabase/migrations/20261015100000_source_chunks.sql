-- Retrieval corpus: official pages, chunked and embedded.
--
-- `sources` already holds one row per official page. This adds the letter type
-- it explains, and a child table of embedded chunks.

create extension if not exists vector;

alter table public.sources
  add column if not exists letter_type text,
  add column if not exists content_hash text,
  add column if not exists fetch_error text;

comment on column public.sources.letter_type is
  'Which letter type this page explains; matches a key in content/official-sources.json.';
comment on column public.sources.content_hash is
  'SHA-256 of the extracted text at the last fetch, so the monthly re-check can skip unchanged pages instead of re-embedding them.';
comment on column public.sources.fetch_error is
  'Set when the last re-check could not read the page. A non-null value here means the page needs a human look - the URL may have moved.';

create index if not exists sources_letter_type_idx on public.sources (letter_type);

-- ---------------------------------------------------------------------------
-- source_chunks
-- ---------------------------------------------------------------------------

-- 1024 dimensions: voyage-3.5's default output size. Changing the embedding
-- model means changing this column and re-ingesting - vectors from different
-- models are not comparable.
create table if not exists public.source_chunks (
  id            uuid primary key default gen_random_uuid(),
  source_id     uuid not null references public.sources (id) on delete cascade,
  letter_type   text not null,
  chunk_index   integer not null,
  content       text not null,
  -- Denormalised from `sources` so a retrieval hit can be cited without a join.
  url           text not null,
  publisher     text,
  fetched_at    timestamptz not null default now(),
  embedding     vector(1024),
  created_at    timestamptz not null default now(),
  unique (source_id, chunk_index)
);

comment on table public.source_chunks is
  'Chunks of official pages with their embeddings. `url` and `fetched_at` travel with the chunk so an answer can always say where a claim came from and how old it is.';

create index if not exists source_chunks_letter_type_idx
  on public.source_chunks (letter_type);
create index if not exists source_chunks_source_id_idx
  on public.source_chunks (source_id);

-- HNSW over cosine distance: better recall than ivfflat at this corpus size,
-- and it needs no training pass over existing rows.
create index if not exists source_chunks_embedding_idx
  on public.source_chunks using hnsw (embedding vector_cosine_ops);

-- ---------------------------------------------------------------------------
-- Similarity search
-- ---------------------------------------------------------------------------

-- Returns the closest chunks, optionally restricted to one letter type.
-- `min_similarity` is what lets the caller distinguish "nothing relevant" from
-- "here is the least bad match", which the UI needs in order to say so.
create or replace function public.match_source_chunks(
  query_embedding vector(1024),
  match_letter_type text default null,
  match_count integer default 6,
  min_similarity double precision default 0.3
)
returns table (
  id uuid,
  letter_type text,
  content text,
  url text,
  publisher text,
  fetched_at timestamptz,
  similarity double precision
)
language sql
stable
security invoker
-- Must include the schema holding the `vector` extension: the `<=>` operator
-- cannot be schema-qualified inline, and swapping in cosine_distance() would
-- stop the HNSW index being used for the ORDER BY.
set search_path = public, extensions
as $$
  select
    c.id,
    c.letter_type,
    c.content,
    c.url,
    c.publisher,
    c.fetched_at,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.source_chunks c
  where c.embedding is not null
    and (match_letter_type is null or c.letter_type = match_letter_type)
    and 1 - (c.embedding <=> query_embedding) >= min_similarity
  order by c.embedding <=> query_embedding
  limit least(match_count, 20);
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.source_chunks enable row level security;

-- Curated content: readable by everyone, writable only by the service role
-- (which bypasses RLS), exactly like `sources`.
create policy "Source chunks are readable by everyone"
  on public.source_chunks for select
  to anon, authenticated
  using (true);
