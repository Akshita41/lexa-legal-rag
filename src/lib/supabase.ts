// ============================================================================
//  Supabase client factory.
//
//  We expose a SERVER-SIDE admin client that uses the service-role key. This
//  bypasses Row Level Security and is safe ONLY because it is never imported
//  into client components — it lives behind API routes and the worker.
// ============================================================================
import { createClient, SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars",
    );
  }

  cached = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

// Name of the Storage bucket where uploaded PDFs land before processing.
export const DOCUMENTS_BUCKET = "documents";
