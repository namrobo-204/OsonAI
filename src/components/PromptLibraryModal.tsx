import React, { useEffect, useMemo, useState } from "react";
import { BookMarked, Plus, Search, Trash2, X } from "lucide-react";
import { safeGetItem, safeSetItem } from "../utils/safeStorage";

export interface PromptTemplate {
  id: string;
  title: string;
  category: string;
  prompt: string;
  isCustom?: boolean;
}

const STORAGE_KEY = "osonai_custom_prompts";

const BUILT_IN_PROMPTS: PromptTemplate[] = [
  {
    id: "bi-summary",
    title: "Qisqa konspekt",
    category: "O‘qish",
    prompt: "Quyidagi matnni eng muhim 5 ta bandga ajratib, sodda o‘zbek tilida qisqa konspekt qilib ber:\n\n",
  },
  {
    id: "bi-translate-uz",
    title: "Tabiiy o‘zbekchaga tarjima",
    category: "Til",
    prompt: "Quyidagi matnni ma’nosini saqlagan holda ravon va tabiiy o‘zbek tiliga tarjima qilib ber:\n\n",
  },
  {
    id: "bi-translate-en",
    title: "Ingliz tiliga tarjima",
    category: "Til",
    prompt: "Quyidagi matnni professional va tabiiy ingliz tiliga tarjima qilib ber:\n\n",
  },
  {
    id: "bi-debug",
    title: "Kod xatosini topish",
    category: "Dasturlash",
    prompt: "Quyidagi koddagi xatolarni topib, nima uchun chiqqanini tushuntir va tuzatilgan variantini yozib ber:\n\n",
  },
  {
    id: "bi-explain-simple",
    title: "Sodda tilda tushuntir",
    category: "O‘qish",
    prompt: "Quyidagi mavzuni oddiy hayotiy misollar bilan, 12 yoshli o‘quvchiga tushunarli qilib tushuntirib ber: ",
  },
  {
    id: "bi-telegram-post",
    title: "Telegram kanal posti",
    category: "Kontent",
    prompt: "Quyidagi mavzu uchun Telegram kanalimga chiroyli, qisqa, e’tibor tortadigan sarlavhali post yozib ber: ",
  },
  {
    id: "bi-essay",
    title: "Insho va reja",
    category: "O‘qish",
    prompt: "Quyidagi mavzuda kirish, asosiy qism va xulosadan iborat chiroyli reja hamda insho yozib ber: ",
  },
  {
    id: "bi-english-coach",
    title: "Ingliz tili mashqi",
    category: "Til",
    prompt: "Men bilan ingliz tilida oddiy suhbat qur. Har bir javobimdan keyin xatolarim bo‘lsa, muloyimlik bilan tuzatib ber. Boshladik!",
  },
  {
    id: "bi-idea-list",
    title: "10 ta yangi g‘oya",
    category: "Biznes",
    prompt: "Quyidagi loyiha yoki mavzu bo‘yicha 10 ta amaliy va o‘ziga xos g‘oya ro‘yxatini tuzib ber: ",
  },
  {
    id: "bi-grammar",
    title: "Imlo va tahrir",
    category: "Til",
    prompt: "Quyidagi matnning imlo va tinish belgilaridagi xatolarini tuzatib, yanada chiroyli o‘qiladigan holatga keltir:\n\n",
  },
];

interface PromptLibraryModalProps {
  isOpen: boolean;
  theme: "light" | "dark";
  onSelectPrompt: (prompt: string) => void;
  onClose: () => void;
}

export const PromptLibraryModal: React.FC<PromptLibraryModalProps> = ({
  isOpen,
  theme,
  onSelectPrompt,
  onClose,
}) => {
  const isLight = theme === "light";
  const [search, setSearch] = useState("");
  const [customPrompts, setCustomPrompts] = useState<PromptTemplate[]>(() => {
    try {
      const saved = safeGetItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newText, setNewText] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setSearch("");
    setIsAdding(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const allPrompts = useMemo(
    () => [...customPrompts, ...BUILT_IN_PROMPTS],
    [customPrompts]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allPrompts;
    return allPrompts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q)
    );
  }, [allPrompts, search]);

  const saveCustomList = (next: PromptTemplate[]) => {
    setCustomPrompts(next);
    safeSetItem(STORAGE_KEY, JSON.stringify(next));
  };

  const handleAddCustom = () => {
    const title = newTitle.trim().slice(0, 60);
    const prompt = newText.trim().slice(0, 1000);
    if (!title || !prompt) return;
    const item: PromptTemplate = {
      id: `cp_${Date.now().toString(36)}`,
      title,
      category: "Mening",
      prompt,
      isCustom: true,
    };
    saveCustomList([item, ...customPrompts].slice(0, 30));
    setNewTitle("");
    setNewText("");
    setIsAdding(false);
  };

  const handleDeleteCustom = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    saveCustomList(customPrompts.filter((p) => p.id !== id));
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Promptlar kutubxonasi"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xl max-h-[82vh] flex flex-col rounded-3xl border overflow-hidden shadow-2xl ${
          isLight
            ? "bg-white border-slate-900/[0.08] text-slate-900"
            : "bg-[#181c24] border-white/[0.09] text-slate-100"
        }`}
      >
        <div
          className={`flex items-center justify-between gap-3 px-5 py-4 border-b shrink-0 ${
            isLight ? "border-slate-900/[0.07]" : "border-white/[0.07]"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <BookMarked className="h-4 w-4 text-blue-500 shrink-0" />
            <h2 className="text-[15px] font-semibold truncate">
              Tayyor promptlar kutubxonasi
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsAdding((v) => !v)}
              className={`min-h-[36px] px-3 rounded-xl text-[12.5px] font-medium flex items-center gap-1 transition cursor-pointer ${
                isLight
                  ? "bg-blue-600/10 text-blue-700 hover:bg-blue-600/15"
                  : "bg-blue-400/15 text-blue-300 hover:bg-blue-400/20"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Saqlash</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Yopish"
              className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                isLight
                  ? "hover:bg-slate-900/[0.06] text-slate-500"
                  : "hover:bg-white/[0.08] text-slate-400"
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isAdding && (
          <div
            className={`px-5 py-3.5 border-b space-y-2.5 shrink-0 ${
              isLight
                ? "bg-slate-50 border-slate-900/[0.06]"
                : "bg-white/[0.03] border-white/[0.06]"
            }`}
          >
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Sarlavha (masalan: Fizika masala yechish)"
              className={`w-full min-h-[40px] rounded-xl px-3 text-[13px] outline-none border ${
                isLight
                  ? "bg-white border-slate-900/[0.08] text-slate-900"
                  : "bg-[#13161d] border-white/[0.08] text-slate-100"
              }`}
            />
            <textarea
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              rows={2}
              placeholder="Prompt matni..."
              className={`w-full rounded-xl px-3 py-2 text-[13px] outline-none border resize-none ${
                isLight
                  ? "bg-white border-slate-900/[0.08] text-slate-900"
                  : "bg-[#13161d] border-white/[0.08] text-slate-100"
              }`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-3 py-1.5 rounded-lg text-[12.5px] text-slate-500 hover:bg-slate-500/10 cursor-pointer"
              >
                Bekor
              </button>
              <button
                type="button"
                onClick={handleAddCustom}
                disabled={!newTitle.trim() || !newText.trim()}
                className="px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white cursor-pointer"
              >
                Qo‘shish
              </button>
            </div>
          </div>
        )}

        <div
          className={`flex items-center gap-2.5 px-5 py-2.5 border-b shrink-0 ${
            isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
          }`}
        >
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Shablon qidirish..."
            className="flex-1 bg-transparent outline-none text-[13.5px] placeholder:text-slate-400"
          />
        </div>

        <div className="flex-1 overflow-y-auto soft-scroll p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filtered.length === 0 ? (
            <div className="col-span-full py-10 text-center text-[13px] text-slate-400">
              Mos shablon topilmadi.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectPrompt(item.prompt);
                  onClose();
                }}
                className={`group text-left p-3.5 rounded-2xl border transition cursor-pointer flex flex-col gap-1 ${
                  isLight
                    ? "bg-slate-50/70 hover:bg-blue-50/60 border-slate-900/[0.06] hover:border-blue-300/60"
                    : "bg-white/[0.03] hover:bg-blue-500/10 border-white/[0.06] hover:border-blue-400/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-medium truncate">
                    {item.title}
                  </span>
                  {item.isCustom ? (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => handleDeleteCustom(item.id, e)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleDeleteCustom(item.id, e as any);
                        }
                      }}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-500 shrink-0"
                      title="O‘chirish"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {item.category}
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                  {item.prompt.trim()}
                </p>
              </button>
            ))
          )}
        </div>

        <div
          className={`px-5 py-2.5 border-t text-[11px] text-slate-400 flex items-center justify-between shrink-0 ${
            isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
          }`}
        >
          <span>Bo‘sh maydonga / yozib ham ochishingiz mumkin</span>
          <span className="font-mono tabular-nums">{filtered.length} ta</span>
        </div>
      </div>
    </div>
  );
};
