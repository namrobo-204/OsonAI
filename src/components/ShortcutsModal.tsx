import React, { useEffect } from "react";
import { Keyboard, X } from "lucide-react";

interface ShortcutsModalProps {
  isOpen: boolean;
  theme: "light" | "dark";
  onClose: () => void;
}

const SHORTCUTS = [
  { label: "Yangi suhbat boshlash", keys: "Ctrl + Shift + O" },
  { label: "Suhbatlardan tezkor qidiruv", keys: "Ctrl + K" },
  { label: "Vaqtinchalik suhbat (Incognito)", keys: "Ctrl + Shift + P" },
  { label: "Yon panelni yig‘ish / ochish", keys: "Ctrl + Shift + S" },
  { label: "Internetdan qidirishni yoqish / o‘chirish", keys: "Ctrl + Shift + I" },
  { label: "Promptlar kutubxonasini ochish", keys: "/" },
  { label: "Klaviatura qisqartmalari oynasi", keys: "Ctrl + /" },
  { label: "Xabar yuborish", keys: "Enter" },
  { label: "Yangi qatorga o‘tish", keys: "Shift + Enter" },
  { label: "Oynani yopish / to‘xtatish", keys: "Esc" },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  isOpen,
  theme,
  onClose,
}) => {
  const isLight = theme === "light";

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Klaviatura qisqartmalari"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl border overflow-hidden shadow-2xl ${
          isLight
            ? "bg-white border-slate-900/[0.08] text-slate-900"
            : "bg-[#181c24] border-white/[0.09] text-slate-100"
        }`}
      >
        <div
          className={`flex items-center justify-between gap-3 px-5 py-4 border-b ${
            isLight ? "border-slate-900/[0.07]" : "border-white/[0.07]"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-4 w-4 text-blue-500 shrink-0" />
            <h2 className="text-[15px] font-semibold">Klaviatura qisqartmalari</h2>
          </div>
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

        <div className="p-3 divide-y divide-slate-900/[0.05] dark:divide-white/[0.05] max-h-[65vh] overflow-y-auto soft-scroll">
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between gap-3 px-2.5 py-2.5 text-[13px]"
            >
              <span className={isLight ? "text-slate-700" : "text-slate-300"}>
                {s.label}
              </span>
              <kbd
                className={`font-mono tabular-nums text-[11px] px-2 py-1 rounded-lg border whitespace-nowrap shrink-0 ${
                  isLight
                    ? "bg-slate-50 border-slate-900/[0.1] text-slate-700"
                    : "bg-white/[0.05] border-white/[0.12] text-slate-200"
                }`}
              >
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
