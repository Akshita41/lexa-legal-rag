// ============================================================================
//  ChatInterface — the chat panel.
//  - Streams the answer from /api/chat (SSE), rendering tokens live.
//  - Loads a past conversation's messages when `conversationId` prop changes.
//  - Tells the parent when a brand-new conversation is created (so History
//    refreshes and highlights it).
// ============================================================================
"use client";

import { useState, useRef, useEffect } from "react";
import type { ChatMessage, Citation } from "@/lib/types";
import MessageBubble from "./MessageBubble";
import { Gavel } from "./LegalArt";
import ImageWithFallback from "./ImageWithFallback";
import { LEGAL_IMAGES } from "@/lib/images";

const SUGGESTIONS = [
  "What was the ratio decidendi of the judgement?",
  "Summarise the key facts of the case.",
  "Which sections of the Act were applied?",
];

export default function ChatInterface({
  conversationId,
  onConversationStarted,
}: {
  conversationId: string | null;
  onConversationStarted: (id: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The conversation currently shown. Kept in a ref so the SSE handler and the
  // load-effect agree on identity without stale closures.
  const currentId = useRef<string | null>(conversationId);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // React to parent selecting a conversation (or "new chat").
  useEffect(() => {
    currentId.current = conversationId;
    if (conversationId === null) {
      setMessages([]);
      setError(null);
      return;
    }
    // Load the selected conversation's history.
    (async () => {
      try {
        const res = await fetch(`/api/conversations?id=${conversationId}`);
        const body = await res.json();
        const loaded: ChatMessage[] = (body.messages ?? []).map(
          (m: {
            role: "user" | "assistant";
            content: string;
            citations?: Citation[];
          }) => ({
            role: m.role,
            content: m.content,
            citations: m.citations ?? [],
          }),
        );
        setMessages(loaded);
      } catch {
        setError("Could not load this conversation.");
      }
    })();
  }, [conversationId]);

  async function send(text?: string) {
    const value = (text ?? input).trim();
    if (!value || streaming) return;
    setError(null);
    setInput("");

    setMessages((m) => [
      ...m,
      { role: "user", content: value },
      { role: "assistant", content: "", citations: [] },
    ]);
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: currentId.current ?? undefined,
          message: value,
        }),
      });
      if (!res.body) throw new Error("No response stream.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(chunk, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          handleEvent(JSON.parse(line.slice(5).trim()));
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
      setMessages((m) => {
        const copy = [...m];
        if (copy.at(-1)?.role === "assistant" && !copy.at(-1)?.content) copy.pop();
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  function handleEvent(payload: {
    type: string;
    text?: string;
    citations?: Citation[];
    conversationId?: string;
    message?: string;
  }) {
    if (payload.type === "conversationId" && payload.conversationId) {
      // A new conversation was created server-side — adopt it and notify parent.
      if (currentId.current !== payload.conversationId) {
        currentId.current = payload.conversationId;
        onConversationStarted(payload.conversationId);
      }
      return;
    }

    setMessages((prev) => {
      const copy = [...prev];
      const last = copy[copy.length - 1];
      if (!last || last.role !== "assistant") return prev;
      switch (payload.type) {
        case "citations":
          last.citations = payload.citations ?? [];
          break;
        case "token":
          last.content += payload.text ?? "";
          break;
        case "error":
          setError(payload.message ?? "Error generating answer.");
          break;
      }
      return copy;
    });
  }

  const empty = messages.length === 0;

  return (
    <div className="flex h-full flex-col">
      {/* Header bar */}
      <div className="flex items-center gap-2 border-b border-sand px-6 py-4">
        <Gavel size={18} className="text-maroon" />
        <h2 className="font-display text-lg font-semibold text-ink">
          Research chat
        </h2>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            {/* Circular framed legal photo — echoing the notary template */}
            <div className="relative h-44 w-44 overflow-hidden rounded-full shadow-xl shadow-maroon/20 ring-4 ring-maroon/80 ring-offset-4 ring-offset-creamsoft">
              <ImageWithFallback
                src={LEGAL_IMAGES.hero}
                alt="Fountain pen on a legal document"
                className="h-44 w-44 object-cover"
              />
            </div>
            <h3 className="mt-6 font-display text-2xl font-semibold text-maroon">
              Ask about your case files
            </h3>
            <p className="mt-2 max-w-md text-sm text-inksoft">
              Every answer is grounded in your uploaded documents, with sources
              and a confidence score you can trust.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full bg-creamsoft px-4 py-2 text-xs font-medium text-maroon ring-1 ring-sand transition hover:bg-white hover:shadow-md"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className="float-in">
              <MessageBubble message={m} />
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error banner */}
      {error && (
        <div className="mx-6 mb-3 rounded-2xl bg-rose-100/80 px-4 py-2.5 text-sm text-rose-700 ring-1 ring-rose-200">
          {error}
        </div>
      )}

      {/* Composer */}
      <div className="border-t border-sand p-4">
        <div className="flex items-end gap-2 rounded-2xl bg-creamsoft p-2 ring-1 ring-sand focus-within:ring-2 focus-within:ring-maroon/40">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Ask about your case files…"
            rows={1}
            className="max-h-32 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-ink placeholder-inksoft/60 focus:outline-none"
          />
          <button
            onClick={() => send()}
            disabled={streaming || !input.trim()}
            className="accent-grad rounded-xl px-5 py-2.5 text-sm font-semibold text-creamsoft shadow-lg shadow-maroon/25 transition hover:brightness-110 disabled:opacity-40"
          >
            {streaming ? "…" : "Ask"}
          </button>
        </div>
      </div>
    </div>
  );
}
