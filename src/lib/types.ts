// ============================================================================
//  Shared TypeScript types used across the app, API routes, and worker.
// ============================================================================

export type DocumentStatus = "pending" | "processing" | "ready" | "failed";

export interface DocumentRow {
  id: string;
  name: string;
  status: DocumentStatus;
  page_count: number;
  chunk_count: number;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

// A semantic chunk produced by the chunking step (before it has an embedding/id).
export interface SemanticChunk {
  content: string;
  page_number: number;
  section: string;
  chunk_index: number;
}

// Row returned by the match_chunks() SQL function (Stage 1 retrieval).
export interface MatchedChunk {
  id: string;
  document_id: string;
  content: string;
  page_number: number;
  section: string;
  chunk_index: number;
  similarity: number; // 0..1 cosine similarity
}

// A citation shown under an assistant answer in the UI.
export interface Citation {
  chunk_id: string;
  document_id: string;
  document_name: string;
  page_number: number;
  section: string;
  content: string;
  confidence: number; // 0..100, derived from cosine similarity
}

// Job payload pushed onto the BullMQ queue for async document processing.
export interface ProcessDocumentJob {
  documentId: string;
  storagePath: string; // path inside the Supabase Storage bucket
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
}
