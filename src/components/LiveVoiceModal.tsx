import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Mic, MicOff, PhoneOff, RotateCcw, X, Volume2 } from "lucide-react";
import { VOICE_ACTORS } from "../utils/speech";
import { OsonModel, getModelById } from "../utils/models";
import { wsUrl } from "../utils/api";

interface TranscriptEntry {
  id: string;
  role: "user" | "model";
  text: string;
}

interface LiveVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  selectedModelId: OsonModel["id"];
  theme: "light" | "dark";
}

type ConnectionState = "connecting" | "listening" | "speaking" | "error" | "closed";

// Downsample Float32 PCM buffer from arbitrary AudioContext rate down to 16kHz PCM16 base64
function encodePcm16Base64(input: Float32Array, sourceRate: number, targetRate = 16000): string {
  let samples: Float32Array;
  if (sourceRate === targetRate) {
    samples = input;
  } else {
    const ratio = sourceRate / targetRate;
    const outLength = Math.floor(input.length / ratio);
    samples = new Float32Array(outLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < outLength) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
        accum += input[i];
        count++;
      }
      samples[offsetResult] = count > 0 ? accum / count : 0;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
  }

  const pcm16 = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const bytes = new Uint8Array(pcm16.buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// Decode 24kHz little-endian PCM16 base64 into Float32Array
function decodePcm16Base64(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, 0, Math.floor(byteLen / 2));
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

function computeRms(data: Float32Array): number {
  if (data.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    sum += data[i] * data[i];
  }
  return Math.sqrt(sum / data.length);
}

export const LiveVoiceModal: React.FC<LiveVoiceModalProps> = ({
  isOpen,
  onClose,
  selectedVoiceId,
  onSelectVoice,
  selectedModelId,
  theme,
}) => {
  const isLight = theme === "light";
  const activeActor = VOICE_ACTORS.find((v) => v.id === selectedVoiceId) || VOICE_ACTORS[0];
  const activeModel = getModelById(selectedModelId);

  const [connState, setConnState] = useState<ConnectionState>("connecting");
  const [isMuted, setIsMuted] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [sessionNonce, setSessionNonce] = useState(0);

  // Refs for real-time audio callbacks (avoids stale React closures)
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const isMutedRef = useRef(false);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const orbRef = useRef<HTMLDivElement>(null);
  const orbGlowRef = useRef<HTMLDivElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const speakingTimerRef = useRef<number | null>(null);
  const cleanupRanRef = useRef(false);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  const pulseOrb = useCallback((level: number) => {
    const clamped = Math.max(0, Math.min(1, level * 5.2));
    const scale = 1 + clamped * 0.24;
    if (orbRef.current) {
      orbRef.current.style.transform = `scale(${scale.toFixed(3)})`;
    }
    if (orbGlowRef.current) {
      orbGlowRef.current.style.transform = `scale(${(1.08 + clamped * 0.38).toFixed(3)})`;
      orbGlowRef.current.style.opacity = `${(0.32 + clamped * 0.45).toFixed(3)}`;
    }
  }, []);

  const stopAllPlayback = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // ignore stopped source
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const teardownSession = useCallback(() => {
    if (cleanupRanRef.current) return;
    cleanupRanRef.current = true;

    if (speakingTimerRef.current) {
      window.clearTimeout(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }

    stopAllPlayback();

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // ignore disconnect error
      }
      processorRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.onmessage = null;
        wsRef.current.close();
      } catch {
        // ignore close error
      }
      wsRef.current = null;
    }

    pulseOrb(0);
  }, [pulseOrb, stopAllPlayback]);

  const appendTranscript = useCallback((role: "user" | "model", chunk: string) => {
    const cleaned = chunk.replace(/\s+/g, " ");
    if (!cleaned.trim()) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const merged = (last.text + cleaned).replace(/\s+/g, " ").trimStart();
        return [...prev.slice(0, -1), { ...last, text: merged }];
      }
      return [
        ...prev.slice(-11),
        {
          id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: cleaned.trimStart(),
        },
      ];
    });
  }, []);

  const scheduleAudioChunk = useCallback(
    (base64Audio: string) => {
      const ctx = outputCtxRef.current;
      if (!ctx) return;

      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }

      const pcmFloat = decodePcm16Base64(base64Audio);
      if (pcmFloat.length === 0) return;

      pulseOrb(computeRms(pcmFloat));
      setConnState("speaking");

      const audioBuffer = ctx.createBuffer(1, pcmFloat.length, 24000);
      audioBuffer.getChannelData(0).set(pcmFloat);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const now = ctx.currentTime;
      if (nextStartTimeRef.current < now + 0.02) {
        nextStartTimeRef.current = now + 0.04;
      }
      const startAt = nextStartTimeRef.current;
      nextStartTimeRef.current = startAt + audioBuffer.duration;

      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0) {
          if (speakingTimerRef.current) window.clearTimeout(speakingTimerRef.current);
          speakingTimerRef.current = window.setTimeout(() => {
            if (activeSourcesRef.current.size === 0) {
              setConnState((prev) => (prev === "speaking" ? "listening" : prev));
              pulseOrb(0);
            }
          }, 260);
        }
      };

      source.start(startAt);
    },
    [pulseOrb]
  );

  useEffect(() => {
    if (!isOpen) {
      teardownSession();
      setTranscripts([]);
      setErrorText(null);
      setIsMuted(false);
      return;
    }

    cleanupRanRef.current = false;
    setConnState("connecting");
    setErrorText(null);

    let cancelled = false;

    const startLive = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Brauzeringiz mikrofon kirishini qo'llab-quvvatlamaydi.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const inputCtx: AudioContext = new AudioCtx({ sampleRate: 16000 });
        const outputCtx: AudioContext = new AudioCtx({ sampleRate: 24000 });
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;

        if (outputCtx.state === "suspended") {
          await outputCtx.resume().catch(() => {});
        }

        const socketUrl = wsUrl(
          `/live?voice=${encodeURIComponent(selectedVoiceId)}&model=${encodeURIComponent(
            selectedModelId
          )}`
        );

        const ws = new WebSocket(socketUrl);
        wsRef.current = ws;

        ws.onmessage = (event) => {
          if (cancelled) return;
          try {
            const msg = JSON.parse(event.data);
            if (msg.ready) {
              setConnState("listening");
            }
            if (msg.audio) {
              scheduleAudioChunk(msg.audio);
            }
            if (msg.inputTranscript) {
              appendTranscript("user", msg.inputTranscript);
            }
            if (msg.outputTranscript) {
              appendTranscript("model", msg.outputTranscript);
            }
            if (msg.interrupted) {
              stopAllPlayback();
              setConnState("listening");
              pulseOrb(0);
            }
            if (msg.error) {
              setErrorText(msg.error);
              setConnState("error");
            }
            if (msg.closed) {
              setConnState((prev) => (prev === "error" ? prev : "closed"));
            }
          } catch {
            // ignore non-JSON frame
          }
        };

        ws.onerror = () => {
          if (cancelled) return;
          setErrorText("Jonli serverga ulanib bo'lmadi. Iltimos, qayta urinib ko'ring.");
          setConnState("error");
        };

        ws.onclose = () => {
          if (cancelled) return;
          setConnState((prev) =>
            prev === "error" || prev === "connecting" ? "error" : "closed"
          );
        };

        // Start capturing microphone PCM16 chunks and streaming to /live
        const sourceNode = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (cancelled || isMutedRef.current) return;
          const inputData = event.inputBuffer.getChannelData(0);
          if (activeSourcesRef.current.size === 0) {
            pulseOrb(computeRms(inputData));
          }
          if (ws.readyState === WebSocket.OPEN) {
            const base64 = encodePcm16Base64(inputData, inputCtx.sampleRate, 16000);
            ws.send(JSON.stringify({ audio: base64 }));
          }
        };

        // Route through silent gain so mic doesn't echo back into user speakers
        const silentGain = inputCtx.createGain();
        silentGain.gain.value = 0;
        sourceNode.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(inputCtx.destination);
      } catch (err: any) {
        if (cancelled) return;
        const msg =
          err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError"
            ? "Mikrofonga ruxsat berilmadi. Brauzer sozlamalaridan mikrofonni yoqing."
            : err?.message || "Jonli suhbatni boshlashda xatolik yuz berdi.";
        setErrorText(msg);
        setConnState("error");
      }
    };

    startLive();

    return () => {
      cancelled = true;
      teardownSession();
    };
  }, [
    isOpen,
    selectedVoiceId,
    selectedModelId,
    sessionNonce,
    appendTranscript,
    pulseOrb,
    scheduleAudioChunk,
    stopAllPlayback,
    teardownSession,
  ]);

  if (!isOpen) return null;

  const statusText =
    connState === "connecting"
      ? "Jonli aloqa o'rnatilmoqda..."
      : connState === "speaking"
        ? `${activeActor.name} javob bermoqda`
        : connState === "error"
          ? errorText || "Ulanishda xatolik yuz berdi"
          : connState === "closed"
            ? "Suhbat yakunlandi"
            : isMuted
              ? "Mikrofon o'chirilgan"
              : "Tinglayapman, gapiravering";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className={`fixed inset-0 z-50 flex flex-col backdrop-blur-xl ${
          isLight ? "bg-[#f7f8fa]/95 text-slate-900" : "bg-[#11141a]/95 text-slate-100"
        }`}
      >
        {/* Top bar */}
        <div className="px-5 sm:px-8 h-16 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                connState === "speaking"
                  ? "bg-blue-500 animate-pulse"
                  : connState === "listening" && !isMuted
                    ? "bg-emerald-500 animate-pulse"
                    : connState === "error"
                      ? "bg-rose-500"
                      : "bg-slate-400"
              }`}
            />
            <span className="text-[14px] font-semibold tracking-tight truncate">
              OsonAI Jonli Suhbat
            </span>
            <span
              className={`text-[12px] hidden sm:inline ${
                isLight ? "text-slate-400" : "text-slate-500"
              }`}
            >
              · {activeModel.name}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-xl transition cursor-pointer ${
              isLight
                ? "hover:bg-slate-900/[0.06] text-slate-500"
                : "hover:bg-white/[0.08] text-slate-400"
            }`}
            title="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Center Orb + Live Status */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 min-h-0">
          <div className="relative flex items-center justify-center h-52 w-52 sm:h-60 sm:w-60 mb-7">
            <div
              ref={orbGlowRef}
              className={`absolute inset-4 rounded-full blur-3xl transition-opacity duration-150 will-change-transform ${
                connState === "error"
                  ? "bg-rose-500/35"
                  : connState === "speaking"
                    ? "bg-gradient-to-br from-blue-500/45 via-indigo-500/40 to-sky-400/35"
                    : "bg-gradient-to-br from-sky-400/35 via-blue-500/30 to-indigo-500/30"
              }`}
              style={{ opacity: 0.35 }}
            />
            <div
              ref={orbRef}
              className={`relative h-36 w-36 sm:h-40 sm:w-40 rounded-full shadow-[0_24px_60px_-16px_rgba(37,99,235,0.45)] transition-transform duration-100 will-change-transform flex items-center justify-center ${
                connState === "error"
                  ? "bg-gradient-to-br from-rose-400 to-rose-600"
                  : connState === "connecting"
                    ? "bg-gradient-to-br from-slate-300 via-blue-300 to-indigo-400 animate-pulse"
                    : isMuted
                      ? "bg-gradient-to-br from-slate-400 to-slate-600"
                      : `bg-gradient-to-br ${activeActor.accentClass}`
              }`}
            >
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-white/25 backdrop-blur-md flex items-center justify-center text-white">
                {connState === "speaking" ? (
                  <Volume2 className="h-8 w-8" />
                ) : isMuted ? (
                  <MicOff className="h-8 w-8" />
                ) : (
                  <Mic className="h-8 w-8" />
                )}
              </div>
            </div>
          </div>

          <p
            className={`text-[18px] sm:text-[20px] font-semibold tracking-tight text-center ${
              connState === "error"
                ? "text-rose-500"
                : isLight
                  ? "text-slate-900"
                  : "text-slate-50"
            }`}
          >
            {statusText}
          </p>

          <p
            className={`text-[13px] mt-1.5 text-center max-w-sm ${
              isLight ? "text-slate-500" : "text-slate-400"
            }`}
          >
            {connState === "error"
              ? "Qayta ulanish tugmasini bosing yoki mikrofon ruxsatini tekshiring."
              : `${activeActor.name} · ${activeActor.vibe}`}
          </p>

          {/* Compact Live Transcript Feed */}
          {transcripts.length > 0 && (
            <div className="w-full max-w-xl mt-6 max-h-40 overflow-y-auto soft-scroll px-2 space-y-2">
              {transcripts.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex ${entry.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed ${
                      entry.role === "user"
                        ? "soft-user-bubble"
                        : isLight
                          ? "bg-white/80 text-slate-700 border border-slate-900/[0.06]"
                          : "bg-white/[0.06] text-slate-200 border border-white/[0.06]"
                    }`}
                  >
                    {entry.text}
                  </div>
                </div>
              ))}
              <div ref={transcriptEndRef} />
            </div>
          )}
        </div>

        {/* Bottom Voice Selector & Call Controls */}
        <div className="px-6 pb-8 pt-4 flex flex-col items-center gap-5 shrink-0">
          {/* Quick voice switcher */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-lg">
            {VOICE_ACTORS.map((actor) => {
              const active = actor.id === selectedVoiceId;
              return (
                <button
                  key={actor.id}
                  type="button"
                  onClick={() => {
                    if (actor.id !== selectedVoiceId) {
                      onSelectVoice(actor.id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-medium transition cursor-pointer ${
                    active
                      ? isLight
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-900"
                      : isLight
                        ? "text-slate-600 hover:bg-slate-900/[0.06]"
                        : "text-slate-400 hover:bg-white/[0.08]"
                  }`}
                >
                  {actor.name}
                </button>
              );
            })}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              disabled={connState === "error" || connState === "closed"}
              className={`h-14 w-14 rounded-full flex items-center justify-center transition cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-[var(--shadow-soft)] ${
                isMuted
                  ? isLight
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-900"
                  : isLight
                    ? "bg-white text-slate-800 border border-slate-900/[0.08] hover:bg-slate-50"
                    : "bg-white/[0.09] text-slate-100 border border-white/[0.08] hover:bg-white/[0.14]"
              }`}
              title={isMuted ? "Mikrofonni yoqish" : "Mikrofonni o'chirish"}
            >
              {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
            </button>

            {(connState === "error" || connState === "closed") && (
              <button
                type="button"
                onClick={() => setSessionNonce((n) => n + 1)}
                className={`h-14 w-14 rounded-full flex items-center justify-center transition cursor-pointer active:scale-95 shadow-[var(--shadow-soft)] ${
                  isLight
                    ? "bg-blue-600 hover:bg-blue-500 text-white"
                    : "bg-blue-500 hover:bg-blue-400 text-white"
                }`}
                title="Qayta ulanish"
              >
                <RotateCcw className="h-6 w-6" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="h-14 w-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition cursor-pointer active:scale-95 shadow-[0_10px_28px_-8px_rgba(225,29,72,0.55)]"
              title="Suhbatni tugatish"
            >
              <PhoneOff className="h-6 w-6" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
