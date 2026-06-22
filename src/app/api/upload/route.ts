// ============================================================================
//  POST /api/upload  — accept legal PDFs, store them, enqueue processing.
//
//  The route does the MINIMUM synchronous work: validate, upload bytes to
//  Supabase Storage, create a `documents` row (status=pending), and push one
//  BullMQ job per file. Heavy work (parse/chunk/embed) happens in the worker.
//  Returns immediately so the UI never blocks.
// ============================================================================
import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import * as Sentry from "@sentry/nextjs";

import { getSupabaseAdmin, DOCUMENTS_BUCKET } from "@/lib/supabase";
import { getDocumentQueue } from "@/lib/queue";
import { rateLimit, getClientId } from "@/lib/rateLimit";

export const runtime = "nodejs"; // needs Node APIs (Buffer, queue)

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file

export async function POST(req: Request) {
  try {
    // --- Rate limit ---
    const id = getClientId(req);
    const rl = await rateLimit(id, "upload", 10, 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a moment and try again." },
        { status: 429, headers: { "Retry-After": String(rl.resetSeconds) } },
      );
    }

    const form = await req.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const queue = getDocumentQueue();
    const created: { id: string; name: string }[] = [];

    for (const file of files) {
      if (file.type !== "application/pdf") {
        return NextResponse.json(
          { error: `"${file.name}" is not a PDF.` },
          { status: 400 },
        );
      }
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `"${file.name}" exceeds the 25 MB limit.` },
          { status: 400 },
        );
      }

      const documentId = uuidv4();
      const storagePath = `${documentId}.pdf`;
      const bytes = Buffer.from(await file.arrayBuffer());

      // Upload bytes to Storage.
      const { error: upErr } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .upload(storagePath, bytes, { contentType: "application/pdf" });
      if (upErr) throw new Error(`Storage upload failed: ${upErr.message}`);

      // Create the document row.
      const { error: dbErr } = await supabase.from("documents").insert({
        id: documentId,
        name: file.name,
        status: "pending",
      });
      if (dbErr) throw new Error(`DB insert failed: ${dbErr.message}`);

      // Enqueue async processing.
      await queue.add("process", { documentId, storagePath });
      created.push({ id: documentId, name: file.name });
    }

    return NextResponse.json({ documents: created }, { status: 202 });
  } catch (err) {
    Sentry.captureException(err);
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
