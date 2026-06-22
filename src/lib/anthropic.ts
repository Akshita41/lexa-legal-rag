// ============================================================================
//  Anthropic (Claude) client + model constants.
//
//  We deliberately use TWO models:
//    - ANSWER_MODEL (Sonnet): generates the final, high-quality legal answer.
//    - RERANK_MODEL (Haiku):  cheap+fast model used in Stage 2 to re-rank the
//                             20 candidate chunks down to the best 3-5.
//  Using Haiku for the high-volume reranking step keeps cost down while
//  reserving the expensive Sonnet call for the single final synthesis.
// ============================================================================
import Anthropic from "@anthropic-ai/sdk";

let cached: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (cached) return cached;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Missing ANTHROPIC_API_KEY env var");
  cached = new Anthropic({ apiKey });
  return cached;
}

export const ANSWER_MODEL = "claude-sonnet-4-6";
export const RERANK_MODEL = "claude-haiku-4-5";
