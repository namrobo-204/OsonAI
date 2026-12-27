import React, { useEffect, useState } from "react";
import { Check, Copy, Link2, Loader2, LogIn, Trash2, X } from "lucide-react";
import {
  createSharedChat,
  deleteSharedChat,
  listMySharedChats,
  type SharedChat,
  type WebSource,
} from "../db";

interface ShareChatModalProps {
  isOpen: boolean;
  theme: "light" | "dark";
  firebaseUser: any | null;
  conversationId: string | null;
  title: string;
  messages: Array<{
    id: string;
    role: "user" | "model";
    text: string;
    timestamp: string | Date;
    sources?: WebSource[];
  }>;
  onNavigateLogin: () => void;
  onClose: () => void;
}

export const ShareChatModal: React.FC<ShareChatModalProps> = ({
  isOpen,
  theme,
  firebaseUser,
  conversationId,
  title,
  messages,
  onNavigateLogin,
  onClose,
}) => {
  const isLight = theme === "light";
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [shares, setShares] = useState<SharedChat[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !firebaseUser || !conversationId) {
      setShares([]);
      return;
    }
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    listMySharedChats(firebaseUser.uid, conversationId)
      .then((list) => {
        if (active) setShares(list);
      })
      .catch(() => {
        if (active) setErrorMsg("Havolalarni yuklashda xatolik yuz berdi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, firebaseUser, conversationId]);

  if (!isOpen) return null;

  const getShareUrl = (shareId: string) => `${window.location.origin}/share/${shareId}`;

  const handleCreateShare = async () => {
    if (!firebaseUser || !conversationId || creating) return;
    setCreating(true);
    setErrorMsg(null);
    try {
      const created = await createSharedChat(firebaseUser.uid, conversationId, title, messages);
      setShares((prev) => [created, ...prev]);
    } catch (err: any) {
      setErrorMsg(err?.message || "Ulashish havolasini yaratib bo‘lmadi.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteShare = async (shareId: string) => {
    setDeletingId(shareId);
    setErrorMsg(null);
    try {
      await deleteSharedChat(shareId);
      setShares((prev) => prev.filter((s) => s.shareId !== shareId));
    } catch {
      setErrorMsg("Havolani bekor qilishda xatolik yuz berdi.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopy = (shareId: string) => {
    navigator.clipboard?.writeText(getShareUrl(shareId));
    setCopiedId(shareId);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Suhbatni ulashish"
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl border p-5 sm:p-6 shadow-2xl ${
          isLight
            ? "bg-white border-slate-900/[0.08] text-slate-900"
            : "bg-[#181c24] border-white/[0.09] text-slate-100"
        }`}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="text-[17px] font-semibold">Suhbatni ulashish</h2>
            <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
              Faqat o‘qish uchun maxsus havola yaratiladi. Email va yuklangan fayllar ulashilmaydi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center cursor-pointer ${
              isLight ? "hover:bg-slate-900/[0.06] text-slate-500" : "hover:bg-white/[0.08] text-slate-400"
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!firebaseUser ? (
          <div
            className={`rounded-2xl p-4 mt-4 border ${
              isLight
                ? "bg-slate-50 border-slate-900/[0.06]"
                : "bg-white/[0.03] border-white/[0.07]"
            }`}
          >
            <p className="text-[13px] text-slate-600 dark:text-slate-300 mb-3.5 leading-relaxed">
              Bulutli ulashish havolasini yaratish uchun Google yoki Email hisobingizga kiring. Suhbatni
              eksport menyusidan `.md`, `.txt` yoki `.pdf` ko‘rinishida hoziroq saqlashingiz mumkin.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateLogin();
              }}
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13.5px] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>Kirish</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4 mt-4">
            <button
              type="button"
              onClick={handleCreateShare}
              disabled={creating || messages.length === 0}
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[13.5px] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
              <span>Yangi ulashish havolasi yaratish</span>
            </button>

            {errorMsg && (
              <p className="text-[12.5px] text-rose-600 dark:text-rose-400">{errorMsg}</p>
            )}

            <div className="space-y-2">
              <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                Ushbu suhbat uchun faol havolalar
              </div>
              {loading ? (
                <div className="py-4 flex justify-center">
                  <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                </div>
              ) : shares.length === 0 ? (
                <p className="text-[12.5px] text-slate-400 dark:text-slate-500 py-2">
                  Hozircha ulashilgan havola yo‘q.
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto soft-scroll">
                  {shares.map((s) => (
                    <div
                      key={s.shareId}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl border ${
                        isLight
                          ? "bg-slate-50 border-slate-900/[0.06]"
                          : "bg-white/[0.04] border-white/[0.07]"
                      }`}
                    >
                      <span className="flex-1 min-w-0 truncate text-[12px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        /share/{s.shareId}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(s.shareId)}
                        className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center transition cursor-pointer ${
                          copiedId === s.shareId
                            ? "text-emerald-600 bg-emerald-500/10"
                            : isLight
                              ? "text-slate-600 hover:bg-slate-900/[0.07]"
                              : "text-slate-300 hover:bg-white/[0.1]"
                        }`}
                        title="Havolani nusxalash"
                      >
                        {copiedId === s.shareId ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteShare(s.shareId)}
                        disabled={deletingId === s.shareId}
                        className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center transition cursor-pointer ${
                          isLight
                            ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            : "text-slate-400 hover:text-rose-400 hover:bg-rose-500/15"
                        }`}
                        title="Havolani o‘chirish (bekor qilish)"
                      >
                        {deletingId === s.shareId ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
