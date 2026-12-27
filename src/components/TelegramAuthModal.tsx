import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Copy, Check, ExternalLink, RefreshCw, Loader2, Send } from "lucide-react";
import {
  checkTelegramAuthStatus,
  startTelegramAuth,
  type TelegramAuthStartResult,
  type TelegramUserProfile,
} from "../utils/telegramAuth";

interface TelegramAuthModalProps {
  isOpen: boolean;
  mode: "login" | "register";
  theme: "light" | "dark";
  onClose: () => void;
  onSuccess: (user: TelegramUserProfile) => void;
}

export const TelegramAuthModal: React.FC<TelegramAuthModalProps> = ({
  isOpen,
  mode,
  theme,
  onClose,
  onSuccess,
}) => {
  const isLight = theme === "light";
  const [session, setSession] = useState<TelegramAuthStartResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);

  const beginSession = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setCopied(false);
    try {
      const next = await startTelegramAuth();
      setSession(next);
      setSecondsLeft(Math.max(0, Math.floor((next.expiresAt - Date.now()) / 1000)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setSession(null);
      setError(null);
      return;
    }
    beginSession();
  }, [isOpen, beginSession]);

  useEffect(() => {
    if (!isOpen || !session) return;
    const timer = window.setInterval(() => {
      const rem = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, session]);

  useEffect(() => {
    if (!isOpen || !session || secondsLeft <= 0) return;
    let cancelled = false;

    const poll = window.setInterval(async () => {
      try {
        const result = await checkTelegramAuthStatus(session.sessionId);
        if (cancelled) return;
        if (result.status === "verified" && result.user) {
          window.clearInterval(poll);
          onSuccess(result.user);
        } else if (result.status === "expired") {
          window.clearInterval(poll);
          setSecondsLeft(0);
        }
      } catch {
        // Keep polling softly on transient network glitches
      }
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [isOpen, session, secondsLeft, onSuccess]);

  if (!isOpen) return null;

  const handleCopyCode = async () => {
    if (!session?.code) return;
    try {
      await navigator.clipboard.writeText(session.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted WebViews
    }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <AnimatePresence>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/50 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl soft-modal overflow-hidden"
        >
          <div
            className={`px-5 pt-5 pb-4 border-b flex items-center justify-between ${
              isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-2xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                <Send className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2
                  className={`text-[16px] font-semibold truncate ${
                    isLight ? "text-slate-900" : "text-slate-50"
                  }`}
                >
                  {mode === "register"
                    ? "Telegram orqali ro‘yxatdan o‘tish"
                    : "Telegram orqali kirish"}
                </h2>
                <p className={`text-[12px] ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Botda tasdiqlab, darhol kiring
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Yopish"
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                isLight
                  ? "hover:bg-slate-900/[0.06] text-slate-500"
                  : "hover:bg-white/[0.08] text-slate-400"
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className="p-5 sm:p-6 space-y-4"
            style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
          >
            {isLoading ? (
              <div className="py-10 flex flex-col items-center gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
                <span className={`text-[13px] ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Tasdiqlash kodi tayyorlanmoqda...
                </span>
              </div>
            ) : error ? (
              <div className="space-y-4">
                <div
                  className={`p-3.5 rounded-2xl text-[13px] ${
                    isLight ? "bg-rose-50 text-rose-700" : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {error}
                </div>
                <button
                  type="button"
                  onClick={beginSession}
                  className="w-full min-h-[44px] rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Qayta urinish</span>
                </button>
              </div>
            ) : session ? (
              <>
                <p className={`text-[13px] leading-relaxed ${isLight ? "text-slate-600" : "text-slate-300"}`}>
                  1. Quyidagi tugma bilan <strong>@{session.botUsername}</strong> botini oching va{" "}
                  <strong>Start</strong> bosing — yoki 6 xonali kodni botga yuboring:
                </p>

                <div
                  className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                    isLight
                      ? "bg-slate-50 border-slate-900/[0.08]"
                      : "bg-white/[0.04] border-white/[0.08]"
                  }`}
                >
                  <div>
                    <div className={`text-[11px] mb-1 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                      Tasdiqlash kodi ·{" "}
                      <span className="font-mono tabular-nums">
                        {mins}:{String(secs).padStart(2, "0")}
                      </span>
                    </div>
                    <div
                      className={`font-mono tabular-nums text-[28px] font-bold tracking-[0.22em] ${
                        isLight ? "text-slate-900" : "text-slate-50"
                      }`}
                    >
                      {session.code}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className={`min-h-[42px] px-3.5 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                      isLight
                        ? "bg-white border border-slate-900/[0.08] text-slate-700 hover:bg-slate-100"
                        : "bg-white/[0.08] text-slate-100 hover:bg-white/[0.14]"
                    }`}
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    <span>{copied ? "Nusxa" : "Nusxalash"}</span>
                  </button>
                </div>

                {secondsLeft > 0 ? (
                  <>
                    <a
                      href={session.deepLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[46px] rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition no-underline"
                    >
                      <Send className="h-4 w-4" />
                      <span>Botni ochish (@{session.botUsername})</span>
                      <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                    </a>
                    <div
                      className={`flex items-center justify-center gap-2 text-[12px] ${
                        isLight ? "text-slate-500" : "text-slate-400"
                      }`}
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500" />
                      <span>Telegram tasdiqlashi kutilmoqda...</span>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <p className={`text-[13px] text-center ${isLight ? "text-amber-700" : "text-amber-300"}`}>
                      Kod muddati tugadi. Yangi kod oling.
                    </p>
                    <button
                      type="button"
                      onClick={beginSession}
                      className="w-full min-h-[44px] rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Yangi kod olish</span>
                    </button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
