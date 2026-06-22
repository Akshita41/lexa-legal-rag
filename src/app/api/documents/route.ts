// ============================================================================
//  GET /api/documents  — list all documents (newest first).
//  The UI polls this to show processing status (pending → processing → ready).
//
//  DELETE /api/documents?id=<uuid>  — remove a document, its chunks (cascade),
//  and its stored PDF.
// ============================================================================
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";

import { getSupabaseAdmin, DOCUMENTS_BUCKET } from "@/lib/supabase";
import { rateLimit, getClientId } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const rl = await rateLimit(getClientId(req), "documents", 60, 60);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Slow down." }, { status: 429 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return NextResponse.json({ documents: data ?? [] });
  } catch (err) {
    Sentry.captureException(err);
    return NextResponse.json(
      { error: "Failed to load documents." },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    // Delete the stored PDF (best-effort) then the row (chunks cascade).
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([`${id}.pdf`]);
    const { error } = await supabase.from("documents").delete().eq("id", id);
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true });
  } catch (err) {
    Sentry.captureException(err);
    return NextResponse.json({ error: "Delete failed." }, { status: 500 });
  }
}
