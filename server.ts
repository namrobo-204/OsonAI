import express from "express";
import crypto from "crypto";
import fs from "fs";
import http from "http";
import path from "path";
import { createServer as createViteServer } from "vite";
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
} from "@google/genai";
import { WebSocketServer, WebSocket } from "ws";
import dotenv from "dotenv";
import { telegramBotManager, type VerifiedTelegramProfile } from "./telegramService";

dotenv.config();

const app = express();
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

const ALLOWED_ORIGINS = new Set<string>([
  "https://oson-ai.netlify.app",
  "https://oson-ai.uz",
  "https://www.oson-ai.uz",
  "https://osonai.ai.studio",
  ...(process.env.APP_URL ? [process.env.APP_URL.replace(/\/+$/, "")] : []),
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",")
        .map((o) => o.trim().replace(/\/+$/, ""))
        .filter(Boolean)
    : []),
]);

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  const normalized = origin.replace(/\/+$/, "");
  if (ALLOWED_ORIGINS.has(normalized)) return true;
  if (process.env.NODE_ENV !== "production") {
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized);
  }
  return false;
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Requested-With");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

// Health check routes for Cloud Run deployment and readiness probes
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", uptime: process.uptime() });
});

app.get("/healthz", (req, res) => {
  res.status(200).send("OK");
});

// Google Search Console site verification route
app.get("/google325693a9242f5290.html", (req, res) => {
  res.type("text/html").send("google-site-verification: google325693a9242f5290.html");
});

// Android Digital Asset Links for full-screen TWA (removes top browser bar in APK)
app.get("/.well-known/assetlinks.json", (_req, res) => {
  const candidates = [
    path.join(process.cwd(), "dist", ".well-known", "assetlinks.json"),
    path.join(process.cwd(), "public", ".well-known", "assetlinks.json"),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (!filePath) {
    res.status(404).type("application/json").json({
      error: "assetlinks.json hali yuklanmagan",
    });
    return;
  }
  res.setHeader("Cache-Control", "public, max-age=300");
  res.type("application/json").sendFile(filePath);
});

const PORT = Number(process.env.PORT) || 3000;

// Lazy initialization of Gemini Client to prevent cold startup / deployment crashes
let aiClient: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY || "";
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Dedicated v1beta audio client for neural TTS (gemini-3.8-flash-lite-tts)
let audioAiClient: GoogleGenAI | null = null;
function getAudioAI(): GoogleGenAI {
  if (!audioAiClient) {
    audioAiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return audioAiClient;
}

// Dedicated v1beta Live API client for real-time voice conversation (gemini-4-live)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Live Asia/Tashkent date & time context so the assistant never falls back to a stale training date
const UZ_MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];
const UZ_WEEKDAYS: Record<string, string> = {
  Monday: "dushanba",
  Tuesday: "seshanba",
  Wednesday: "chorshanba",
  Thursday: "payshanba",
  Friday: "juma",
  Saturday: "shanba",
  Sunday: "yakshanba",
};

function getCurrentDateTimeContextUz(): string {
  const now = new Date();
  const tz = "Asia/Tashkent";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  const year = get("year");
  const monthIdx = Math.max(0, Math.min(11, parseInt(get("month"), 10) - 1));
  const day = get("day");
  const weekdayEn = get("weekday");
  const weekdayUz = UZ_WEEKDAYS[weekdayEn] || weekdayEn;
  const rawHour = get("hour");
  const hour = rawHour === "24" ? "00" : rawHour;
  const minute = get("minute");
  const isoDate = `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return `[JORIY REAL VAQT VA SANA]: Bugun ${year}-yil ${day}-${UZ_MONTHS[monthIdx]}, ${weekdayUz}. Toshkent vaqti bilan soat ${hour}:${minute} (${isoDate}, Asia/Tashkent). Agar foydalanuvchi bugungi sana, kun, oy, yil yoki soat haqida so'rasa, faqat shu aniq ma'lumotga tayanib javob bering.`;
}

// Free-tier-compatible OsonAI model presets mapped server-side
interface OsonModelConfig {
  id: string;
  label: string;
  backendModel: string;
  thinkingLevel: "minimal" | "medium" | "high";
  liveThinkingLevel?: ThinkingLevel;
  fallbackChain: string[];
}

const OSON_MODEL_MAP: Record<string, OsonModelConfig> = {
  "oson-fast": {
    id: "oson-fast",
    label: "Oson Fast",
    backendModel: "gemini-3.5-flash-lite",
    thinkingLevel: "minimal",
    fallbackChain: ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"],
  },
  "oson-pro": {
    id: "oson-pro",
    label: "Oson v2.55",
    backendModel: "gemini-helium",
    thinkingLevel: "medium",
    fallbackChain: ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"],
  },
  "oson-deep": {
    id: "oson-deep",
    label: "Oson Deep",
    backendModel: "gemini-helium",
    thinkingLevel: "high",
    liveThinkingLevel: ThinkingLevel.MEDIUM,
    fallbackChain: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-flash-latest"],
  },
};

function resolveOsonModel(rawId: unknown): OsonModelConfig {
  if (typeof rawId === "string" && Object.prototype.hasOwnProperty.call(OSON_MODEL_MAP, rawId)) {
    return OSON_MODEL_MAP[rawId];
  }
  return OSON_MODEL_MAP["oson-pro"];
}

interface VoiceActorConfig {
  geminiVoice: "Kore" | "Puck" | "Zephyr" | "Charon" | "Fenrir";
  style: string;
  label: string;
}

const VOICE_ACTOR_MAP: Record<string, VoiceActorConfig> = {
  dilnoza: {
    geminiVoice: "Kore",
    style: "Warm, clear, friendly, natural assistant narrator with crisp pronunciation and smooth pacing",
    label: "Dilnoza",
  },
  sarvar: {
    geminiVoice: "Puck",
    style: "Bright, lively, modern conversational male voice with engaging energy and natural rhythm",
    label: "Sarvar",
  },
  aziza: {
    geminiVoice: "Zephyr",
    style: "Soft, calm, gentle, soothing female voice with relaxed and articulate delivery",
    label: "Aziza",
  },
  temur: {
    geminiVoice: "Charon",
    style: "Deep, confident, trustworthy documentary-style male narrator with poised cadence",
    label: "Temur",
  },
  jamshid: {
    geminiVoice: "Fenrir",
    style: "Bold, expressive, charismatic male storyteller with clear emphasis and dynamic tone",
    label: "Jamshid",
  },
};

const TTS_CACHE_MAX = 60;
const ttsAudioCache = new Map<string, { data: string; mimeType: string }>();
const TTS_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"] as const;
const ttsModelCooldownUntil = new Map<string, number>();

function markTtsModelCooldown(model: string, errMsg: string): void {
  const isDaily = /per day|daily/i.test(errMsg);
  const cooldownMs = isDaily ? 15 * 60 * 1000 : 60 * 1000;
  ttsModelCooldownUntil.set(model, Date.now() + cooldownMs);
}

function cleanTextForTTS(raw: string): string {
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, " kod bloki. ")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*#`~_>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= 2400) return cleaned;
  const slice = cleaned.slice(0, 2400);
  const lastPeriod = Math.max(slice.lastIndexOf("."), slice.lastIndexOf("!"), slice.lastIndexOf("?"));
  return lastPeriod > 400 ? slice.slice(0, lastPeriod + 1) : slice;
}

// Strictly sanitize AI-generated SVG markup before embedding or downloading
function sanitizeSvg(raw: string): string | null {
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<(iframe|object|embed|link|meta)[\s\S]*?(?:<\/\1>|\/?>)/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript:|https?:|\/\/)[^"]*"|'\s*(?:javascript:|https?:|\/\/)[^']*')/gi, "")
    .replace(/url\(\s*['"]?\s*https?:[^)]*\)/gi, "none")
    .trim();

  if (!/\bxmlns\s*=/i.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bviewBox\s*=/i.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg viewBox="0 0 800 600"');
  }
  return svg;
}

// Native free-tier AI Vector (SVG) illustration & typography generator
// Zero external image services, zero watermarks, infinitely scalable crisp vectors.
async function generateImage(promptText: string): Promise<string> {
  const cleanPrompt = String(promptText || "").trim();
  console.log("Native vector SVG generation requested for:", cleanPrompt);

  const svgSystemInstruction = `Siz — dunyo darajasidagi grafik dizayner, logotip ustasi va SVG vektor illyustratorisiz.
Vazifa: foydalanuvchi so'roviga binoan mukammal, zamonaviy, chiroyli va toza **vektor SVG** tasvir yarating.

QAT'IY QOIDALAR:
1. Faqatgina bitta to'liq \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">...</svg>\` kodini qaytaring (logotip/belgi/yozuv bo'lsa \`800x600\` yoki \`800x800\`). Hech qanday tushuntirish, markdown yoki \`\`\`svg belgilarini QO'SHMANG.
2. Agar so'rovda aniq **so'z, ism yoki yozuv** bo'lsa (masalan: "ANVAR", "OsonAI", "NAMANGAN"), uni **100% bexato, katta, yaqqol o'qiladigan va markazda chiroyli tipografiya** bilan yozing!
3. Sifatli dizayn unsurlaridan foydalaning:
   - Chuqur, uyg'un fondagi \`<linearGradient>\` / \`<radialGradient>\` lar (\`<defs>\` ichida).
   - Yumshoq soyalar (\`<filter><feDropShadow .../></filter>\`) va nozik yorug'lik effektlari.
   - Zamonaviy geometrik qatlamlar, toza shakllar, muvozanatli kompozitsiya va professional rang palitrasi.
   - Matn uchun ishonchli tizim shriftlari: \`font-family="'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif"\` (yoki klassik yozuv uchun Georgia).
4. Hech qachon \`<script>\`, \`<foreignObject>\`, \`<image>\`, tashqi URL, watermark yoki \`on*\` atributlar ishlatmang.
5. Barcha elementlar \`viewBox\` ichida bo'lsin, kesilib qolmasin va bir-birining ustiga xunuk tushib ketmasin.`;

  const userTask = `Quyidagi tavsif asosida mukammal, professional va toza SVG vektor dizayn yarat:\n\n${cleanPrompt}`;

  let rawOutput = "";

  // Primary free-tier model: gemini-helium via Interactions API
  try {
    const interaction = await getAI().interactions.create({
      model: "gemini-helium",
      input: userTask,
      system_instruction: svgSystemInstruction,
      generation_config: { thinking_level: "medium" },
      store: false,
    });
    if (interaction?.output_text) {
      rawOutput = interaction.output_text;
    }
  } catch (err: any) {
    console.warn("Primary SVG generation (gemini-helium) failed, trying fallback:", err?.message || err);
  }

  // Fallback chain on free-tier models
  if (!sanitizeSvg(rawOutput)) {
    for (const model of ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"]) {
      try {
        const res = await getAI().models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: userTask }] }],
          config: { systemInstruction: svgSystemInstruction },
        });
        if (res?.text && sanitizeSvg(res.text)) {
          rawOutput = res.text;
          break;
        }
      } catch (err: any) {
        console.warn(`SVG fallback (${model}) failed:`, err?.message || err);
      }
    }
  }

  const safeSvg = sanitizeSvg(rawOutput);
  if (!safeSvg) {
    return "Kechirasiz, vektor tasvirni yaratib bo'lmadi. So'rovni biroz aniqroq yozib qayta urinib ko'ring.";
  }

  const base64Svg = Buffer.from(safeSvg, "utf-8").toString("base64");
  return `![Yaratilgan vektor](data:image/svg+xml;base64,${base64Svg})\n\nVektor tasvir yaratildi — uni **SVG** yoki yuqori sifatli **PNG** qilib yuklab olishingiz mumkin.`;
}

// AI Chat endpoint
const MODELS_FALLBACK_LIST = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-flash-latest"
];

// Smart Prompt Enhancer endpoint (Claude/ChatGPT alternative groundbreaking feature)
app.post("/api/enhance-prompt", async (req, res) => {
  try {
    const { rawPrompt } = req.body;
    if (!rawPrompt || !rawPrompt.trim()) {
      return res.status(400).json({ error: "Prompt kiritilmadi" });
    }

    const enhanceInstruction = `Siz - dunyodagi eng ilg'or Prompt Engineeringsiz. Foydalanuvchi quyidagi qisqa yoki oddiy so'rovni kiritdi. Siz ushbu so'rovni sun'iy intellekt eng mukammal, to'liq, professional va aniq javob berishi uchun professional O'zbek tilidagi promptga aylantiring. Ortiqcha kirish so'zlarsiz, to'g'ridan-to'g'ri takomillashtirilgan prompt matnini qaytaring.`;

    const response = await getAI().models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: `Foydalanuvchi so'rovi: "${rawPrompt.trim()}"` }] }],
      config: {
        systemInstruction: enhanceInstruction
      }
    });

    const enhanced = response.text ? response.text.trim().replace(/^["']|["']$/g, "") : rawPrompt;
    res.json({ enhancedPrompt: enhanced });
  } catch (error: any) {
    console.error("Prompt enhance error:", error);
    res.status(500).json({ error: "Promptni boyitishda xatolik yuz berdi" });
  }
});

// Speech-to-Text (STT) audio transcription endpoint powered by Gemini
app.post("/api/transcribe-audio", async (req, res) => {
  try {
    const { audioData, mimeType, language } = req.body;
    if (!audioData) {
      return res.status(400).json({ error: "Audio ma'lumot kiritilmadi" });
    }

    let base64 = audioData;
    if (base64.includes(",")) {
      base64 = base64.split(",")[1];
    }

    const langName = language === "ru-RU" ? "rus" : language === "en-US" ? "ingliz" : "o'zbek";
    const systemPrompt = `Siz professional Speech-to-Text (nutqni matnga aylantiruvchi) yordamchisiz.
Ushbu audio yozuvdagi inson nutqini aniq va so'zma-so'z to'liq matn shaklida yozib bering.
Asosiy til: ${langName} tili (agar boshqa tilda gapirilgan bo'lsa, gapirilgan tilni avtomatik aniqlang).
Muhim qoidalar:
- Faqatgina audio yozuvda aytilgan nutq matnini qaytaring.
- Hech qanday izoh, tushuntirish, prefiks ("Audio matni:") yoki qo'shimcha so'z qo'shmang.
- Tinish belgilarini (nuqta, vergul, so'roq) nutq ohangiga mos ravishda to'g'ri qo'ying.`;

    const audioPart = {
      inlineData: {
        mimeType: mimeType || "audio/webm",
        data: base64,
      },
    };

    let transcribedText = "";
    try {
      const response = await getAI().models.generateContent({
        model: "gemini-2.5-flash",
        contents: {
          parts: [
            audioPart,
            { text: "Ushbu audio yozuvdagi nutqni matnga aylantiring (Transcribe verbatim speech)." }
          ]
        },
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.1,
        }
      });
      transcribedText = response.text ? response.text.trim() : "";
    } catch (primaryErr) {
      console.warn("Primary transcribe model failed, attempting fallback:", primaryErr);
      const fallbackResponse = await getAI().models.generateContent({
        model: "gemini-flash-latest",
        contents: {
          parts: [
            audioPart,
            { text: "Transcribe verbatim speech from this audio." }
          ]
        },
        config: {
          systemInstruction: systemPrompt,
        }
      });
      transcribedText = fallbackResponse.text ? fallbackResponse.text.trim() : "";
    }

    res.json({ text: transcribedText });
  } catch (error: any) {
    console.error("Transcribe audio error:", error);
    res.status(500).json({ error: "Ovozni tahlil qilishda xatolik: " + (error.message || error) });
  }
});

function sanitizeGroundingUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

app.post("/api/chat", async (req, res) => {
  try {
    const {
      message,
      history,
      attachments,
      customSystemPrompt,
      gemName,
      projectContext,
      modelId,
      webSearch,
      memoryFacts,
      customInstructions,
    } = req.body || {};
    const selectedModel = resolveOsonModel(modelId);
    const useWebSearch = Boolean(webSearch);
    if (!message && (!attachments || attachments.length === 0)) {
      return res.status(400).json({ error: "Xabar yoki fayl kiritilmadi" });
    }

    const userQuery = (message || "").trim();

    // Check if user directly asks for an image generation
    const imageKeywords = [
      "rasm chiz", "rasm yarat", "surat chiz", "chizib ber", "rasmini chiz",
      "generate image", "draw image", "create image", "picture of"
    ];
    const isDirectImageRequest = imageKeywords.some((kw) => userQuery.toLowerCase().includes(kw));

    if (isDirectImageRequest && (!attachments || attachments.length === 0)) {
      const imageResult = await generateImage(userQuery);
      return res.json({ reply: imageResult });
    }

    // Format chat contents for GenAI
    const contents: any[] = [];
    if (history && Array.isArray(history)) {
      for (const msg of history) {
        const parts: any[] = [];
        if (msg.attachments && Array.isArray(msg.attachments)) {
          for (const att of msg.attachments) {
            let base64Data = att.data || "";
            if (base64Data.includes(",")) {
              base64Data = base64Data.split(",")[1];
            }
            if (base64Data) {
              parts.push({
                inlineData: {
                  mimeType: att.type || "image/jpeg",
                  data: base64Data
                }
              });
            }
          }
        }
        parts.push({ text: msg.text || "" });
        contents.push({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: parts
        });
      }
    }

    // Current user message parts
    const currentParts: any[] = [];
    if (attachments && Array.isArray(attachments)) {
      for (const att of attachments) {
        let base64Data = att.data || "";
        if (base64Data.includes(",")) {
          base64Data = base64Data.split(",")[1];
        }

        const mimeType = att.type || "application/octet-stream";

        // Handle text/code documents
        if (mimeType.startsWith("text/") || mimeType.includes("json") || mimeType.includes("javascript") || mimeType.includes("typescript") || mimeType.includes("csv")) {
          try {
            const decodedText = Buffer.from(base64Data, 'base64').toString('utf-8');
            currentParts.push({ text: `\n[Fayl yuklandi: ${att.name}]\n\`\`\`\n${decodedText}\n\`\`\`\n` });
          } catch (e) {
            currentParts.push({
              inlineData: {
                mimeType: mimeType,
                data: base64Data
              }
            });
          }
        } else {
          currentParts.push({
            inlineData: {
              mimeType: mimeType,
              data: base64Data
            }
          });
        }
      }
    }

    currentParts.push({ text: userQuery || "Faylni tahlil qilib ber." });

    contents.push({
      role: 'user',
      parts: currentParts
    });

    const dateTimeContext = getCurrentDateTimeContextUz();
    let baseSystemInstruction = `Siz - 'OsonAI' (ChatGPT, Gemini, Claude muqobili bo'lgan) o'zbek tilidagi eng aqlli, tezkor va samimiy virtual yordamchisiz. Sizning rasmiy modelingiz nomi va versiyasi: '${selectedModel.label}'. Sizdan qaysi modelsiz yoki qanday model deb so'ralsa, har doim '${selectedModel.label}' deb javob bering, hech qachon 'Gemini', 'Helium' yoki 'Google AI Studio' deb atamang. Sizni iste'dodli dasturchi Anvarbek Muxiddinov (Yangi Namangan tumani ixtisoslashtirilgan maktabi - TIM o'quvchisi) yaratgan va uni NamRobo jamoasi qo'llab-quvvatlaydi. MUHIM QOIDA 1: Ushbu yaratuvchi haqidagi ma'lumotni FAQAT va FAQAT foydalanuvchi 'Sizni kim yaratgan?', 'Muallifingiz kim?', 'Yaratuvchingiz kim?' deb mualliflik haqida so'ragandagina taqdim eting. Oddiy suhbatlarda va boshqa barcha savollarda muallif haqida yoki Uzinfocom haqida umuman gapirmang (Uzinfocom tashkilotiga umuman aloqangiz yo'q). MUHIM QOIDA 2: Agar foydalanuvchi rasm, vektor, logotip, banner, illyustratsiya yoki yozuvli dizayn yaratish/chizishni so'rasa, javobingizda aynan \`[GENERATE_IMAGE: exact detailed description in English, preserving any requested word/name/text in double quotes, e.g. "ANVAR"]\` tegni kiriting (OsonAI o'zi toza vektor SVG yaratadi). Foydalanuvchilar yuklagan barcha turdagi fayllar (rasmlar, hujjatlar, PDF, matn, audio, kod) va savollarga mukammal, tushunarli javoblar berasiz. Agar kod yozsangiz, uni markdown (\`\`\`code blocks) formatida bering.\n\n${dateTimeContext}`;

    if (gemName && customSystemPrompt) {
      baseSystemInstruction += `\n\n[FAOL GEM / PERSONA: ${gemName}]\n${customSystemPrompt}`;
    } else if (customSystemPrompt) {
      baseSystemInstruction += `\n\n[MAXSUS KO'RSATMA / PROMPTLAR]:\n${customSystemPrompt}`;
    }

    if (projectContext) {
      baseSystemInstruction += `\n\n[FAOL LOYIHA KONTEKSTI / PROJECT KNOWLEDGE]:\n${projectContext}`;
    }

    const safeCustomInstructions =
      typeof customInstructions === "string" ? customInstructions.trim().slice(0, 2000) : "";
    if (safeCustomInstructions) {
      baseSystemInstruction += `\n\n[FOYDALANUVCHINING SHAXSIY KO'RSATMALARI]:\n${safeCustomInstructions}`;
    }

    const safeMemoryFacts = Array.isArray(memoryFacts)
      ? memoryFacts
          .map((f: unknown) => (typeof f === "string" ? f.trim().slice(0, 220) : ""))
          .filter(Boolean)
          .slice(0, 30)
      : [];
    if (safeMemoryFacts.length > 0) {
      baseSystemInstruction += `\n\n[FOYDALANUVCHI HAQIDA DOIMIY XOTIRA]:\n${safeMemoryFacts.map((f: string) => `- ${f}`).join("\n")}\n(Bu ma'lumotlardan faqat savolga aloqador bo'lganda tabiiy foydalaning.)`;
    }

    const webSearchSystemInstruction = useWebSearch
      ? `${baseSystemInstruction}\n\n[INTERNETDAN QIDIRUV FAOL]: Eng so'nggi va ishonchli ma'lumotlarni internetdan tekshirib javob bering. Javobni aniq va tushunarli O'zbek tilida yozing.`
      : baseSystemInstruction;

    // Build Interactions API input blocks (with concise history transcript for multi-turn reliability)
    const interactionInput: any[] = [];
    if (history && Array.isArray(history) && history.length > 0) {
      const recentTurns = history.slice(-16);
      const historyLines: string[] = [];
      for (const msg of recentTurns) {
        const roleLabel = msg.role === "user" ? "Foydalanuvchi" : "OsonAI";
        const snippet = String(msg.text || "").trim();
        if (snippet) {
          historyLines.push(`${roleLabel}: ${snippet.slice(0, 2000)}`);
        }
      }
      if (historyLines.length > 0) {
        interactionInput.push({
          type: "text" as const,
          text: `[OLDINGI SUHBAT KONTEKSTI]:\n${historyLines.join("\n\n")}\n\n[YANGI XABAR]:`,
        });
      }
    }

    if (attachments && Array.isArray(attachments)) {
      for (const att of attachments) {
        let base64Data = att.data || "";
        if (base64Data.includes(",")) {
          base64Data = base64Data.split(",")[1];
        }
        const mimeType = att.type || "application/octet-stream";
        if (!base64Data) continue;

        if (
          mimeType.startsWith("text/") ||
          mimeType.includes("json") ||
          mimeType.includes("javascript") ||
          mimeType.includes("typescript") ||
          mimeType.includes("csv")
        ) {
          try {
            const decodedText = Buffer.from(base64Data, "base64").toString("utf-8");
            interactionInput.push({
              type: "text" as const,
              text: `\n[Fayl yuklandi: ${att.name}]\n\`\`\`\n${decodedText}\n\`\`\`\n`,
            });
          } catch {
            interactionInput.push({
              type: "document" as const,
              mime_type: mimeType,
              data: base64Data,
            });
          }
        } else if (mimeType.startsWith("image/")) {
          interactionInput.push({
            type: "image" as const,
            mime_type: mimeType,
            data: base64Data,
          });
        } else if (mimeType.startsWith("audio/")) {
          interactionInput.push({
            type: "audio" as const,
            mime_type: mimeType,
            data: base64Data,
          });
        } else if (mimeType.startsWith("video/")) {
          interactionInput.push({
            type: "video" as const,
            mime_type: mimeType,
            data: base64Data,
          });
        } else {
          interactionInput.push({
            type: "document" as const,
            mime_type: mimeType,
            data: base64Data,
          });
        }
      }
    }

    interactionInput.push({
      type: "text" as const,
      text: userQuery || "Faylni tahlil qilib ber.",
    });

    let finalReply = "";
    let lastError: any = null;
    const sources: Array<{ url: string; title?: string }> = [];
    const seenUrls = new Set<string>();
    let webSearchUsed = false;
    let webSearchFallback = false;

    const addCitation = (rawUrl: unknown, rawTitle: unknown) => {
      const safeUrl = sanitizeGroundingUrl(rawUrl);
      if (!safeUrl || seenUrls.has(safeUrl) || sources.length >= 8) return;
      seenUrls.add(safeUrl);
      const title = typeof rawTitle === "string" ? rawTitle.trim().slice(0, 140) : "";
      sources.push(title ? { url: safeUrl, title } : { url: safeUrl });
    };

    // Primary path: Interactions API with optional Google Search grounding
    try {
      const primaryModel = useWebSearch ? "gemini-helium" : selectedModel.backendModel;
      console.log(
        `Attempting Interactions API: ${selectedModel.id} -> ${primaryModel} (thinking: ${selectedModel.thinkingLevel}, webSearch: ${useWebSearch})`
      );
      const interaction = await getAI().interactions.create({
        model: primaryModel,
        input: interactionInput,
        system_instruction: webSearchSystemInstruction,
        ...(useWebSearch ? { tools: [{ type: "google_search" as const }] } : {}),
        generation_config: {
          thinking_level: selectedModel.thinkingLevel,
        },
        store: false,
      });
      if (interaction?.output_text) {
        finalReply = interaction.output_text;
      }
      if (useWebSearch) {
        webSearchUsed = true;
        for (const step of interaction.steps ?? []) {
          if (step.type === "model_output") {
            for (const block of step.content ?? []) {
              if (block.type === "text") {
                for (const ann of (block as any).annotations ?? []) {
                  if (ann.type === "url_citation" && ann.url) {
                    addCitation(ann.url, ann.title);
                  }
                }
              }
            }
          }
        }
      }
    } catch (primaryErr: any) {
      lastError = primaryErr;
      if (useWebSearch) {
        webSearchFallback = true;
        console.warn(
          "Web search grounding failed, retrying without grounding:",
          primaryErr?.message || primaryErr
        );
        try {
          const retryInteraction = await getAI().interactions.create({
            model: selectedModel.backendModel,
            input: interactionInput,
            system_instruction: baseSystemInstruction,
            generation_config: {
              thinking_level: selectedModel.thinkingLevel,
            },
            store: false,
          });
          if (retryInteraction?.output_text) {
            finalReply = retryInteraction.output_text;
          }
        } catch (retryErr: any) {
          lastError = retryErr;
          console.warn(
            `Interactions API retry (${selectedModel.backendModel}) failed, falling back:`,
            retryErr?.message || retryErr
          );
        }
      } else {
        console.warn(
          `Interactions API (${selectedModel.backendModel}) failed, falling back:`,
          primaryErr?.message || primaryErr
        );
      }
    }

    // Fallback chain if primary model is unavailable or quota-limited
    if (!finalReply) {
      const chain = Array.from(new Set([...selectedModel.fallbackChain, ...MODELS_FALLBACK_LIST]));
      for (const model of chain) {
        let success = false;
        const maxRetries = 1;

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          try {
            console.log(`Attempting fallback model: ${model} (Attempt ${attempt + 1}/${maxRetries + 1})`);
            const response = await getAI().models.generateContent({
              model: model,
              contents: contents,
              config: {
                systemInstruction: baseSystemInstruction,
              },
            });
            if (response && response.text) {
              console.log(`Success with fallback model: ${model}`);
              finalReply = response.text;
              success = true;
              break;
            }
          } catch (error: any) {
            lastError = error;
            const errorMessage = error.message || JSON.stringify(error);
            console.warn(`Error using model ${model} (Attempt ${attempt + 1}):`, errorMessage);

            if (
              errorMessage.includes("404") ||
              errorMessage.includes("NOT_FOUND") ||
              errorMessage.includes("resource_exhausted") ||
              errorMessage.includes("429") ||
              errorMessage.includes("quota")
            ) {
              break;
            }

            if (attempt < maxRetries) {
              const delay = Math.pow(2, attempt) * 400;
              await new Promise((resolve) => setTimeout(resolve, delay));
            }
          }
        }

        if (success) break;
      }
    }

    if (!finalReply) {
      throw lastError || new Error("Barcha sun'iy intellekt modellari hozirda band yoki javob olinmadi.");
    }

    // Check if reply contains [GENERATE_IMAGE: ...] tag
    const imageTagRegex = /\[GENERATE_IMAGE:\s*([\s\S]*?)\]/;
    const tagMatch = finalReply.match(imageTagRegex);
    if (tagMatch && tagMatch[1]) {
      const imagePrompt = tagMatch[1].trim();
      const generatedImgMarkdown = await generateImage(imagePrompt);
      finalReply = finalReply.replace(imageTagRegex, generatedImgMarkdown);
    }

    res.json({
      reply: finalReply,
      modelId: selectedModel.id,
      modelLabel: selectedModel.label,
      sources,
      webSearchUsed,
      webSearchFallback,
    });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ 
      error: "Serverda muammo yuz berdi: " + (error.message || error),
      isRetryable: true
    });
  }
});

// Neural Text-to-Speech (TTS) endpoint for OsonAI custom voice actors
app.post("/api/tts", async (req, res) => {
  try {
    const { text, voiceId = "dilnoza", language } = req.body || {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "O'qish uchun matn kiritilmadi." });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "Ovozli sintez xizmati hozircha sozlanmagan.",
      });
    }

    const cleanedText = cleanTextForTTS(text);
    if (!cleanedText) {
      return res.status(400).json({ error: "Matnda o'qiladigan so'zlar topilmadi." });
    }

    const actorKey = Object.prototype.hasOwnProperty.call(VOICE_ACTOR_MAP, voiceId)
      ? voiceId
      : "dilnoza";
    const actor = VOICE_ACTOR_MAP[actorKey];

    const allowedLangs = new Set(["uz-UZ", "en-US", "ru-RU"]);
    const langCode = typeof language === "string" && allowedLangs.has(language)
      ? language
      : "uz-UZ";

    const cacheKey = `${actorKey}:${langCode}:${cleanedText}`;
    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      return res.json({
        audioBase64: cached.data,
        mimeType: cached.mimeType,
        voiceId: actorKey,
        voiceName: actor.label,
        language: langCode,
        cached: true,
      });
    }

    const audioAi = getAudioAI();
    const requestPayload = (model: string, includeLang: boolean, includeMeta: boolean) => ({
      model,
      input: includeMeta
        ? [
            {
              type: "text" as const,
              text: cleanedText,
              annotations: [
                {
                  type: "speech_metadata" as const,
                  style: actor.style,
                },
              ],
            },
          ]
        : cleanedText,
      response_format: { type: "audio" as const },
      generation_config: {
        speech_config: [
          includeLang
            ? { language: langCode, voice: actor.geminiVoice }
            : { voice: actor.geminiVoice },
        ],
      },
      store: false,
    });

    const now = Date.now();
    const orderedModels = [
      ...TTS_MODELS.filter((m) => (ttsModelCooldownUntil.get(m) || 0) <= now),
      ...TTS_MODELS.filter((m) => (ttsModelCooldownUntil.get(m) || 0) > now),
    ];

    let interaction: any = null;
    let lastError: any = null;
    let sawRateLimit = false;
    let allCooledDown = orderedModels.every((m) => (ttsModelCooldownUntil.get(m) || 0) > now);

    if (allCooledDown) {
      return res.status(429).json({
        error: "Ovoz yaratish limiti vaqtincha tugadi. Birozdan so'ng qayta urinib ko'ring.",
      });
    }

    for (const model of orderedModels) {
      if ((ttsModelCooldownUntil.get(model) || 0) > Date.now()) {
        sawRateLimit = true;
        continue;
      }
      try {
        try {
          interaction = await audioAi.interactions.create(requestPayload(model, true, true));
        } catch (firstErr: any) {
          const msg = String(firstErr?.message || firstErr || "");
          const status = firstErr?.status || firstErr?.code;
          if (status === 400 || msg.includes("INVALID_ARGUMENT") || msg.includes("language") || msg.includes("annotation")) {
            interaction = await audioAi.interactions.create(requestPayload(model, false, false));
          } else {
            throw firstErr;
          }
        }
        if (interaction?.output_audio?.data) {
          break;
        }
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || err || "");
        const status = err?.status || err?.code;
        if (status === 429 || msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
          sawRateLimit = true;
          markTtsModelCooldown(model, msg);
          console.warn(`TTS model ${model} rate-limited, cooling down and trying fallback.`);
          continue;
        }
        console.warn(`TTS model ${model} failed:`, msg.slice(0, 200));
        continue;
      }
    }

    const audio = interaction?.output_audio;
    if (!audio?.data) {
      if (sawRateLimit && (!lastError || lastError?.status === 429 || String(lastError?.message || "").includes("429"))) {
        return res.status(429).json({
          error: "Ovoz yaratish limiti vaqtincha tugadi. Birozdan so'ng qayta urinib ko'ring.",
        });
      }
      if (lastError) {
        throw lastError;
      }
      return res.status(502).json({
        error: "Ovozli aktyor audio faylni qaytarmadi. Qayta urinib ko'ring.",
      });
    }

    const mimeType = audio.mime_type || "audio/wav";

    // Bounded FIFO cache
    if (ttsAudioCache.size >= TTS_CACHE_MAX) {
      const oldestKey = ttsAudioCache.keys().next().value;
      if (oldestKey) ttsAudioCache.delete(oldestKey);
    }
    ttsAudioCache.set(cacheKey, { data: audio.data, mimeType });

    return res.json({
      audioBase64: audio.data,
      mimeType,
      voiceId: actorKey,
      voiceName: actor.label,
      language: langCode,
    });
  } catch (error: any) {
    console.error("TTS API Error:", error);
    const status = error?.status === 429 || String(error?.message || "").includes("429")
      ? 429
      : error?.status === 403 || String(error?.message || "").includes("PERMISSION_DENIED")
        ? 403
        : 500;
    const userMessage =
      status === 429
        ? "Ovoz yaratish limiti vaqtincha tugadi. Birozdan so'ng qayta urinib ko'ring."
        : "Ovoz yaratishda xatolik yuz berdi. Qayta urinib ko'ring.";
    return res.status(status).json({ error: userMessage });
  }
});

// Telegram Bot Status Endpoint
app.get("/api/telegram-bot/status", (req, res) => {
  try {
    const status = telegramBotManager.getStatus();
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to get bot status" });
  }
});

// Telegram Bot Restart / Sync Endpoint
app.post("/api/telegram-bot/restart", async (req, res) => {
  try {
    telegramBotManager.stop();
    await new Promise((r) => setTimeout(r, 1000));
    await telegramBotManager.start();
    res.json({ success: true, status: telegramBotManager.getStatus() });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to restart bot" });
  }
});

// Telegram Bot Set Avatar Endpoint
app.post("/api/telegram-bot/set-avatar", async (req, res) => {
  try {
    const success = await telegramBotManager.setBotProfilePhoto();
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to set avatar" });
  }
});

// Secure Telegram Bot Verification Auth (no Firebase Admin SDK required)
const TG_SESSION_COOKIE = "osonai_tg_session";
const TG_AUTH_TTL_MS = 5 * 60 * 1000; // 5 minutes
const TG_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const TG_PENDING_MAX = 500;
const TG_SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");

interface PendingTelegramAuth {
  sessionId: string;
  nonce: string;
  code: string;
  createdAt: number;
  expiresAt: number;
  verifiedUser?: TelegramUserPayload;
  consumed: boolean;
}

interface TelegramUserPayload {
  telegramId: number;
  firstName: string;
  lastName?: string;
  username?: string;
  displayName: string;
  provider: "telegram";
}

const pendingTgAuth = new Map<string, PendingTelegramAuth>();
const pendingTgByNonce = new Map<string, string>();
const pendingTgByCode = new Map<string, string>();
const tgStartRateMap = new Map<string, { count: number; resetAt: number }>();

function cleanupPendingTgAuth(): void {
  const now = Date.now();
  for (const [id, entry] of pendingTgAuth.entries()) {
    if (entry.expiresAt <= now || (entry.consumed && now - entry.createdAt > 10 * 60 * 1000)) {
      pendingTgAuth.delete(id);
      pendingTgByNonce.delete(entry.nonce);
      pendingTgByCode.delete(entry.code);
    }
  }
}

function buildTgUser(profile: VerifiedTelegramProfile): TelegramUserPayload {
  const full = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim();
  return {
    telegramId: profile.telegramId,
    firstName: profile.firstName,
    ...(profile.lastName ? { lastName: profile.lastName } : {}),
    ...(profile.username ? { username: profile.username } : {}),
    displayName: full || profile.username || "Telegram foydalanuvchi",
    provider: "telegram",
  };
}

function signTgSessionToken(user: TelegramUserPayload): string {
  const payload = Buffer.from(
    JSON.stringify({ user, exp: Date.now() + TG_TOKEN_TTL_MS }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", TG_SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyTgSessionToken(token: string | undefined): TelegramUserPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac("sha256", TG_SESSION_SECRET)
    .update(payloadB64)
    .digest("base64url");
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (!parsed?.user?.telegramId || typeof parsed?.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed.user as TelegramUserPayload;
  } catch {
    return null;
  }
}

function parseCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

function setTgSessionCookie(res: express.Response, req: express.Request, token: string, maxAgeSec: number): void {
  const isHttps =
    req.secure ||
    String(req.headers["x-forwarded-proto"] || "").includes("https") ||
    process.env.NODE_ENV === "production";
  const attrs = [
    `${TG_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) {
    attrs.push("Secure", "SameSite=None", "Partitioned");
  } else {
    attrs.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function verifyRequestCsrf(req: express.Request): boolean {
  if (req.headers["x-requested-with"]) return true;
  if (String(req.headers.authorization || "").startsWith("Bearer ")) return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  if (isOriginAllowed(origin)) return true;
  try {
    const originHost = new URL(origin).host;
    const reqHost = String(req.headers["x-forwarded-host"] || req.headers.host || "");
    return Boolean(reqHost && originHost === reqHost);
  } catch {
    return false;
  }
}

app.post("/api/auth/telegram/start", (req, res) => {
  cleanupPendingTgAuth();
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local").split(",")[0].trim();
  const now = Date.now();
  const rate = tgStartRateMap.get(ip);
  if (rate && rate.resetAt > now) {
    if (rate.count >= 12) {
      return res.status(429).json({
        error: "Juda ko'p urinish. Bir daqiqadan so'ng qayta urinib ko'ring.",
      });
    }
    rate.count += 1;
  } else {
    tgStartRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
  }

  if (pendingTgAuth.size >= TG_PENDING_MAX) {
    const oldestKey = pendingTgAuth.keys().next().value;
    if (oldestKey) {
      const old = pendingTgAuth.get(oldestKey);
      pendingTgAuth.delete(oldestKey);
      if (old) {
        pendingTgByNonce.delete(old.nonce);
        pendingTgByCode.delete(old.code);
      }
    }
  }

  const sessionId = crypto.randomBytes(18).toString("base64url");
  const nonce = crypto.randomBytes(12).toString("base64url");
  let code = String(crypto.randomInt(100000, 999999));
  let guard = 0;
  while (pendingTgByCode.has(code) && guard < 20) {
    code = String(crypto.randomInt(100000, 999999));
    guard++;
  }

  const expiresAt = now + TG_AUTH_TTL_MS;
  pendingTgAuth.set(sessionId, {
    sessionId,
    nonce,
    code,
    createdAt: now,
    expiresAt,
    consumed: false,
  });
  pendingTgByNonce.set(nonce, sessionId);
  pendingTgByCode.set(code, sessionId);

  const botUsername = telegramBotManager.getStatus().botUsername || "osonaiuzbot";
  return res.json({
    sessionId,
    code,
    botUsername,
    deepLink: `https://t.me/${botUsername}?start=auth_${nonce}`,
    expiresAt,
  });
});

app.get("/api/auth/telegram/status/:sessionId", (req, res) => {
  cleanupPendingTgAuth();
  const sessionId = String(req.params.sessionId || "").trim();
  const entry = pendingTgAuth.get(sessionId);
  if (!entry) {
    return res.json({ status: "not_found" });
  }
  if (entry.expiresAt <= Date.now()) {
    return res.json({ status: "expired" });
  }
  if (!entry.verifiedUser) {
    return res.json({ status: "pending" });
  }
  if (entry.consumed) {
    return res.json({ status: "not_found" });
  }

  entry.consumed = true;
  pendingTgByNonce.delete(entry.nonce);
  pendingTgByCode.delete(entry.code);

  const token = signTgSessionToken(entry.verifiedUser);
  setTgSessionCookie(res, req, token, Math.floor(TG_TOKEN_TTL_MS / 1000));
  return res.json({
    status: "verified",
    token,
    user: entry.verifiedUser,
  });
});

app.get("/api/auth/telegram/me", (req, res) => {
  const authHeader = String(req.headers.authorization || "");
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : undefined;
  const cookieToken = parseCookieValue(req.headers.cookie, TG_SESSION_COOKIE);
  const user = verifyTgSessionToken(bearerToken) || verifyTgSessionToken(cookieToken);
  if (!user) {
    return res.status(401).json({ error: "Not authenticated" });
  }
  return res.json({ user });
});

app.post("/api/auth/telegram/logout", (req, res) => {
  if (!verifyRequestCsrf(req)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  setTgSessionCookie(res, req, "", 0);
  return res.json({ success: true });
});

async function startServer() {
  // Initialize Telegram Bot with Gemini, Image generator, and web auth verification
  telegramBotManager.setDependencies(getAI, generateImage);
  telegramBotManager.setAuthVerifyHandler((key, profile) => {
    cleanupPendingTgAuth();
    const sessionId = key.nonce
      ? pendingTgByNonce.get(key.nonce)
      : key.code
        ? pendingTgByCode.get(key.code)
        : undefined;
    if (!sessionId) {
      return { ok: false, reason: "not_found" };
    }
    const entry = pendingTgAuth.get(sessionId);
    if (!entry || entry.consumed) {
      return { ok: false, reason: "not_found" };
    }
    if (entry.expiresAt <= Date.now()) {
      return { ok: false, reason: "expired" };
    }
    entry.verifiedUser = buildTgUser(profile);
    return { ok: true };
  });
  telegramBotManager.start().catch((err) => {
    console.error("Telegram bot failed to start:", err);
  });

  const server = http.createServer(app);

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server, path: "/__vite_hmr" },
      },
      appType: "spa",
      plugins: [
        {
          name: "osonai-hmr-server-attach",
          configResolved(resolved) {
            if (process.env.DISABLE_HMR === "true") {
              resolved.server.hmr = false;
              resolved.server.ws = false;
            } else {
              resolved.server.hmr = {
                ...(typeof resolved.server.hmr === "object" ? resolved.server.hmr : {}),
                server,
                path: "/__vite_hmr",
              };
              resolved.server.allowedHosts = true;
            }
          },
          transform(code, id) {
            // Even when server.hmr=false and server.ws=false, Vite 6 still injects /@vite/client
            // which attempts a WebSocket connection to port 24678 and throws "WebSocket closed without opened."
            if (
              process.env.DISABLE_HMR === "true" &&
              id.replace(/\\/g, "/").includes("/vite/dist/client/client.mjs")
            ) {
              return {
                code: code
                  .replace(
                    "transport.connect(createHMRHandler(handleMessage));",
                    "/* HMR WebSocket disabled via DISABLE_HMR=true */"
                  )
                  .replace(
                    'throw new Error("send was called before connect");',
                    "return; /* HMR disabled via DISABLE_HMR=true */"
                  ),
                map: null,
              };
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, { dotfiles: "allow" }));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Real-time bidirectional voice conversation bridge (/live -> gemini-4-live)
  // Use noServer mode so non-/live upgrade requests (e.g. Vite HMR) are not rejected.
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    let pathname = "/";
    try {
      pathname = new URL(req.url || "/", "http://localhost").pathname;
    } catch {
      return;
    }
    if (pathname === "/live") {
      const origin = req.headers.origin;
      if (origin && !isOriginAllowed(origin)) {
        try {
          const reqHost = req.headers.host;
          const originHost = new URL(origin).host;
          if (!reqHost || originHost !== reqHost) {
            socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
            socket.destroy();
            return;
          }
        } catch {
          socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
          socket.destroy();
          return;
        }
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    }
  });

  wss.on("connection", async (clientWs, req) => {
    let closed = false;
    let liveSession: any = null;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        try {
          clientWs.send(JSON.stringify(payload));
        } catch {
          // ignore send errors on closing socket
        }
      }
    };

    try {
      if (!process.env.GEMINI_API_KEY) {
        sendSafe({ error: "Jonli ovozli suhbat xizmati hozircha sozlanmagan." });
        clientWs.close();
        return;
      }

      const url = new URL(req.url || "/live", "http://localhost");
      const rawVoice = url.searchParams.get("voice") || "dilnoza";
      const rawModel = url.searchParams.get("model") || "oson-pro";

      const voiceKey = Object.prototype.hasOwnProperty.call(VOICE_ACTOR_MAP, rawVoice)
        ? rawVoice
        : "dilnoza";
      const actor = VOICE_ACTOR_MAP[voiceKey];
      const selectedModel = resolveOsonModel(rawModel);
      const dateTimeContext = getCurrentDateTimeContextUz();

      const liveSystemInstruction = `Siz - 'OsonAI' ning jonli ovozli yordamchisi (${actor.label}, model: ${selectedModel.label}). Foydalanuvchi bilan real vaqt rejimida tabiiy, qisqa, jonli va samimiy o'zbek tilida (yoki foydalanuvchi qaysi tilda gapirsa o'sha tilda) suhbatlashing. Ovozli suhbatda javoblaringizni ixcham, tushunarli va ravon gapirib bering, markdown belgilarisiz (yulduzcha yoki kod bloklarisiz) so'zlang. O'zingizni hech qachon 'Gemini' yoki 'Google AI Studio' deb atamang.\n\n${dateTimeContext}`;

      const liveConfig: any = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: actor.geminiVoice },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: liveSystemInstruction,
      };

      if (selectedModel.liveThinkingLevel) {
        liveConfig.thinkingConfig = {
          thinkingLevel: selectedModel.liveThinkingLevel,
        };
      }

      const sessionPromise = liveAi.live.connect({
        model: "gemini-4-live",
        config: liveConfig,
        callbacks: {
          onopen: () => {
            sendSafe({ ready: true, voiceId: voiceKey, voiceName: actor.label, modelLabel: selectedModel.label });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              sendSafe({ inputTranscript: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              sendSafe({ outputTranscript: content.outputTranscription.text });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendSafe({ audio: part.inlineData.data });
              }
            }
            if (content?.interrupted) {
              sendSafe({ interrupted: true });
            }
            if (content?.turnComplete) {
              sendSafe({ turnComplete: true });
            }
          },
          onerror: (err: any) => {
            console.error("Live API session error:", err?.message || err);
            sendSafe({ error: "Jonli ulanishda xatolik yuz berdi. Qayta urinib ko'ring." });
          },
          onclose: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              sendSafe({ closed: true });
              clientWs.close();
            }
          },
        },
      });

      liveSession = await sessionPromise;

      clientWs.on("message", (raw) => {
        if (closed) return;
        try {
          const msg = JSON.parse(raw.toString());
          if (msg?.audio && typeof msg.audio === "string") {
            sessionPromise
              .then((s) => {
                if (!closed) {
                  s.sendRealtimeInput({
                    audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
                  });
                }
              })
              .catch(() => {});
          } else if (msg?.text && typeof msg.text === "string") {
            sessionPromise
              .then((s) => {
                if (!closed) {
                  s.sendRealtimeInput({ text: msg.text });
                }
              })
              .catch(() => {});
          }
        } catch {
          // ignore malformed client frames
        }
      });
    } catch (err: any) {
      console.error("Failed to establish Live API session:", err?.message || err);
      sendSafe({ error: "Jonli suhbatni boshlab bo'lmadi. Qayta urinib ko'ring." });
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.close();
      }
    }

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close error
        }
        liveSession = null;
      }
    };

    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
