// ============================================================================
//  DocumentUploader — multi-file PDF upload control (soft premium styling).
//  Sends files to /api/upload (which enqueues async processing) and surfaces
//  upload errors gracefully. Parent re-fetches the document list on success.
// ============================================================================
"use client";

import { useRef, useState } from "react";

export default function DocumentUploader({
  onUploaded,
}: {
  onUploaded: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      Array.from(files).forEach((f) => form.append("files", f));
      const res = await fetch("/api/upload", { method: "POST", body: form });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Upload failed.");
      }
      onUploaded();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        multiple
        hidden
        onChange={(e) => handleFiles(e.target.files)}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="group w-full rounded-2xl border-2 border-dashed border-sand bg-creamsoft/50 px-4 py-5 text-center transition hover:border-maroon/50 hover:bg-creamsoft disabled:opacity-50"
      >
        <div className="text-2xl">{busy ? "⏳" : "📄"}</div>
        <p className="mt-1 text-sm font-semibold text-maroon">
          {busy ? "Uploading…" : "Upload legal PDFs"}
        </p>
        <p className="mt-0.5 text-[11px] text-inksoft">
          Judgements · case files · acts
        </p>
      </button>
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
    </div>
  );
}
