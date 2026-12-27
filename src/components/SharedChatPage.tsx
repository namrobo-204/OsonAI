import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";
import { getSharedChat, sanitizeWebUrl, type SharedChat } from "../db";
import { SoftMarkdown } from "./SoftMarkdown";

interface SharedChatPageProps {
  shareId: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export const SharedChatPage: React.FC<SharedChatPageProps> = ({
  shareId,
  theme,
  onToggleTheme,
  onNavigate,
}) => {
  const isLight = theme === "light";
  const [loading, setLoading] = useState(true);
  const [chat, setChat] = useState<SharedChat | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    getSharedChat(shareId)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setErrorMsg("Bu ulashilgan suhbat topilmadi yoki o‘chirib yuborilgan.");
        } else {
          setChat(res);
          document.title = `${res.title} — OsonAI`;
        }
      })
      .catch(() => {
        if (active) setErrorMsg("Suhbatni yuklashda xatolik yuz berdi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareId]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyPageLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="min-h-screen w-full soft-canvas flex flex-col">
      <header
        className={`sticky top-0 z-20 h-16 px-4 sm:px-6 flex items-center justify-between border-b soft-glass ${
          isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className={`min-h-[40px] px-3 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
              isLight
                ? "text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-900"
                : "text-slate-300 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>OsonAI</span>
          </button>
          <span
            className={`text-[14px] font-semibold truncate ${
              isLight ? "text-slate-900" : "text-slate-100"
            }`}
          >
            {chat?.title || "Ulashilgan suhbat"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {chat && (
            <button
              type="button"
              onClick={handleCopyPageLink}
              className={`min-h-[40px] px-3 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                copiedLink
                  ? "text-emerald-600 bg-emerald-500/10"
                  : isLight
                    ? "text-slate-600 hover:bg-slate-900/[0.05]"
                    : "text-slate-300 hover:bg-white/[0.08]"
              }`}
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span className="hidden sm:inline">{copiedLink ? "Nusxalandi" : "Havola"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Mavzuni almashtirish"
            className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition cursor-pointer ${
              isLight ? "text-slate-600 hover:bg-slate-900/[0.05]" : "text-slate-300 hover:bg-white/[0.08]"
            }`}
          >
            {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-amber-400" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
            <span className="text-[14px]">Suhbat yuklanmoqda...</span>
          </div>
        ) : errorMsg || !chat ? (
          <div
            className={`rounded-3xl border p-8 text-center ${
              isLight ? "bg-white border-slate-900/[0.07]" : "bg-[#1a1e27] border-white/[0.07]"
            }`}
          >
            <p className="text-[15px] text-slate-600 dark:text-slate-300 mb-5">{errorMsg}</p>
            <button
              type="button"
              onClick={() => onNavigate("/")}
              className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[14px] font-medium cursor-pointer"
            >
              OsonAI’ga qaytish
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="pb-4 border-b border-slate-900/[0.07] dark:border-white/[0.07]">
              <h1
                className={`text-2xl sm:text-[26px] font-semibold tracking-tight ${
                  isLight ? "text-slate-900" : "text-slate-50"
                }`}
              >
                {chat.title}
              </h1>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-1">
                OsonAI orqali ulashilgan suhbat · Faqat o‘qish rejimi
              </p>
            </div>

            {chat.messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id || idx}
                  className={isUser ? "flex justify-end" : "flex gap-3.5 items-start"}
                >
                  {!isUser && (
                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shrink-0 mt-0.5">
                      <Sparkles className="h-4 w-4" />
                    </div>
                  )}
                  <div className={isUser ? "max-w-[85%]" : "flex-1 min-w-0"}>
                    <div
                      className={
                        isUser
                          ? "rounded-3xl px-5 py-3 text-[15px] leading-[1.6] soft-user-bubble select-text"
                          : `select-text ${isLight ? "text-slate-800" : "text-slate-200"}`
                      }
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      ) : (
                        <SoftMarkdown
                          text={msg.text}
                          msgId={msg.id || String(idx)}
                          theme={theme}
                          stream={false}
                          copiedId={copiedId}
                          onCopy={handleCopy}
                        />
                      )}
                    </div>

                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-500 dark:text-slate-400">
                        <span className="font-medium">Manbalar:</span>
                        {msg.sources.map((src, sIdx) => {
                          const safeHref = sanitizeWebUrl(src.url);
                          if (!safeHref) return null;
                          let label = src.title || "";
                          if (!label) {
                            try {
                              label = new URL(safeHref).hostname.replace(/^www\./, "");
                            } catch {
                              label = safeHref;
                            }
                          }
                          return (
                            <React.Fragment key={safeHref}>
                              {sIdx > 0 && <span aria-hidden="true">·</span>}
                              <a
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline max-w-[220px] truncate"
                              >
                                <span className="truncate">{label}</span>
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="pt-6 border-t border-slate-900/[0.07] dark:border-white/[0.07] flex justify-center">
              <button
                type="button"
                onClick={() => onNavigate("/")}
                className="min-h-[44px] px-6 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-[14px] font-medium flex items-center gap-2 transition cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>OsonAI’da yangi suhbat boshlash</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
