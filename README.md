# ⚖️ Legal Case Research RAG

> Production-grade Retrieval-Augmented Generation over legal documents — with **semantic chunking**, **two-stage retrieval (vector search + LLM reranking)**, **confidence-scored citations**, and **async document processing**.

![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3ECF8E?logo=supabase)
![Claude](https://img.shields.io/badge/Claude-Sonnet%20%2B%20Haiku-D97757?logo=anthropic)
![OpenAI](https://img.shields.io/badge/OpenAI-embeddings-412991?logo=openai)
![BullMQ](https://img.shields.io/badge/BullMQ-Redis-DC382D?logo=redis)
![Sentry](https://img.shields.io/badge/Sentry-error%20tracking-362D59?logo=sentry)

---

## What it does

Upload legal PDFs (judgements, case files, acts). The system processes them asynchronously, then lets you ask natural-language questions and get **answers grounded only in your documents**, each claim backed by a citation showing the **source document, page number, section, and a confidence score**. When several documents are relevant it **synthesises across them** and flags the cross-reference.

It is deliberately **not** a basic tutorial RAG. The retrieval pipeline, async architecture, and trust signals are built the way you'd build them in production.

---

## Architecture

```mermaid
flowchart TD
    subgraph Upload["📤 Ingestion (async)"]
        U[User uploads PDFs] --> API1["/api/upload"]
        API1 --> ST[(Supabase Storage)]
        API1 --> Q[BullMQ queue · Redis]
        Q --> W[Worker process]
        W --> P[Parse PDF → pages]
        P --> C[Semantic chunking]
        C --> E[Embed chunks · OpenAI]
        E --> DB[(Postgres + pgvector)]
    end

    subgraph Query["💬 Query (two-stage retrieval)"]
        QU[User question] --> API2["/api/chat (SSE)"]
        API2 --> EM[Embed query · OpenAI]
        EM --> S1["Stage 1: pgvector top-20<br/>(fast, broad — recall)"]
        S1 --> S2["Stage 2: Claude Haiku rerank<br/>→ best 3-5 (precise — precision)"]
        S2 --> GEN["Claude Sonnet<br/>grounded answer + citations"]
        GEN -->|streamed tokens| QU
    end

    DB -. cosine similarity .-> S1
```

**Stack:** Next.js 14 (App Router) · Supabase (Postgres + pgvector + Storage) · Claude Sonnet (answers) + Claude Haiku (reranking) · OpenAI `text-embedding-3-small` · BullMQ + Redis · Tailwind CSS · Sentry.

---

## Folder structure

```
legal-case-rag/
├── package.json
├── tsconfig.json
├── next.config.js                 # wraps config with Sentry
├── tailwind.config.ts
├── postcss.config.js
├── .env.example                   # copy → .env.local
├── sentry.client.config.ts
├── sentry.server.config.ts
├── supabase/
│   └── schema.sql                 # tables + pgvector + match_chunks()
└── src/
    ├── instrumentation.ts         # Sentry server hook
    ├── app/
    │   ├── layout.tsx
    │   ├── page.tsx               # 2-pane UI (docs + chat)
    │   ├── globals.css
    │   └── api/
    │       ├── upload/route.ts        # store PDF + enqueue job
    │       ├── documents/route.ts     # list / delete documents
    │       ├── chat/route.ts          # SSE: retrieval + streamed answer
    │       └── conversations/route.ts # history
    ├── components/
    │   ├── ChatInterface.tsx      # SSE client + chat state
    │   ├── MessageBubble.tsx      # message + cross-reference note
    │   ├── CitationCard.tsx       # expandable source w/ highlight
    │   ├── ConfidenceBadge.tsx    # green/amber/red trust indicator
    │   ├── DocumentUploader.tsx
    │   └── DocumentList.tsx       # polls processing status
    ├── lib/
    │   ├── types.ts
    │   ├── supabase.ts            # admin client (service role)
    │   ├── anthropic.ts           # Sonnet + Haiku models
    │   ├── openai.ts              # embedding model
    │   ├── redis.ts
    │   ├── rateLimit.ts           # Redis sliding-window limiter
    │   ├── chunking.ts            # SEMANTIC chunking
    │   ├── embeddings.ts          # batched embeddings
    │   ├── retrieval.ts           # TWO-STAGE retrieval
    │   └── queue.ts               # BullMQ producer
    └── worker/
        └── index.ts              # BullMQ consumer (parse→chunk→embed→store)
```

---

## Local setup

> Prerequisites: Node 18+, a Supabase project, a Redis instance (local Docker, Upstash, or Railway), an Anthropic API key, an OpenAI API key.

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Create the database**

   In the Supabase dashboard → **SQL Editor**, paste and run the entire
   [`supabase/schema.sql`](supabase/schema.sql). This enables pgvector and creates
   all tables plus the `match_chunks()` retrieval function.

3. **Create the Storage bucket**

   Supabase dashboard → **Storage** → create a bucket named **`documents`**
   (private is fine — the server uses the service-role key).

4. **Configure environment variables**

   Copy `.env.example` → `.env.local` and fill in your keys:

   ```bash
   cp .env.example .env.local
   ```

5. **Start Redis** (if local)

   ```bash
   docker run -d -p 6379:6379 redis
   ```

6. **Run the web app and the worker** (two terminals)

   ```bash
   npm run dev      # Next.js on http://localhost:3000
   npm run worker   # BullMQ document worker
   ```

7. Open <http://localhost:3000>, upload a PDF, wait for status → **ready**, then ask a question.

---

## Engineering decisions

This section is the *why* behind the build — the parts worth discussing in an interview.

### 1. Semantic chunking over fixed-size chunking

Fixed-size chunking (e.g. "every 500 characters") cuts text mid-sentence and mid-argument, so a chunk can lose the context that gives it meaning. **Semantic chunking splits on natural boundaries** — section headings (`ORDER`, `Section 9`, `II. ANALYSIS`) and paragraph breaks — so each chunk is a self-contained unit of reasoning. For legal documents this matters more than usual: a judgement's logic lives in numbered paragraphs and named sections, and keeping those intact preserves the legal context a citation depends on. The chunker also tags each chunk with its page and section for accurate citations, and falls back to sentence-level packing only when a single paragraph is too large. See [`src/lib/chunking.ts`](src/lib/chunking.ts).

### 2. Two-stage retrieval (vector search → LLM rerank)

Pure vector search is fast and gives good **recall**, but cosine similarity ≠ relevance — it can rank a chunk highly just because it shares vocabulary with the query. So we add a second stage:

- **Stage 1 — pgvector top-20:** broad, cheap, catches everything potentially relevant.
- **Stage 2 — Claude Haiku rerank:** reads the 20 candidates and keeps only the 3-5 that genuinely answer the question.

Vector search supplies recall; the LLM supplies **precision**. Crucially, the reranking uses the *cheap* model (Haiku), and the expensive model (Sonnet) is reserved for the single final synthesis — so we get the precision win without paying premium-model cost on the bulk read. The system also degrades gracefully: if the reranker returns malformed output, it falls back to top-5 by similarity. See [`src/lib/retrieval.ts`](src/lib/retrieval.ts).

### 3. Confidence scoring on every citation

In production legal AI, a lawyer needs to know **how much to trust** a citation before relying on it. We derive a 0–100 confidence from each chunk's cosine similarity to the query and surface it as a traffic-light badge: green (>80%), amber (50–80%), red (<50%). It's an honest, transparent trust signal — not a black box. See [`ConfidenceBadge.tsx`](src/components/ConfidenceBadge.tsx).

### 4. Async ingestion with BullMQ

Parsing, chunking, and embedding a large PDF takes seconds. Doing that inside the upload request would block the UI and risk HTTP timeouts. Instead, the upload route stores the file and **enqueues a job**, returning instantly; a separate worker drains the queue with retries + exponential backoff, and the UI polls document status. This is the difference between a toy and something that survives real files. See [`src/lib/queue.ts`](src/lib/queue.ts) and [`src/worker/index.ts`](src/worker/index.ts).

### 5. Grounded generation + cross-referencing

The answer model is instructed to use **only** the retrieved sources, cite every claim inline, and say so plainly when the sources don't contain the answer — which suppresses hallucination. When multiple documents contribute, the UI flags the cross-reference so the user can see the synthesis. See [`src/app/api/chat/route.ts`](src/app/api/chat/route.ts).

### 6. Streaming, rate limiting, error tracking

Answers stream token-by-token over **SSE** so the user sees progress immediately. Every API route is protected by a **Redis sliding-window rate limiter**, and both the API and the worker report exceptions to **Sentry** while writing graceful, user-facing error messages.

---

## Interview prep

Short, confident answers to the questions you'll be asked.

### "Walk me through your RAG architecture."

> There are two flows. **Ingestion** is async: a user uploads PDFs, the upload route stores them in Supabase Storage and pushes a job onto a BullMQ/Redis queue, then returns immediately. A separate worker parses each PDF page-by-page, runs semantic chunking, embeds the chunks with OpenAI's `text-embedding-3-small`, and stores them in Postgres with pgvector. The **query** flow is two-stage retrieval: I embed the question, pull the top-20 chunks from pgvector by cosine similarity, then send those to Claude Haiku to rerank down to the best 3-5. Those go to Claude Sonnet, which generates a grounded answer streamed over SSE, with each citation showing the document, page, section, and a confidence score derived from similarity.

### "Why did you choose semantic chunking over fixed-size?"

> Fixed-size chunking cuts text at arbitrary character counts, so it breaks sentences and splits a single legal argument across two chunks — the chunk loses the context that makes it meaningful. Semantic chunking splits on paragraph and section boundaries instead, so each chunk is a complete unit of reasoning, and I can tag it with the right page and section for citations. For legal text especially, the reasoning lives in numbered paragraphs and named sections, so preserving those boundaries directly improves retrieval quality.

### "What is two-stage retrieval and why did you implement it?"

> Vector search is fast and gives good recall, but cosine similarity isn't the same as relevance — a chunk can score high just for sharing vocabulary with the query. So stage one pulls a broad top-20 from pgvector, and stage two hands those to a cheap LLM (Claude Haiku) that actually reads them and keeps only the 3-5 that genuinely answer the question. Vector search gives me recall, the LLM gives me precision. I use the cheap model for reranking so I get the precision win without paying premium-model cost on 20 chunks, and reserve Sonnet for the final answer.

### "How would you improve this system if you had 3 more months?"

> Four things. **One**, add an evaluation harness — a labelled question set with retrieval metrics (precision@k, MRR) so I can prove the reranker actually helps with numbers instead of asserting it. **Two**, hybrid search — combine pgvector with keyword/BM25 search, because legal queries often hinge on exact terms like section numbers and case names that pure vectors can miss. **Three**, multi-tenant auth and per-user document isolation with Supabase RLS. **Four**, caching of embeddings and frequent queries, plus prompt caching on the answer model to cut latency and cost.

### "What was the hardest part of building this?"

> Getting the two-stage retrieval to be both reliable and cheap. The reranking LLM occasionally returns malformed output, so I had to make the parsing defensive and add a graceful fallback to similarity ranking, so a bad rerank never breaks the answer. The other hard part was the async pipeline — making sure a failed job marks the document as failed with a readable error instead of leaving it stuck in "processing" forever, and wiring retries with backoff so transient embedding rate limits don't lose a document.

---

## Deployment

A live URL needs three pieces: **frontend (Vercel)** + **worker (Railway)** + **database/storage (Supabase)** + **Redis (Railway or Upstash)**.

### 1. Supabase (database + storage)

- Run [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor.
- Create the private **`documents`** Storage bucket.
- Note the project URL, anon key, and service-role key.

### 2. Redis (Railway or Upstash)

- Provision a Redis instance and copy its connection URL (`redis://…`).

### 3. Frontend → Vercel

- Import the repo into Vercel.
- Add all env vars from `.env.example` (Supabase, Anthropic, OpenAI, Redis, Sentry).
- Deploy. Vercel hosts the Next.js app and API routes.

> Note: the **worker does not run on Vercel** (serverless functions are short-lived). It must run as a long-lived process on Railway.

### 4. Worker → Railway

- Create a new Railway service from the same repo.
- Set the start command to `npm run worker`.
- Add the **same** env vars (Supabase service-role key, Anthropic, OpenAI, Redis URL).
- Deploy. The worker connects to the same Redis + Supabase as the frontend and processes uploads.

Once all four are up, your Vercel URL is the live, resume-ready link.

---

## Author

Designed and built by **Akshita Pal** — AI Engineer.
A portfolio project demonstrating production RAG engineering: semantic chunking,
two-stage retrieval, confidence scoring, async processing, and a polished UI.

## License

MIT — built as a portfolio project.
