// ============================================================================
//  BullMQ queue definition (producer side).
//
//  WHY async: parsing a PDF, chunking it, and embedding hundreds of chunks can
//  take many seconds. Doing that inside the upload HTTP request would block the
//  UI and risk timeouts. Instead the upload route just enqueues a job and
//  returns instantly; a separate worker process drains the queue. The UI polls
//  document status (pending → processing → ready) so it never freezes.
// ============================================================================
import { Queue } from "bullmq";
import { getRedis } from "./redis";
import type { ProcessDocumentJob } from "./types";

export const DOCUMENT_QUEUE_NAME = "document-processing";

let cached: Queue<ProcessDocumentJob> | null = null;

export function getDocumentQueue(): Queue<ProcessDocumentJob> {
  if (cached) return cached;
  cached = new Queue<ProcessDocumentJob>(DOCUMENT_QUEUE_NAME, {
    connection: getRedis(),
    defaultJobOptions: {
      attempts: 3, // retry transient failures (network, rate limits)
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    },
  });
  return cached;
}
