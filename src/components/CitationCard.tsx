// ============================================================================
//  CitationCard — one source under an assistant answer.
//  Shows document name + page + section + confidence, and expands to reveal the
//  exact chunk text that was retrieved (click to highlight the evidence).
// ============================================================================
"use client";

import { useState } from "react";
import type { Citation } from "@/lib/types";
import ConfidenceBadge from "./ConfidenceBadge";

export default function CitationCard({
  citation,
  index,
}: {
  citation: Citation;
  index: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-sand bg-cream/70">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-cream"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="accent-grad flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-creamsoft">
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {citation.document_name}
            </p>
            <p className="truncate text-xs text-inksoft">
              Page {citation.page_number} · {citation.section}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ConfidenceBadge confidence={citation.confidence} />
          <span className="text-maroon/50">{open ? "▲" : "▼"}</span>
        </div>
      </button>

      {open && (
        <div className="border-t border-sand px-3 py-2.5">
          <p className="whitespace-pre-wrap rounded-xl bg-cream p-3 text-xs leading-relaxed text-ink ring-1 ring-sand">
            {citation.content}
          </p>
        </div>
      )}
    </div>
  );
}
