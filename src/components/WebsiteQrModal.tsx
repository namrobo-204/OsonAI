import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  QrCode,
  Download,
  Copy,
  Check,
  ExternalLink,
  Maximize2,
  Smartphone,
  Sparkles,
  Send,
  Globe,
  Share2
} from "lucide-react";

interface WebsiteQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: "light" | "dark";
  onOpenTelegramModal?: () => void;
}

export const WebsiteQrModal: React.FC<WebsiteQrModalProps> = ({
  isOpen,
  onClose,
  theme,
  onOpenTelegramModal
}) => {
  const [copied, setCopied] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);

  const QR_IMAGE_PATH = "/assets/aistudio/URL_QR_Code_974b4945.png";
  const SITE_URL = typeof window !== "undefined" ? window.location.origin : "https://oson-ai.uz";

  const handleCopyLink = () => {
    navigator.clipboard.writeText(SITE_URL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/45 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl soft-modal overflow-hidden"
        >
          {/* Header */}
          <div className="relative overflow-hidden p-6 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-white shrink-0">
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Saytga kirish QR-kodi</h2>
                  <p className="text-[13px] text-slate-300 mt-0.5">
                    Tinglovchilar, ishtirokchilar va hakamlar uchun tezkor kirish
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
                title="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">
            
            {/* Main QR Card */}
            <div
              className={`p-6 rounded-2xl border text-center flex flex-col items-center ${
                theme === "light"
                  ? "bg-slate-50/80 border-slate-200/90"
                  : "bg-[#161a30] border-slate-800"
              }`}
            >
              {/* QR Image with pristine white background */}
              <div className="relative group">
                <div className="p-4 bg-white rounded-2xl border-2 border-indigo-400/30 shadow-xl inline-block">
                  <img
                    src={QR_IMAGE_PATH}
                    alt="OsonAI Veb-saytga Kirish QR Kodi"
                    className="w-48 h-48 sm:w-56 sm:h-56 object-contain rounded-lg"
                  />
                </div>

                {/* Hover to Enlarge / Fullscreen presentation button */}
                <button
                  onClick={() => setIsZoomed(true)}
                  className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 rounded-2xl text-white font-semibold text-xs cursor-pointer shadow-xl"
                  title="Kattalashtirish (Prezentatsiya rejimi)"
                >
                  <Maximize2 className="w-6 h-6 text-sky-400" />
                  <span>Katta ekranda ko'rsatish</span>
                </button>

                <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-600 text-white shadow-md flex items-center gap-1.5 whitespace-nowrap pointer-events-none">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Kamerani qarating</span>
                </div>
              </div>

              <div className="mt-5 max-w-md space-y-1.5">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Telefon kamerangiz orqali skanerlang
                </h3>
                <p className={`text-xs leading-relaxed ${theme === "light" ? "text-slate-600" : "text-slate-400"}`}>
                  Dars, taqdimot yoki konferensiyadagi barcha tinglovchilar va hakamlar o'z telefonlari kamerasini ushbu QR kodga qaratib, hech qanday dastur o'rnatmasdan to'g'ridan-to'g'ri <b>OsonAI</b> veb-platformasiga kira olishadi.
                </p>
              </div>

              {/* Action buttons row */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5 w-full pt-1">
                <button
                  onClick={() => setIsZoomed(true)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 shadow-md shadow-indigo-500/25 transition active:scale-[0.98] cursor-pointer"
                  title="Tinglovchilarga proyektor yoki monitor orqali ko'rsatish"
                >
                  <Maximize2 className="w-4 h-4" />
                  Prezentatsiya ekrani
                </button>

                <a
                  href={QR_IMAGE_PATH}
                  download="OsonAI_Web_Sayt_QR.png"
                  className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    theme === "light"
                      ? "bg-white hover:bg-slate-100 border-slate-200 text-slate-700"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                  }`}
                  title="QR kod tasvirini kompyuterga yuklab olish"
                >
                  <Download className="w-4 h-4 text-sky-500" />
                  Yuklab olish
                </a>

                <button
                  onClick={handleCopyLink}
                  className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    theme === "light"
                      ? "bg-white hover:bg-slate-100 border-slate-200 text-slate-700"
                      : "bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200"
                  }`}
                  title="Sayt havolasidan nusxa olish"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Nusxalandi" : "Havolani nusxalash"}
                </button>
              </div>
            </div>

            {/* Quick Switch to Telegram Bot Card */}
            {onOpenTelegramModal && (
              <div
                onClick={() => {
                  onClose();
                  onOpenTelegramModal();
                }}
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition group ${
                  theme === "light"
                    ? "bg-sky-50/70 hover:bg-sky-100/70 border-sky-200 text-slate-800"
                    : "bg-[#142238] hover:bg-[#1a2d4a] border-sky-500/30 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Send className="w-4 h-4 -translate-x-0.5 translate-y-0.5" />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                      <span>Telegram Bot QR-kodi ham kerakmi?</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      @osonaiuzbot ga ulanish QR-kodini ko'rish uchun bosing
                    </div>
                  </div>
                </div>
                <div className="text-xs font-semibold text-sky-500 group-hover:translate-x-1 transition-transform">
                  →
                </div>
              </div>
            )}

          </div>

          {/* Footer */}
          <div
            className={`p-4 border-t flex items-center justify-between gap-3 ${
              theme === "light"
                ? "bg-slate-50 border-slate-200 text-slate-600"
                : "bg-[#0e101c] border-slate-800/80 text-slate-400"
            }`}
          >
            <div className="text-xs flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-indigo-400" />
              <span>OsonAI — Universal AI Ekotizimi</span>
            </div>

            <button
              onClick={onClose}
              className={`px-4 py-2 text-xs font-medium rounded-xl border transition ${
                theme === "light"
                  ? "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  : "bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              }`}
            >
              Yopish
            </button>
          </div>
        </motion.div>

        {/* Presentation / Huge Zoom Modal */}
        {isZoomed && (
          <div
            onClick={() => setIsZoomed(false)}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-md w-full bg-slate-900 border border-slate-700/80 p-6 sm:p-8 rounded-3xl shadow-2xl text-center text-white space-y-5"
            >
              <button
                onClick={() => setIsZoomed(false)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition cursor-pointer"
                title="Yopish"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                  <QrCode className="w-3.5 h-3.5" />
                  Prezentatsiya & Tinglovchilar
                </span>
                <h3 className="text-xl font-bold tracking-tight mt-2 text-white">
                  OsonAI Saytiga Kirish
                </h3>
                <p className="text-xs text-sky-300">Telefoningiz kamerasini ushbu QR kodga qarating</p>
              </div>

              {/* Extra large QR code for distant projector / screen viewing */}
              <div className="p-4 bg-white rounded-2xl inline-block shadow-2xl border-4 border-indigo-400/40">
                <img
                  src={QR_IMAGE_PATH}
                  alt="OsonAI Veb-saytga Kirish QR Kodi"
                  className="w-60 h-60 sm:w-72 sm:h-72 object-contain"
                />
              </div>

              <p className="text-xs sm:text-sm text-slate-300">
                Barcha tinglovchilar va hakamlar kamerani qaratib, 1 soniyada saytga kira olishadi
              </p>

              <div className="flex items-center justify-center gap-2.5 pt-1">
                <a
                  href={QR_IMAGE_PATH}
                  download="OsonAI_Web_Sayt_QR.png"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 shadow-lg shadow-indigo-500/25 transition"
                >
                  <Download className="w-4 h-4" />
                  Kodni yuklab olish
                </a>

                <button
                  onClick={handleCopyLink}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Nusxalandi" : "Havola"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </AnimatePresence>
  );
};
