-- ============================================================================
--  Legal Case Research RAG — Database Schema (Supabase / Postgres + pgvector)
--
--  HOW TO RUN:
--    Supabase Dashboard > SQL Editor > paste this whole file > Run.
--
--  WHAT IT DOES:
--    1. Enables the pgvector extension (vector similarity search).
--    2. Creates tables: documents, chunks, conversations, messages.
--    3. Creates an IVFFlat index on the embedding column for fast search.
--    4. Creates match_chunks() — the SQL function that powers Stage 1 retrieval.
-- ============================================================================

-- 1. Extensions ---------------------------------------------------------------
create extension if not exists vector;       -- pgvector: stores & searches embeddings
create extension if not exists "uuid-ossp";  -- uuid_generate_v4()

-- 2. documents ----------------------------------------------------------------
-- One row per uploaded legal PDF (judgement, case file, act).
create table if not exists documents (
  id            uuid primary key default uuid_generate_v4(),
  name          text not null,                       -- original filename
  status        text not null default 'pending',     -- pending | processing | ready | failed
  page_count    integer default 0,
  chunk_count   integer default 0,
  error_message text,                                 -- populated if processing fails
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 3. chunks -------------------------------------------------------------------
-- One row per semantic chunk. Stores the text, its embedding, and metadata
-- (page number, section heading, chunk index) used for citations.
-- text-embedding-3-small produces 1536-dimensional vectors.
create table if not exists chunks (
  id           uuid primary key default uuid_generate_v4(),
  document_id  uuid not null references documents(id) on delete cascade,
  content      text not null,
  embedding    vector(1536),
  page_number  integer,
  section      text,                                  -- section/heading the chunk belongs to
  chunk_index  integer not null,                      -- order within the document
  created_at   timestamptz not null default now()
);

-- IVFFlat index for cosine similarity. `lists` ~ sqrt(rows); 100 is fine for
-- a demo-to-mid-size corpus. vector_cosine_ops => cosine distance operator (<=>).
create index if not exists chunks_embedding_idx
  on chunks using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

create index if not exists chunks_document_id_idx on chunks(document_id);

-- 4. conversations ------------------------------------------------------------
-- One row per chat thread.
create table if not exists conversations (
  id         uuid primary key default uuid_generate_v4(),
  title      text not null default 'New conversation',
  created_at timestamptz not null default now()
);

-- 5. messages -----------------------------------------------------------------
-- One row per chat message. Assistant messages store their citations as JSONB
-- so the UI can re-render sources + confidence without re-running retrieval.
create table if not exists messages (
  id              uuid primary key default uuid_generate_v4(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  role            text not null,                      -- 'user' | 'assistant'
  content         text not null,
  citations       jsonb default '[]'::jsonb,
  created_at      timestamptz not null default now()
);

create index if not exists messages_conversation_id_idx on messages(conversation_id);

-- 6. match_chunks() — Stage 1 vector retrieval --------------------------------
-- Returns the top-N chunks most similar to a query embedding, with a
-- similarity score in [0,1] (1 = identical). Cosine distance (<=>) is
-- converted to similarity via (1 - distance). The confidence % shown in the
-- UI is derived from this score.
create or replace function match_chunks (
  query_embedding vector(1536),
  match_count     int default 20
)
returns table (
  id          uuid,
  document_id uuid,
  content     text,
  page_number int,
  section     text,
  chunk_index int,
  similarity  float
)
language sql stable
as $$
  select
    c.id,
    c.document_id,
    c.content,
    c.page_number,
    c.section,
    c.chunk_index,
    1 - (c.embedding <=> query_embedding) as similarity
  from chunks c
  where c.embedding is not null
  order by c.embedding <=> query_embedding   -- nearest neighbour first
  limit match_count;
$$;
