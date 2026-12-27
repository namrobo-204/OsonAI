// OsonAI Neural Voice Actor System (Server-powered TTS + Client Blob Cache)
import { safeGetItem, safeSetItem } from "./safeStorage";
import { apiUrl } from "./api";

export interface DetectedLang {
  code: string; // e.g. "uz-UZ", "en-US", "ru-RU"
  shortCode: "uz" | "en" | "ru" | "other";
  name: string; // "O'zbekcha", "English", "Русский"
  flag: string; // "🇺🇿", "🇺🇸", "🇷🇺"
}

export interface VoiceActor {
  id: string;
  name: string;
  gender: "Ayol" | "Erkak";
  vibe: string;
  description: string;
  sampleText: string;
  accentClass: string;
}

export const VOICE_ACTOR_STORAGE_KEY = "osonai_voice_actor";

export const VOICE_ACTORS: VoiceActor[] = [
  {
    id: "dilnoza",
    name: "Dilnoza",
    gender: "Ayol",
    vibe: "Samimiy & iliq",
    description: "OsonAI ning asosiy ovozi — ravon, do'stona va tushunarli.",
    sampleText: "Salom! Men Dilnoza, OsonAI ning asosiy ovozli aktyoriman. Sizga yordam berishdan xursandman!",
    accentClass: "from-blue-500 to-indigo-600",
  },
  {
    id: "sarvar",
    name: "Sarvar",
    gender: "Erkak",
    vibe: "Jonli & zamonaviy",
    description: "Tezkor, qiziqarli va energiyaga boy suhbatdosh ovozi.",
    sampleText: "Assalomu alaykum! Men Sarvar. Keling, g'oyalaringizni birgalikda hayotga tatbiq etamiz!",
    accentClass: "from-sky-500 to-blue-600",
  },
  {
    id: "aziza",
    name: "Aziza",
    gender: "Ayol",
    vibe: "Sokin & yumshoq",
    description: "Uzun matnlar va o'qish uchun qulay, mayin ovoz.",
    sampleText: "Salom, men Aziza. Siz uchun har qanday matnni sokin va mayin ohangda o'qib beraman.",
    accentClass: "from-indigo-400 to-violet-500",
  },
  {
    id: "temur",
    name: "Temur",
    gender: "Erkak",
    vibe: "Chuqur & ishonchli",
    description: "Taqdimot, tahlil va rasmiy matnlar uchun diktor ovozi.",
    sampleText: "Salom! Men Temur. Ilmiy tahlil va taqdimot matnlarini aniq va ishonchli yetkazib beraman.",
    accentClass: "from-slate-600 to-slate-800",
  },
  {
    id: "jamshid",
    name: "Jamshid",
    gender: "Erkak",
    vibe: "Dadil & ifodali",
    description: "Hikoya, reklama va kreativ chiqishlar uchun kuchli ovoz.",
    sampleText: "Salom! Men Jamshid. Bugun siz bilan yangi va hayratlanarli loyihalar yaratamiz!",
    accentClass: "from-cyan-600 to-blue-700",
  },
];

export function getSavedVoiceActorId(): string {
  const saved = safeGetItem(VOICE_ACTOR_STORAGE_KEY);
  return VOICE_ACTORS.some((v) => v.id === saved) ? (saved as string) : "dilnoza";
}

export function saveVoiceActorId(id: string): void {
  if (VOICE_ACTORS.some((v) => v.id === id)) {
    safeSetItem(VOICE_ACTOR_STORAGE_KEY, id);
  }
}

export function detectTextLanguage(text: string): DetectedLang {
  const sample = text.slice(0, 1000).toLowerCase();

  // Check Cyrillic (Russian)
  const cyrillicMatches = sample.match(/[\u0400-\u04FF]/g) || [];
  if (cyrillicMatches.length > 15 || cyrillicMatches.length / (sample.length || 1) > 0.3) {
    return {
      code: "ru-RU",
      shortCode: "ru",
      name: "Русский",
      flag: "🇷🇺",
    };
  }

  // English markers
  const englishWords = [
    "the", "is", "are", "and", "to", "for", "with", "this", "that",
    "from", "you", "have", "not", "but", "what", "can", "will", "your",
    "here", "import", "function", "const", "return", "class", "async", "await", "please", "error",
  ];

  // Uzbek markers
  const uzbekWords = [
    "va", "uchun", "bilan", "ham", "bu", "kerak", "bo'lgan", "qilish",
    "qanday", "nima", "dastur", "masalan", "foydalanuvchi", "orqali",
    "xatolik", "tizim", "yaratilgan", "mumkin", "emas", "bo'ladi", "ushbu",
  ];

  const words = sample.replace(/[^a-z0-9'\s]/g, " ").split(/\s+/).filter(Boolean);
  let engWordCount = 0;
  let uzbWordCount = 0;

  for (const w of words) {
    if (englishWords.includes(w)) engWordCount++;
    if (uzbekWords.includes(w)) uzbWordCount++;
  }

  const apostropheCount = (sample.match(/[og][`'’‘]/g) || []).length;
  uzbWordCount += apostropheCount * 2;

  if (engWordCount > uzbWordCount + 2 && engWordCount >= 3) {
    return {
      code: "en-US",
      shortCode: "en",
      name: "English",
      flag: "🇺🇸",
    };
  }

  return {
    code: "uz-UZ",
    shortCode: "uz",
    name: "O'zbekcha",
    flag: "🇺🇿",
  };
}

// Active audio controller & client-side Blob URL cache
let currentAudio: HTMLAudioElement | null = null;
let activeAbortController: AbortController | null = null;
const clientAudioCache = new Map<string, string>();

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

export function stopSpeech(): void {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore audio stop error
    }
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export async function playSpeech(
  text: string,
  voiceId: string,
  callbacks: {
    onLoading?: (lang: DetectedLang) => void;
    onStart: (lang: DetectedLang) => void;
    onEnd: () => void;
    onError: (message: string) => void;
  }
): Promise<void> {
  stopSpeech();

  const cleanText = text
    .replace(/```[\s\S]*?```/g, " kod bloki. ")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*#`~_]/g, "")
    .replace(/\n+/g, ". ")
    .trim();

  if (!cleanText) {
    callbacks.onEnd();
    return;
  }

  const detected = detectTextLanguage(cleanText);
  const cacheKey = `${voiceId}:${detected.code}:${cleanText.slice(0, 2400)}`;
  let audioUrl = clientAudioCache.get(cacheKey);

  if (!audioUrl) {
    callbacks.onLoading?.(detected);
    const controller = new AbortController();
    activeAbortController = controller;

    try {
      const response = await fetch(apiUrl("/api/tts"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanText,
          voiceId,
          language: detected.code,
        }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.audioBase64) {
        if (controller.signal.aborted) return;
        callbacks.onError(payload?.error || "Ovoz yaratishda xatolik yuz berdi.");
        return;
      }

      if (controller.signal.aborted) return;
      audioUrl = base64ToBlobUrl(payload.audioBase64, payload.mimeType || "audio/wav");

      // Bound client cache to 25 clips
      if (clientAudioCache.size >= 25) {
        const oldest = clientAudioCache.keys().next().value;
        if (oldest) {
          const oldUrl = clientAudioCache.get(oldest);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          clientAudioCache.delete(oldest);
        }
      }
      clientAudioCache.set(cacheKey, audioUrl);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      callbacks.onError("Server bilan bog'lanishda xatolik yuz berdi.");
      return;
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
    }
  }

  const audio = new Audio(audioUrl);
  currentAudio = audio;

  audio.onplay = () => {
    if (currentAudio === audio) {
      callbacks.onStart(detected);
    }
  };

  audio.onended = () => {
    if (currentAudio === audio) {
      currentAudio = null;
      callbacks.onEnd();
    }
  };

  audio.onerror = () => {
    if (currentAudio === audio) {
      currentAudio = null;
      callbacks.onError("Audio faylni ijro etib bo'lmadi.");
    }
  };

  try {
    await audio.play();
  } catch {
    if (currentAudio === audio) {
      currentAudio = null;
      callbacks.onError("Brauzer audio ijrosini chekladi. Yana bir bor bosing.");
    }
  }
}
