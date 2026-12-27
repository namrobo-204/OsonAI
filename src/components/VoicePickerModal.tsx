import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Volume2, VolumeX, Check, Loader2, AudioLines } from "lucide-react";
import { VOICE_ACTORS, VoiceActor, playSpeech, stopSpeech } from "../utils/speech";

interface VoicePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  theme: "light" | "dark";
}

export const VoicePickerModal: React.FC<VoicePickerModalProps> = ({
  isOpen,
  onClose,
  selectedVoiceId,
  onSelectVoice,
  theme,
}) => {
  const isLight = theme === "light";
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    stopSpeech();
    setPreviewingId(null);
    setLoadingPreviewId(null);
    setErrorMsg(null);
    onClose();
  };

  const handlePreview = (actor: VoiceActor, e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMsg(null);

    if (previewingId === actor.id || loadingPreviewId === actor.id) {
      stopSpeech();
      setPreviewingId(null);
      setLoadingPreviewId(null);
      return;
    }

    playSpeech(actor.sampleText, actor.id, {
      onLoading: () => {
        setLoadingPreviewId(actor.id);
        setPreviewingId(null);
      },
      onStart: () => {
        setLoadingPreviewId(null);
        setPreviewingId(actor.id);
      },
      onEnd: () => {
        setLoadingPreviewId(null);
        setPreviewingId(null);
      },
      onError: (msg) => {
        setLoadingPreviewId(null);
        setPreviewingId(null);
        setErrorMsg(msg);
      },
    });
  };

  return (
    <AnimatePresence>
      <div
        onClick={handleClose}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg rounded-3xl soft-modal overflow-hidden"
        >
          {/* Header */}
          <div
            className={`px-6 py-5 border-b flex items-center justify-between ${
              isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
                <AudioLines className="h-5 w-5" />
              </div>
              <div>
                <h2
                  className={`text-[17px] font-semibold tracking-tight ${
                    isLight ? "text-slate-900" : "text-slate-50"
                  }`}
                >
                  OsonAI ovoz aktyorlari
                </h2>
                <p
                  className={`text-[13px] ${
                    isLight ? "text-slate-500" : "text-slate-400"
                  }`}
                >
                  O'zingizga yoqqan tabiiy neyron ovozni tanlang
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className={`p-2 rounded-xl transition cursor-pointer ${
                isLight
                  ? "hover:bg-slate-900/[0.06] text-slate-500"
                  : "hover:bg-white/[0.08] text-slate-400"
              }`}
              title="Yopish"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Actor List */}
          <div className="p-4 space-y-2 max-h-[62vh] overflow-y-auto soft-scroll">
            {errorMsg && (
              <div
                className={`px-3.5 py-2.5 rounded-2xl text-[13px] ${
                  isLight
                    ? "bg-rose-50 text-rose-700"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                {errorMsg}
              </div>
            )}

            {VOICE_ACTORS.map((actor) => {
              const isSelected = selectedVoiceId === actor.id;
              const isLoading = loadingPreviewId === actor.id;
              const isPlaying = previewingId === actor.id;

              return (
                <div
                  key={actor.id}
                  onClick={() => onSelectVoice(actor.id)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? isLight
                        ? "bg-blue-600/[0.07] border-blue-500/35"
                        : "bg-blue-400/[0.1] border-blue-400/35"
                      : isLight
                        ? "bg-slate-50/70 hover:bg-slate-100/80 border-slate-900/[0.05]"
                        : "bg-white/[0.03] hover:bg-white/[0.06] border-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${actor.accentClass} text-white flex items-center justify-center font-semibold text-[15px] shrink-0 shadow-xs`}
                    >
                      {actor.name[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold text-[14px] ${
                            isLight ? "text-slate-900" : "text-slate-100"
                          }`}
                        >
                          {actor.name}
                        </span>
                        <span
                          className={`text-[12px] ${
                            isLight ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          {actor.gender} · {actor.vibe}
                        </span>
                      </div>
                      <p
                        className={`text-[12px] mt-0.5 truncate ${
                          isLight ? "text-slate-500" : "text-slate-400"
                        }`}
                      >
                        {actor.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handlePreview(actor, e)}
                      className={`px-3 py-1.5 rounded-xl text-[12px] font-medium flex items-center gap-1.5 transition cursor-pointer active:scale-95 ${
                        isPlaying || isLoading
                          ? isLight
                            ? "bg-blue-600 text-white"
                            : "bg-blue-500 text-white"
                          : isLight
                            ? "bg-white hover:bg-slate-200/70 text-slate-700 border border-slate-900/[0.07]"
                            : "bg-white/[0.07] hover:bg-white/[0.12] text-slate-200"
                      }`}
                      title="Ovozni sinab ko'rish"
                    >
                      {isLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isPlaying ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">
                        {isLoading ? "Yuklanmoqda" : isPlaying ? "To'xtatish" : "Sinash"}
                      </span>
                    </button>

                    <div
                      className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 transition ${
                        isSelected
                          ? "bg-blue-600 text-white"
                          : isLight
                            ? "border border-slate-300"
                            : "border border-white/15"
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div
            className={`px-6 py-4 border-t flex items-center justify-between ${
              isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
            }`}
          >
            <span className={`text-[12px] ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              O'zbek, ingliz va rus tillarini avtomatik o'qiydi
            </span>
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl text-[13px] font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition cursor-pointer"
            >
              Tayyor
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
