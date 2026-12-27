import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Volume2,
  VolumeX,
  Check,
  Loader2,
  AudioLines,
  Download,
  Play,
  Pause,
  FileAudio,
  Trash2,
} from "lucide-react";
import {
  VOICE_ACTORS,
  VoiceActor,
  detectTextLanguage,
  playSpeech,
  stopSpeech,
} from "../utils/speech";
import { apiUrl } from "../utils/api";
import {
  base64ToAudioBlob,
  encodeAudioBase64ToMp3,
  formatBytes,
} from "../utils/mp3Encoder";

export type VoiceStudioTab = "mp3" | "actors";

interface VoiceStudioModalProps {
  isOpen: boolean;
  initialTab?: VoiceStudioTab;
  onClose: () => void;
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  theme: "light" | "dark";
}

const STARTER_SAMPLES = [
  {
    label: "Tabrik",
    text: "Assalomu alaykum! Sizga va yaqinlaringizga sog'lik, quvonch va katta muvaffaqiyatlar tilayman!",
  },
  {
    label: "Reklama",
    text: "Yangi loyiha, dars yoki mahsulotingizni tez va sifatli taqdim eting. OsonAI bilan barcha vazifalar oson!",
  },
  {
    label: "Ssenariy",
    text: "Bugungi darsimizda sun'iy intellekt qanday ishlashini sodda va tushunarli misollar bilan ko'rib chiqamiz.",
  },
];

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export const VoiceStudioModal: React.FC<VoiceStudioModalProps> = ({
  isOpen,
  initialTab = "mp3",
  onClose,
  selectedVoiceId,
  onSelectVoice,
  theme,
}) => {
  const isLight = theme === "light";
  const [activeTab, setActiveTab] = useState<VoiceStudioTab>(initialTab);

  // Actors tab state
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [actorErrorMsg, setActorErrorMsg] = useState<string | null>(null);

  // MP3 Studio tab state
  const [scriptText, setScriptText] = useState("");
  const [studioVoiceId, setStudioVoiceId] = useState(selectedVoiceId);
  const [isGenerating, setIsGenerating] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [generatedMp3, setGeneratedMp3] = useState<{
    blob: Blob;
    url: string;
    sizeBytes: number;
    durationSec: number;
    voiceName: string;
    filename: string;
    formatLabel: "MP3" | "WAV";
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<
    Map<
      string,
      {
        blob: Blob;
        url: string;
        sizeBytes: number;
        durationSec: number;
        voiceName: string;
        filename: string;
        formatLabel: "MP3" | "WAV";
      }
    >
  >(new Map());

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setStudioVoiceId(selectedVoiceId);
    }
  }, [isOpen, initialTab, selectedVoiceId]);

  useEffect(() => {
    if (audioRef.current && generatedMp3?.url) {
      audioRef.current.load();
    }
  }, [generatedMp3?.url]);

  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      cache.forEach((entry) => URL.revokeObjectURL(entry.url));
      cache.clear();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!isOpen) return null;

  const stopStudioAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleClose = () => {
    stopSpeech();
    stopStudioAudio();
    setPreviewingId(null);
    setLoadingPreviewId(null);
    setActorErrorMsg(null);
    setStudioError(null);
    onClose();
  };

  const handlePreview = (actor: VoiceActor, e: React.MouseEvent) => {
    e.stopPropagation();
    setActorErrorMsg(null);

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
        setActorErrorMsg(msg);
      },
    });
  };

  const handleGenerateMp3 = async () => {
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setStudioError("Avval o‘zbekcha yoki boshqa tildagi matnni kiriting.");
      return;
    }

    stopSpeech();
    stopStudioAudio();
    setStudioError(null);
    setIsGenerating(true);

    const cacheKey = `${studioVoiceId}:${trimmed}`;
    const cachedEntry = audioCacheRef.current.get(cacheKey);
    if (cachedEntry) {
      setGeneratedMp3(cachedEntry);
      setCurrentTime(0);
      setIsGenerating(false);
      return;
    }

    try {
      const detected = detectTextLanguage(trimmed);
      const response = await fetch(apiUrl("/api/tts"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          voiceId: studioVoiceId,
          language: detected.code,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.audioBase64) {
        if (response.status === 429) {
          setStudioError(
            payload?.error ||
              "Ovoz yaratish limiti vaqtincha tugadi. Birozdan so‘ng qayta urinib ko‘ring."
          );
        } else {
          setStudioError(
            payload?.error || "Ovoz yaratishda xatolik yuz berdi. Qayta urinib ko‘ring."
          );
        }
        return;
      }

      let blob: Blob;
      let durationSec = 0;
      let formatLabel: "MP3" | "WAV" = "MP3";
      let ext: "mp3" | "wav" = "mp3";

      try {
        const encoded = await encodeAudioBase64ToMp3(
          payload.audioBase64,
          payload.mimeType || "audio/wav",
          128
        );
        blob = encoded.blob;
        durationSec = encoded.durationSec;
      } catch (encodeErr) {
        console.warn("MP3 encoding failed, falling back to WAV:", encodeErr);
        const fallback = base64ToAudioBlob(
          payload.audioBase64,
          payload.mimeType || "audio/wav"
        );
        blob = fallback.blob;
        durationSec = fallback.durationSec;
        ext = fallback.ext;
        formatLabel = ext === "mp3" ? "MP3" : "WAV";
      }

      const url = URL.createObjectURL(blob);
      const actor = VOICE_ACTORS.find((v) => v.id === studioVoiceId) || VOICE_ACTORS[0];
      const dateStamp = new Date().toISOString().slice(0, 10);
      const filename = `osonai-${actor.id}-${dateStamp}.${ext}`;
      const entry = {
        blob,
        url,
        sizeBytes: blob.size,
        durationSec,
        voiceName: actor.name,
        filename,
        formatLabel,
      };

      const cache = audioCacheRef.current;
      if (cache.size >= 10) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) {
          const oldEntry = cache.get(oldestKey);
          if (oldEntry) URL.revokeObjectURL(oldEntry.url);
          cache.delete(oldestKey);
        }
      }
      cache.set(cacheKey, entry);

      setGeneratedMp3(entry);
      setCurrentTime(0);
    } catch (err) {
      console.error("VoiceStudio error:", err);
      setStudioError(
        "Audio yaratishda xatolik yuz berdi. Internetni tekshirib qayta urinib ko‘ring."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTogglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !generatedMp3) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch (playErr) {
        console.warn("Audio play blocked:", playErr);
        setStudioError("Brauzer audio ijrosini chekladi. Yana bir bor bosing.");
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(e.target.value);
    setCurrentTime(value);
    if (audioRef.current) {
      audioRef.current.currentTime = value;
    }
  };

  const charCount = scriptText.length;

  return (
    <AnimatePresence>
      <div
        onClick={handleClose}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/45 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 16 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl soft-modal overflow-hidden"
        >
          {/* Header */}
          <div
            className={`px-5 sm:px-6 pt-5 pb-4 border-b shrink-0 ${
              isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
            }`}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
                  <AudioLines className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    className={`text-[16px] sm:text-[17px] font-semibold tracking-tight truncate ${
                      isLight ? "text-slate-900" : "text-slate-50"
                    }`}
                  >
                    OsonAI Ovoz Studiyasi
                  </h2>
                  <p
                    className={`text-[12px] truncate ${
                      isLight ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    Bepul o&apos;zbekcha ovoz va MP3 yuklab olish
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Yopish"
                className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition cursor-pointer shrink-0 ${
                  isLight
                    ? "hover:bg-slate-900/[0.06] text-slate-500"
                    : "hover:bg-white/[0.08] text-slate-400"
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Segmented Mode Tabs */}
            <div
              className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${
                isLight ? "bg-slate-100" : "bg-white/[0.06]"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setActiveTab("mp3");
                }}
                className={`min-h-[38px] rounded-lg text-[13px] font-medium flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  activeTab === "mp3"
                    ? isLight
                      ? "bg-white text-slate-900 shadow-xs"
                      : "bg-slate-800 text-slate-50"
                    : isLight
                      ? "text-slate-600 hover:text-slate-900"
                      : "text-slate-400 hover:text-slate-100"
                }`}
              >
                <FileAudio className="w-3.5 h-3.5" />
                Matndan MP3
              </button>
              <button
                type="button"
                onClick={() => {
                  stopStudioAudio();
                  setActiveTab("actors");
                }}
                className={`min-h-[38px] rounded-lg text-[13px] font-medium flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  activeTab === "actors"
                    ? isLight
                      ? "bg-white text-slate-900 shadow-xs"
                      : "bg-slate-800 text-slate-50"
                    : isLight
                      ? "text-slate-600 hover:text-slate-900"
                      : "text-slate-400 hover:text-slate-100"
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                Ovoz aktyorlari
              </button>
            </div>
          </div>

          {/* Body */}
          {activeTab === "mp3" ? (
            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto soft-scroll flex-1">
              {/* Starter templates */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {STARTER_SAMPLES.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setScriptText(sample.text);
                        setStudioError(null);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition cursor-pointer whitespace-nowrap ${
                        isLight
                          ? "bg-slate-100 hover:bg-slate-200/80 text-slate-700"
                          : "bg-white/[0.06] hover:bg-white/[0.11] text-slate-200"
                      }`}
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
                {scriptText && (
                  <button
                    type="button"
                    onClick={() => {
                      setScriptText("");
                      setStudioError(null);
                    }}
                    className={`px-2 py-1.5 rounded-lg text-[12px] flex items-center gap-1 transition cursor-pointer ${
                      isLight
                        ? "text-slate-500 hover:text-slate-800"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Tozalash
                  </button>
                )}
              </div>

              {/* Text Input */}
              <div>
                <textarea
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value.slice(0, 2400))}
                  rows={4}
                  placeholder="O'zbekcha, inglizcha yoki ruscha matnni shu yerga yozing..."
                  className={`w-full rounded-2xl border p-3.5 text-[14px] leading-relaxed resize-none outline-none transition ${
                    isLight
                      ? "bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                      : "bg-white/[0.04] border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:border-blue-400"
                  }`}
                />
                <div
                  className={`mt-1.5 flex items-center justify-between text-[12px] ${
                    isLight ? "text-slate-500" : "text-slate-400"
                  }`}
                >
                  <span>Til avtomatik aniqlanadi</span>
                  <span className="tabular-nums">{charCount} / 2400</span>
                </div>
              </div>

              {/* 5 Free Voice Selectors */}
              <div>
                <div
                  className={`text-[12px] font-medium mb-2 ${
                    isLight ? "text-slate-600" : "text-slate-300"
                  }`}
                >
                  Ovozni tanlang
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {VOICE_ACTORS.map((actor) => {
                    const active = studioVoiceId === actor.id;
                    return (
                      <button
                        key={actor.id}
                        type="button"
                        onClick={() => setStudioVoiceId(actor.id)}
                        className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition cursor-pointer ${
                          active
                            ? isLight
                              ? "bg-blue-600/[0.08] border-blue-500/45 text-blue-700"
                              : "bg-blue-400/[0.14] border-blue-400/45 text-blue-200"
                            : isLight
                              ? "bg-slate-50 hover:bg-slate-100 border-slate-900/[0.06] text-slate-700"
                              : "bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.07] text-slate-300"
                        }`}
                      >
                        <div
                          className={`h-8 w-8 rounded-lg bg-gradient-to-br ${actor.accentClass} text-white flex items-center justify-center font-semibold text-[13px]`}
                        >
                          {actor.name[0]}
                        </div>
                        <span className="text-[11px] font-medium truncate max-w-full">
                          {actor.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {studioError && (
                <div
                  className={`px-3.5 py-2.5 rounded-2xl text-[13px] ${
                    isLight
                      ? "bg-rose-50 text-rose-700"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {studioError}
                </div>
              )}

              {/* Generate Button */}
              <button
                type="button"
                onClick={handleGenerateMp3}
                disabled={isGenerating || !scriptText.trim()}
                className="w-full min-h-[46px] rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[14px] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>MP3 tayyorlanmoqda...</span>
                  </>
                ) : (
                  <>
                    <FileAudio className="w-4 h-4" />
                    <span>Ovoz yaratish (MP3)</span>
                  </>
                )}
              </button>

              {/* Result Player + Download */}
              {generatedMp3 && (
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isLight
                      ? "bg-slate-50 border-slate-200"
                      : "bg-white/[0.04] border-white/[0.1]"
                  }`}
                >
                  <audio
                    ref={audioRef}
                    src={generatedMp3.url}
                    onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                    onEnded={() => {
                      setIsPlaying(false);
                      setCurrentTime(0);
                    }}
                    className="hidden"
                  />

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      aria-label={isPlaying ? "To'xtatish" : "Tinglash"}
                      className="h-11 w-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 ml-0.5" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[12px] mb-1">
                        <span className="font-medium truncate">
                          {generatedMp3.voiceName} · {generatedMp3.formatLabel}
                        </span>
                        <span
                          className={`tabular-nums shrink-0 ${
                            isLight ? "text-slate-500" : "text-slate-400"
                          }`}
                        >
                          {formatDuration(currentTime)} / {formatDuration(generatedMp3.durationSec)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0.1, generatedMp3.durationSec)}
                        step={0.1}
                        value={Math.min(currentTime, generatedMp3.durationSec)}
                        onChange={handleSeek}
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span
                      className={`text-[12px] tabular-nums truncate ${
                        isLight ? "text-slate-500" : "text-slate-400"
                      }`}
                    >
                      {generatedMp3.filename} · {formatBytes(generatedMp3.sizeBytes)}
                    </span>

                    <a
                      href={generatedMp3.url}
                      download={generatedMp3.filename}
                      rel="noopener"
                      className="min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[13px] font-medium flex items-center gap-1.5 hover:opacity-90 transition cursor-pointer whitespace-nowrap shrink-0 no-underline"
                    >
                      <Download className="w-4 h-4" />
                      {generatedMp3.formatLabel} yuklab olish
                    </a>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 space-y-2 overflow-y-auto soft-scroll flex-1">
              {actorErrorMsg && (
                <div
                  className={`px-3.5 py-2.5 rounded-2xl text-[13px] ${
                    isLight
                      ? "bg-rose-50 text-rose-700"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {actorErrorMsg}
                </div>
              )}

              {VOICE_ACTORS.map((actor) => {
                const isSelected = selectedVoiceId === actor.id;
                const isLoading = loadingPreviewId === actor.id;
                const isPlayingActor = previewingId === actor.id;

                return (
                  <div
                    key={actor.id}
                    onClick={() => {
                      onSelectVoice(actor.id);
                      setStudioVoiceId(actor.id);
                    }}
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
                          isPlayingActor || isLoading
                            ? "bg-blue-600 text-white"
                            : isLight
                              ? "bg-white hover:bg-slate-200/70 text-slate-700 border border-slate-900/[0.07]"
                              : "bg-white/[0.07] hover:bg-white/[0.12] text-slate-200"
                        }`}
                        title="Ovozni sinab ko'rish"
                      >
                        {isLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isPlayingActor ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden sm:inline">
                          {isLoading ? "Yuklanmoqda" : isPlayingActor ? "To'xtatish" : "Sinash"}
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
          )}

          {/* Footer */}
          <div
            className={`px-5 sm:px-6 py-3.5 border-t flex items-center justify-between gap-3 shrink-0 ${
              isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
            }`}
            style={{ paddingBottom: "calc(0.875rem + env(safe-area-inset-bottom, 0px))" }}
          >
            <span className={`text-[12px] truncate ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              O&apos;zbek, ingliz va rus tillarini qo&apos;llaydi
            </span>
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[38px] px-4 rounded-xl text-[13px] font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition cursor-pointer shrink-0"
            >
              Tayyor
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
