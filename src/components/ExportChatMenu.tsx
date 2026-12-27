import React, { useEffect, useRef, useState } from "react";
import { Download, FileCode, FileText, Share2, Loader2 } from "lucide-react";
import {
  exportChatAsMarkdown,
  exportChatAsPdf,
  exportChatAsText,
  type ExportableMessage,
} from "../utils/exportChat";

interface ExportChatMenuProps {
  theme: "light" | "dark";
  title: string;
  messages: ExportableMessage[];
  onOpenShare: () => void;
}

export const ExportChatMenu: React.FC<ExportChatMenuProps> = ({
  theme,
  title,
  messages,
  onOpenShare,
}) => {
  const [open, setOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isLight = theme === "light";

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handlePdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await exportChatAsPdf(title, messages);
    } finally {
      setExportingPdf(false);
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`px-2.5 py-2 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
          open
            ? isLight
              ? "bg-slate-900/[0.07] text-slate-900"
              : "bg-white/[0.1] text-white"
            : isLight
              ? "hover:bg-slate-900/[0.05] text-slate-600 hover:text-slate-900"
              : "hover:bg-white/[0.07] text-slate-300 hover:text-white"
        }`}
        title="Suhbatni ulashish yoki yuklab olish"
        aria-label="Suhbatni ulashish yoki yuklab olish"
      >
        <Share2 className="h-4 w-4" />
        <span className="hidden xl:inline">Ulashish</span>
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-56 rounded-2xl border p-1.5 shadow-xl z-40 ${
            isLight
              ? "bg-white border-slate-900/[0.08] text-slate-800"
              : "bg-[#1a1f29] border-white/[0.09] text-slate-100"
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenShare();
            }}
            className={`w-full min-h-[42px] px-3 rounded-xl text-[13px] font-medium flex items-center gap-2.5 transition cursor-pointer ${
              isLight ? "hover:bg-blue-50 text-blue-700" : "hover:bg-blue-500/15 text-blue-300"
            }`}
          >
            <Share2 className="h-4 w-4 shrink-0" />
            <span>Havola bilan ulashish</span>
          </button>

          <div
            className={`my-1 h-px ${
              isLight ? "bg-slate-900/[0.06]" : "bg-white/[0.06]"
            }`}
          />

          <button
            type="button"
            onClick={() => {
              exportChatAsMarkdown(title, messages);
              setOpen(false);
            }}
            className={`w-full min-h-[42px] px-3 rounded-xl text-[13px] flex items-center gap-2.5 transition cursor-pointer ${
              isLight ? "hover:bg-slate-900/[0.05]" : "hover:bg-white/[0.07]"
            }`}
          >
            <FileCode className="h-4 w-4 text-slate-400 shrink-0" />
            <span>Markdown (.md)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              exportChatAsText(title, messages);
              setOpen(false);
            }}
            className={`w-full min-h-[42px] px-3 rounded-xl text-[13px] flex items-center gap-2.5 transition cursor-pointer ${
              isLight ? "hover:bg-slate-900/[0.05]" : "hover:bg-white/[0.07]"
            }`}
          >
            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
            <span>Oddiy matn (.txt)</span>
          </button>

          <button
            type="button"
            onClick={handlePdf}
            disabled={exportingPdf}
            className={`w-full min-h-[42px] px-3 rounded-xl text-[13px] flex items-center gap-2.5 transition cursor-pointer disabled:opacity-60 ${
              isLight ? "hover:bg-slate-900/[0.05]" : "hover:bg-white/[0.07]"
            }`}
          >
            {exportingPdf ? (
              <Loader2 className="h-4 w-4 text-slate-400 animate-spin shrink-0" />
            ) : (
              <Download className="h-4 w-4 text-slate-400 shrink-0" />
            )}
            <span>PDF hujjat (.pdf)</span>
          </button>
        </div>
      )}
    </div>
  );
};
