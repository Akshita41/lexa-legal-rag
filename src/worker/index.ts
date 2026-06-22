// ============================================================================
//  DOCUMENT PROCESSING WORKER  (consumer side of the BullMQ queue)
//
//  Runs as a SEPARATE long-lived Node process (Railway). Pipeline per job:
//    1. Download the uploaded PDF from Supabase Storage.
//    2. Parse it into per-page text (pdf-parse).
//    3. Semantic-chunk the text (paragraph/section aware).
//    4. Embed all chunks (OpenAI, batched).
//    5. Insert chunks + embeddings into Postgres/pgvector.
//    6. Mark the document `ready` (or `failed` with an error message).
//
//  Every failure is reported to Sentry and written to the document row so the
//  UI can show a graceful error instead of hanging forever.
// ============================================================================
import "dotenv/config";
import * as Sentry from "@sentry/node";
import { Worker, Job } from "bullmq";
import pdf from "pdf-parse";

import { getRedis } from "../lib/redis";
import { getSupabaseAdmin, DOCUMENTS_BUCKET } from "../lib/supabase";
import { chunkDocument } from "../lib/chunking";
import { embedTexts } from "../lib/embeddings";
import { DOCUMENT_QUEUE_NAME } from "../lib/queue";
import type { ProcessDocumentJob } from "../lib/types";

// --- Sentry (no-op if DSN absent) ---
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
});

// pdf-parse exposes page text via a custom pagerender callback. We collect the
// text of each page so chunks can be tagged with the correct page number.
async function parsePdfPages(buffer: Buffer): Promise<string[]> {
  const pages: string[] = [];
  await pdf(buffer, {
    pagerender: async (pageData: any) => {
      const textContent = await pageData.getTextContent();
      const strings = textContent.items.map((item: any) => item.str);
      // Re-join with newlines so heading detection in chunking works.
      const text = strings.join("\n");
      pages.push(text);
      return text;
    },
  });
  return pages;
}

async function processJob(job: Job<ProcessDocumentJob>): Promise<void> {
  const { documentId, storagePath } = job.data;
  const supabase = getSupabaseAdmin();

  // Mark as processing.
  await supabase
    .from("documents")
    .update({ status: "processing", updated_at: new Date().toISOString() })
    .eq("id", documentId);

  // 1. Download the PDF from Storage.
  const { data: file, error: dlErr } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .download(storagePath);
  if (dlErr || !file) {
    throw new Error(`Download failed: ${dlErr?.message ?? "no file"}`);
  }
  const buffer = Buffer.from(await file.arrayBuffer());

  // 2. Parse into pages.
  const pages = await parsePdfPages(buffer);
  if (pages.length === 0) throw new Error("PDF produced no extractable text");

  // 3. Semantic chunking.
  const chunks = chunkDocument(pages);
  if (chunks.length === 0) throw new Error("Chunking produced 0 chunks");

  // 4. Embed all chunk texts (batched).
  const embeddings = await embedTexts(chunks.map((c) => c.content));

  // 5. Insert chunks with embeddings.
  const rows = chunks.map((c, i) => ({
    document_id: documentId,
    content: c.content,
    embedding: embeddings[i],
    page_number: c.page_number,
    section: c.section,
    chunk_index: c.chunk_index,
  }));

  // Insert in batches to keep payloads reasonable.
  const INSERT_BATCH = 200;
  for (let i = 0; i < rows.length; i += INSERT_BATCH) {
    const slice = rows.slice(i, i + INSERT_BATCH);
    const { error: insErr } = await supabase.from("chunks").insert(slice);
    if (insErr) throw new Error(`Chunk insert failed: ${insErr.message}`);
  }

  // 6. Mark ready.
  await supabase
    .from("documents")
    .update({
      status: "ready",
      page_count: pages.length,
      chunk_count: chunks.length,
      updated_at: new Date().toISOString(),
    })
    .eq("id", documentId);

  console.log(
    `✅ Processed ${documentId}: ${pages.length} pages, ${chunks.length} chunks`,
  );
}

// --- Boot the worker ---
const worker = new Worker<ProcessDocumentJob>(
  DOCUMENT_QUEUE_NAME,
  async (job) => {
    try {
      await processJob(job);
    } catch (err) {
      // Record the error on the document so the UI can show it.
      const message = err instanceof Error ? err.message : String(err);
      Sentry.captureException(err);
      console.error(`❌ Job ${job.id} failed:`, message);

      await getSupabaseAdmin()
        .from("documents")
        .update({
          status: "failed",
          error_message: message,
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.data.documentId);

      throw err; // let BullMQ apply retry/backoff
    }
  },
  { connection: getRedis(), concurrency: 2 },
);

worker.on("ready", () => console.log("🚀 Document worker ready, waiting for jobs…"));
worker.on("failed", (job, err) =>
  console.error(`Job ${job?.id} failed permanently:`, err.message),
);

// Graceful shutdown.
process.on("SIGTERM", async () => {
  await worker.close();
  process.exit(0);
});
