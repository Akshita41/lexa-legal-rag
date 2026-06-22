// ============================================================================
//  MessageBubble — renders one chat message.
//  User    : maroon→rose gradient bubble.
//  Assistant: cream card with citation cards + cross-reference note.
// ============================================================================
"use client";

import type { ChatMessage } from "@/lib/types";
import CitationCard from "./CitationCard";

export default function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  const citations = message.citations ?? [];
  const distinctDocs = Array.from(new Set(citations.map((c) => c.document_id)));

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-3xl px-5 py-3.5 ${
          isUser
            ? "accent-grad text-creamsoft shadow-lg shadow-maroon/25"
            : "bg-creamsoft/90 text-ink shadow-md shadow-maroon/10 ring-1 ring-sand"
        }`}
      >
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {message.content || (
            <span className="inline-flex items-center gap-1 text-maroon">
              <span className="h-2 w-2 animate-bounce rounded-full bg-maroon [animation-delay:-0.2s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-blush [animation-delay:-0.1s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-blushlight" />
            </span>
          )}
        </p>

        {!isUser && citations.length > 0 && (
          <div className="mt-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-maroon">
                Sources
              </p>
              {distinctDocs.length > 1 && (
                <p className="rounded-full bg-maroon/10 px-2 py-0.5 text-[11px] font-medium text-maroon">
                  ⤬ cross-referenced across {distinctDocs.length} documents
                </p>
              )}
            </div>
            {citations.map((c, i) => (
              <CitationCard key={c.chunk_id} citation={c} index={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
