// ============================================================================
//  OpenAI client — used ONLY for embeddings (text-embedding-3-small, 1536-dim).
//  Answers/reranking use Claude; OpenAI here is purely the embedding model
//  because it is cheap, fast, and pairs well with pgvector(1536).
// ============================================================================
import OpenAI from "openai";

let cached: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (cached) return cached;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY env var");
  cached = new OpenAI({ apiKey });
  return cached;
}

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;
