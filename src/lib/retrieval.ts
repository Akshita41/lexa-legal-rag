// ============================================================================
//  TWO-STAGE RETRIEVAL  (the core interview talking point)
//
//  Stage 1 — VECTOR SEARCH (fast, broad):
//    Embed the user query and fetch the top 20 chunks from pgvector by cosine
//    similarity. Vector search is fast and catches semantically related text,
//    but similarity ≠ relevance: it can rank a chunk highly just because it
//    shares vocabulary, even when it doesn't actually answer the question.
//
//  Stage 2 — LLM RERANK (precise, narrow):
//    Hand those 20 candidates to a cheap model (Claude Haiku) and ask it to
//    READ them and return only the 3-5 that genuinely help answer the query.
//    The LLM understands meaning and intent, so it filters out the
//    "looks similar but isn't relevant" chunks that pure vectors let through.
//
//  Net effect: vector search gives recall (don't miss anything), LLM rerank
//  gives precision (only keep what matters). Cheap model for the bulk read,
//  expensive model reserved for the final answer.
// ============================================================================
import { getSupabaseAdmin } from "./supabase";
import { getAnthropic, RERANK_MODEL } from "./anthropic";
import { embedQuery } from "./embeddings";
import type { Citation, MatchedChunk } from "./types";

const STAGE1_COUNT = 20; // candidates pulled from pgvector
const STAGE2_KEEP = 5; // max chunks kept after rerank

/** Convert a cosine similarity (0..1) into a 0..100 confidence percentage. */
export function similarityToConfidence(similarity: number): number {
  return Math.round(Math.max(0, Math.min(1, similarity)) * 100);
}

/** Stage 1: embed the query and fetch the top-N candidate chunks. */
async function vectorSearch(query: string): Promise<MatchedChunk[]> {
  const supabase = getSupabaseAdmin();
  const embedding = await embedQuery(query);

  const { data, error } = await supabase.rpc("match_chunks", {
    query_embedding: embedding,
    match_count: STAGE1_COUNT,
  });

  if (error) throw new Error(`match_chunks failed: ${error.message}`);
  return (data ?? []) as MatchedChunk[];
}

/**
 * Stage 2: ask Claude Haiku to pick the best chunks from the candidates.
 * Returns the indices (into `candidates`) Haiku judged most relevant, in
 * ranked order. Falls back to top-5 by similarity if parsing fails.
 */
async function llmRerank(
  query: string,
  candidates: MatchedChunk[],
): Promise<number[]> {
  if (candidates.length === 0) return [];

  const numbered = candidates
    .map((c, i) => `[${i}] (page ${c.page_number}, ${c.section})\n${c.content}`)
    .join("\n\n---\n\n");

  const anthropic = getAnthropic();
  const res = await anthropic.messages.create({
    model: RERANK_MODEL,
    max_tokens: 200,
    system:
      "You are a legal research reranker. Given a question and numbered candidate " +
      "passages, select ONLY the passages that genuinely help answer the question. " +
      "Prefer precision over recall. Return at most 5. Respond with ONLY a JSON " +
      'array of the chosen indices, most relevant first, e.g. [3,0,7]. No prose.',
    messages: [
      {
        role: "user",
        content: `QUESTION:\n${query}\n\nCANDIDATES:\n${numbered}\n\nReturn the JSON array of best indices now.`,
      },
    ],
  });

  const text = res.content
    .filter((b): b is { type: "text"; text: string } => b.type === "text")
    .map((b) => b.text)
    .join("");

  try {
    const match = text.match(/\[[\d,\s]*\]/);
    if (!match) throw new Error("no array");
    const indices = JSON.parse(match[0]) as number[];
    const valid = indices
      .filter((i) => Number.isInteger(i) && i >= 0 && i < candidates.length)
      .slice(0, STAGE2_KEEP);
    return valid.length > 0 ? valid : fallbackIndices(candidates);
  } catch {
    // Graceful degradation: if the model returns junk, keep top-5 by similarity.
    return fallbackIndices(candidates);
  }
}

function fallbackIndices(candidates: MatchedChunk[]): number[] {
  return candidates
    .map((_, i) => i)
    .sort((a, b) => candidates[b].similarity - candidates[a].similarity)
    .slice(0, STAGE2_KEEP);
}

/**
 * Full two-stage retrieval. Returns ranked Citations (with document names and
 * confidence) ready to feed into the answer model and render in the UI.
 */
export async function retrieve(query: string): Promise<Citation[]> {
  const candidates = await vectorSearch(query);
  if (candidates.length === 0) return [];

  const chosen = await llmRerank(query, candidates);

  // Resolve document names for the chosen chunks (one query, no N+1).
  const docIds = Array.from(
    new Set(chosen.map((i) => candidates[i].document_id)),
  );
  const supabase = getSupabaseAdmin();
  const { data: docs } = await supabase
    .from("documents")
    .select("id, name")
    .in("id", docIds);

  const nameById = new Map<string, string>(
    (docs ?? []).map((d: { id: string; name: string }) => [d.id, d.name]),
  );

  return chosen.map((i) => {
    const c = candidates[i];
    return {
      chunk_id: c.id,
      document_id: c.document_id,
      document_name: nameById.get(c.document_id) ?? "Unknown document",
      page_number: c.page_number,
      section: c.section,
      content: c.content,
      confidence: similarityToConfidence(c.similarity),
    };
  });
}
