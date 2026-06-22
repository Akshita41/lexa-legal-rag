// ============================================================================
//  Home — "Lexa" legal research workspace.
//  Warm, premium "notary" aesthetic: cream + maroon/burgundy + dusty rose.
//    Left  : brand + legal banner photo + tabs (Documents / History) + credit
//    Right : chat with two-stage RAG, citations, confidence
// ============================================================================
"use client";

import { useState } from "react";
import DocumentUploader from "@/components/DocumentUploader";
import DocumentList from "@/components/DocumentList";
import ChatInterface from "@/components/ChatInterface";
import ConversationHistory from "@/components/ConversationHistory";
import ImageWithFallback from "@/components/ImageWithFallback";
import { ScalesOfJustice, SoftBlob } from "@/components/LegalArt";
import { LEGAL_IMAGES } from "@/lib/images";

type Tab = "documents" | "history";

export default function Home() {
  const [tab, setTab] = useState<Tab>("documents");
  const [docRefreshKey, setDocRefreshKey] = useState(0);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);

  return (
    <main className="relative flex h-screen overflow-hidden">
      <SoftBlob className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 opacity-20 blur-3xl" />
      <SoftBlob className="pointer-events-none absolute -bottom-32 right-10 h-96 w-96 opacity-15 blur-3xl" />

      {/* Sidebar */}
      <aside className="relative z-10 flex w-[340px] shrink-0 flex-col">
        {/* Brand + banner photo */}
        <div className="px-5 pt-5">
          <div className="overflow-hidden rounded-3xl shadow-lg shadow-maroon/15 ring-1 ring-sand">
            <div className="relative h-28">
              <ImageWithFallback
                src={LEGAL_IMAGES.banner}
                alt="Law library"
                className="h-28 w-full object-cover"
              />
              {/* maroon overlay so the logo reads clearly */}
              <div className="absolute inset-0 bg-gradient-to-t from-maroondark/90 via-maroon/45 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 p-3">
                <div className="rounded-xl bg-creamsoft p-1.5 shadow">
                  <ScalesOfJustice size={28} />
                </div>
                <div>
                  <h1 className="font-display text-xl font-bold leading-none text-creamsoft">
                    Lexa
                  </h1>
                  <p className="mt-0.5 text-[11px] font-medium text-blushlight">
                    Legal Case Research
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-4 px-5">
          <div className="flex gap-1 rounded-2xl bg-creamsoft/70 p-1 ring-1 ring-sand">
            {(["documents", "history"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-xl px-3 py-1.5 text-sm font-semibold transition ${
                  tab === t
                    ? "accent-grad text-creamsoft shadow"
                    : "text-maroon/80 hover:bg-creamsoft"
                }`}
              >
                {t === "documents" ? "📚 Documents" : "🕮 History"}
              </button>
            ))}
          </div>
        </div>

        {/* Panel content */}
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {tab === "documents" ? (
            <div className="space-y-4">
              <DocumentUploader
                onUploaded={() => setDocRefreshKey((k) => k + 1)}
              />
              <div>
                <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-inksoft">
                  Knowledge base
                </h2>
                <DocumentList refreshKey={docRefreshKey} />
              </div>
            </div>
          ) : (
            <ConversationHistory
              refreshKey={historyRefreshKey}
              activeId={activeConversationId}
              onSelect={(id) => setActiveConversationId(id)}
              onNew={() => setActiveConversationId(null)}
            />
          )}
        </div>

        {/* Credit */}
        <div className="border-t border-sand px-5 py-3">
          <p className="text-center text-[11px] text-inksoft">
            Crafted with care by{" "}
            <span className="font-display font-semibold text-maroon">
              Akshita Pal
            </span>
          </p>
        </div>
      </aside>

      {/* Chat */}
      <section className="relative z-10 m-3 ml-0 flex min-w-0 flex-1 flex-col overflow-hidden rounded-[28px] glass">
        <ChatInterface
          conversationId={activeConversationId}
          onConversationStarted={(id) => {
            setActiveConversationId(id);
            setHistoryRefreshKey((k) => k + 1);
          }}
        />
      </section>
    </main>
  );
}
