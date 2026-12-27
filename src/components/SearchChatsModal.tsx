import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, Pin, Archive, MessageSquare } from "lucide-react";

export interface SearchableConversation {
  id: string;
  title: string;
  messages: Array<{ role: "user" | "model"; text: string }>;
  createdAt: Date | string;
  pinned?: boolean;
  archived?: boolean;
}

interface SearchChatsModalProps {
  isOpen: boolean;
  theme: "light" | "dark";
  conversations: SearchableConversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export const SearchChatsModal: React.FC<SearchChatsModalProps> = ({
  isOpen,
  theme,
  conversations,
  activeId,
  onSelect,
  onClose,
}) => {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const isLight = theme === "light";

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const mapped = conversations
      .map((conv) => {
        if (!q) {
          return { conv, snippet: "", score: conv.pinned ? 2 : 1 };
        }
        const titleHit = (conv.title || "").toLowerCase().includes(q);
        const msgHit = conv.messages.find((m) => (m.text || "").toLowerCase().includes(q));
        if (!titleHit && !msgHit) return null;

        let snippet = "";
        if (msgHit) {
          const text = msgHit.text.replace(/\s+/g, " ").trim();
          const idx = text.toLowerCase().indexOf(q);
          const start = Math.max(0, idx - 32);
          const end = Math.min(text.length, idx + q.length + 58);
          snippet = (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
        }
        return { conv, snippet, score: titleHit ? 3 : 1 };
      })
      .filter((x): x is { conv: SearchableConversation; snippet: string; score: number } => Boolean(x));

    return mapped
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return new Date(b.conv.createdAt).getTime() - new Date(a.conv.createdAt).getTime();
      })
      .slice(0, 30);
  }, [conversations, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Suhbatlardan qidiruv"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-3xl overflow-hidden border shadow-2xl ${
          isLight
            ? "bg-white border-slate-900/[0.08] text-slate-900"
            : "bg-[#181c24] border-white/[0.09] text-slate-100"
        }`}
      >
        <div
          className={`flex items-center gap-3 px-4 py-3.5 border-b ${
            isLight ? "border-slate-900/[0.07]" : "border-white/[0.07]"
          }`}
        >
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Suhbat sarlavhasi yoki xabar matnidan qidiring..."
            className="flex-1 bg-transparent outline-none text-[14px] placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition cursor-pointer ${
              isLight ? "hover:bg-slate-900/[0.06] text-slate-500" : "hover:bg-white/[0.08] text-slate-400"
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto soft-scroll p-2 space-y-0.5">
          {results.length === 0 ? (
            <div className="py-10 px-4 text-center text-[13px] text-slate-500 dark:text-slate-400">
              Hech qanday suhbat topilmadi.
            </div>
          ) : (
            results.map(({ conv, snippet }) => {
              const isActive = conv.id === activeId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    onSelect(conv.id);
                    onClose();
                  }}
                  className={`w-full text-left px-3.5 py-3 rounded-2xl transition flex items-start gap-3 cursor-pointer min-h-[48px] ${
                    isActive
                      ? isLight
                        ? "bg-blue-600/10 text-slate-900"
                        : "bg-blue-400/15 text-slate-50"
                      : isLight
                        ? "hover:bg-slate-900/[0.045]"
                        : "hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="mt-0.5 text-slate-400 shrink-0">
                    {conv.pinned ? (
                      <Pin className="h-4 w-4 text-blue-500" />
                    ) : conv.archived ? (
                      <Archive className="h-4 w-4 text-amber-500" />
                    ) : (
                      <MessageSquare className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[13.5px] font-medium truncate">
                      <span className="truncate">{conv.title}</span>
                      {conv.archived && (
                        <span className="text-[11px] font-normal text-amber-600 dark:text-amber-400 shrink-0">
                          · Arxiv
                        </span>
                      )}
                      {conv.pinned && !conv.archived && (
                        <span className="text-[11px] font-normal text-blue-600 dark:text-blue-400 shrink-0">
                          · Qadalgan
                        </span>
                      )}
                    </div>
                    {snippet && (
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {snippet}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div
          className={`px-4 py-2.5 border-t flex items-center justify-between text-[11px] text-slate-400 ${
            isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
          }`}
        >
          <span>{results.length} ta natija</span>
          <span className="font-mono tabular-nums">Ctrl+K · Esc</span>
        </div>
      </div>
    </div>
  );
};
