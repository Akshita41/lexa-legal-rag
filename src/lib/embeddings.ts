// ============================================================================
//  Embedding helpers (OpenAI text-embedding-3-small).
//
//  Batches inputs because the embeddings endpoint accepts an array, which is
//  far cheaper and faster than one request per chunk. A large document can
//  produce hundreds of chunks, so we cap the batch size to stay within request
//  limits and embed in sequential batches.
// ============================================================================
import { getOpenAI, EMBEDDING_MODEL } from "./openai";

const BATCH_SIZE = 96;

/** Embed an array of texts → array of 1536-dim vectors (same order). */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  const openai = getOpenAI();
  const out: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const res = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch,
    });
    // The API guarantees results come back in input order.
    for (const item of res.data) out.push(item.embedding);
  }

  return out;
}

/** Embed a single query string. */
export async function embedQuery(query: string): Promise<number[]> {
  const [vec] = await embedTexts([query]);
  return vec;
}
