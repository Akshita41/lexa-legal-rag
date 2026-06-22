// ============================================================================
//  DocumentList — uploaded documents and their processing status (soft styling).
//  Polls /api/documents every 3s while any document is still pending/processing
//  so the user sees pending → processing → ready without refreshing.
// ============================================================================
"use client";

import { useEffect, useState, useCallback } from "react";
import type { DocumentRow } from "@/lib/types";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-sand text-inksoft",
  processing: "bg-blush/20 text-maroon animate-pulse",
  ready: "bg-emerald-100 text-emerald-700",
  failed: "bg-rose-100 text-rose-700",
};

export default function DocumentList({ refreshKey }: { refreshKey: number }) {
  const [docs, setDocs] = useState<DocumentRow[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/documents");
      const body = await res.json();
      setDocs(body.documents ?? []);
    } catch {
      /* transient — next poll retries */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    const inFlight = docs.some(
      (d) => d.status === "pending" || d.status === "processing",
    );
    if (!inFlight) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [docs, load]);

  async function remove(id: string) {
    await fetch(`/api/documents?id=${id}`, { method: "DELETE" });
    load();
  }

  if (docs.length === 0) {
    return (
      <p className="rounded-2xl bg-creamsoft/50 px-3 py-6 text-center text-xs text-inksoft">
        No documents yet. Upload PDFs to build your knowledge base. ✦
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {docs.map((d) => (
        <li
          key={d.id}
          className="rounded-2xl border border-sand bg-creamsoft/70 p-3 shadow-sm shadow-maroon/5"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
              {d.name}
            </p>
            <button
              onClick={() => remove(d.id)}
              className="shrink-0 text-xs text-inksoft transition hover:text-rose-600"
              title="Delete document"
            >
              ✕
            </button>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                STATUS_STYLES[d.status] ?? STATUS_STYLES.pending
              }`}
            >
              {d.status}
            </span>
            {d.status === "ready" && (
              <span className="text-[10px] text-inksoft">
                {d.page_count}p · {d.chunk_count} chunks
              </span>
            )}
          </div>
          {d.status === "failed" && d.error_message && (
            <p className="mt-1 text-[10px] text-rose-500">{d.error_message}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
