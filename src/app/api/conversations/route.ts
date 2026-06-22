// ============================================================================
//  GET  /api/conversations            — list conversations (newest first)
//  GET  /api/conversations?id=<uuid>  — fetch one conversation's messages
//
//  Conversation history is persisted in Supabase so a chat survives refreshes
//  and can be revisited. Assistant messages carry their citations (JSONB) so
//  sources + confidence re-render without re-running retrieval.
// ============================================================================
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";

import { getSupabaseAdmin } from "@/lib/supabase";
import { rateLimit, getClientId } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const rl = await rateLimit(getClientId(req), "conversations", 60, 60);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Slow down." }, { status: 429 });
    }

    const supabase = getSupabaseAdmin();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    // Single conversation → return its messages.
    if (id) {
      const { data, error } = await supabase
        .from("messages")
        .select("id, role, content, citations, created_at")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return NextResponse.json({ messages: data ?? [] });
    }

    // List conversations.
    const { data, error } = await supabase
      .from("conversations")
      .select("id, title, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return NextResponse.json({ conversations: data ?? [] });
  } catch (err) {
    Sentry.captureException(err);
    return NextResponse.json(
      { error: "Failed to load conversations." },
      { status: 500 },
    );
  }
}
