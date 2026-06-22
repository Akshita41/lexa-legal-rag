// ============================================================================
//  ConversationHistory — browse past chats.
//  Lists conversations (newest first) from /api/conversations. Clicking one
//  loads its messages back into the chat panel; the active one is highlighted.
// ============================================================================
"use client";

import { useCallback, useEffect, useState } from "react";

interface ConversationRow {
  id: string;
  title: string;
  created_at: string;
}

export default function ConversationHistory({
  refreshKey,
  activeId,
  onSelect,
  onNew,
}: {
  refreshKey: number;
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  const [items, setItems] = useState<ConversationRow[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      const body = await res.json();
      setItems(body.conversations ?? []);
    } catch {
      /* transient */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <div className="space-y-3">
      <button
        onClick={onNew}
        className="accent-grad w-full rounded-2xl px-4 py-2.5 text-sm font-semibold text-creamsoft shadow-lg shadow-maroon/25 transition hover:brightness-110 active:scale-[0.99]"
      >
        ✦ New conversation
      </button>

      {items.length === 0 ? (
        <p className="px-1 py-4 text-center text-xs text-inksoft">
          Your past questions will appear here.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((c) => {
            const active = c.id === activeId;
            return (
              <li key={c.id}>
                <button
                  onClick={() => onSelect(c.id)}
                  className={`w-full truncate rounded-xl px-3 py-2 text-left text-sm transition ${
                    active
                      ? "bg-creamsoft font-semibold text-maroon shadow-sm ring-1 ring-sand"
                      : "text-ink/80 hover:bg-creamsoft/60"
                  }`}
                  title={c.title}
                >
                  <span className="mr-1.5 opacity-60">🕮</span>
                  {c.title}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
