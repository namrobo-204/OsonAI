import { GoogleGenAI } from "@google/genai";

const STATIC_ALLOWED_ORIGINS = new Set([
  "https://oson-ai.netlify.app",
  "https://oson-ai.uz",
  "https://www.oson-ai.uz",
  "https://osonai.ai.studio",
]);

function getAllowedOrigins() {
  const origins = new Set(STATIC_ALLOWED_ORIGINS);
  for (const envUrl of [process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.APP_URL]) {
    if (envUrl && typeof envUrl === "string") {
      origins.add(envUrl.trim().replace(/\/+$/, ""));
    }
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const item of process.env.ALLOWED_ORIGINS.split(",")) {
      const clean = item.trim().replace(/\/+$/, "");
      if (clean) origins.add(clean);
    }
  }
  return origins;
}

function isOriginAllowed(origin) {
  if (!origin || typeof origin !== "string") return false;
  const normalized = origin.trim().replace(/\/+$/, "");
  if (getAllowedOrigins().has(normalized)) return true;
  if (/^https:\/\/[a-z0-9-]+--oson-ai\.netlify\.app$/i.test(normalized)) return true;
  if (process.env.NODE_ENV !== "production") {
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized);
  }
  return false;
}

function buildHeaders(origin) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Requested-With",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  if (origin && isOriginAllowed(origin)) {
    headers["Access-Control-Allow-Origin"] = origin.trim().replace(/\/+$/, "");
    headers["Access-Control-Allow-Credentials"] = "true";
  }
  return headers;
}

function jsonResponse(statusCode, payload, origin) {
  return {
    statusCode,
    headers: buildHeaders(origin),
    body: JSON.stringify(payload),
  };
}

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
const UZ_WEEKDAYS = {
  Monday: "dushanba",
  Tuesday: "seshanba",
  Wednesday: "chorshanba",
  Thursday: "payshanba",
  Friday: "juma",
  Saturday: "shanba",
  Sunday: "yakshanba",
};

function getCurrentDateTimeContextUz() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type) => parts.find((p) => p.type === type)?.value || "";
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

const OSON_MODEL_MAP = {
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
    fallbackChain: ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-flash-latest"],
  },
};

const MODELS_FALLBACK_LIST = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-flash-latest",
];

function resolveOsonModel(rawId) {
  if (typeof rawId === "string" && Object.prototype.hasOwnProperty.call(OSON_MODEL_MAP, rawId)) {
    return OSON_MODEL_MAP[rawId];
  }
  return OSON_MODEL_MAP["oson-pro"];
}

function sanitizeGroundingUrl(raw) {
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

function sanitizeSvg(raw) {
  const match = String(raw || "").match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<(iframe|object|embed|link|meta)[\s\S]*?(?:<\/\1>|\/?>)/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(
      /\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript:|https?:|\/\/)[^"]*"|'\s*(?:javascript:|https?:|\/\/)[^']*')/gi,
      ""
    )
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

async function generateImage(ai, promptText) {
  const cleanPrompt = String(promptText || "").trim().slice(0, 1200);
  const svgSystemInstruction = `Siz — dunyo darajasidagi grafik dizayner, logotip ustasi va SVG vektor illyustratorisiz.
Vazifa: foydalanuvchi so'roviga binoan mukammal, zamonaviy, chiroyli va toza vektor SVG tasvir yarating.

QAT'IY QOIDALAR:
1. Faqatgina bitta to'liq <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">...</svg> kodini qaytaring. Hech qanday tushuntirish yoki markdown qo'shmang.
2. So'rovda so'z/ism/yozuv bo'lsa, uni bexato, katta va markazda chiroyli tipografiya bilan yozing.
3. Chiroyli gradientlar, yumshoq soyalar va zamonaviy geometrik qatlamlardan foydalaning.
4. Hech qachon <script>, <foreignObject>, <image>, tashqi URL yoki on* atributlar ishlatmang.
5. Barcha elementlar viewBox ichida bo'lsin.`;

  const userTask = `Quyidagi tavsif asosida mukammal, professional va toza SVG vektor dizayn yarat:\n\n${cleanPrompt}`;
  let rawOutput = "";

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: userTask,
      system_instruction: svgSystemInstruction,
      generation_config: { thinking_level: "medium" },
      store: false,
    });
    if (interaction?.output_text) {
      rawOutput = interaction.output_text;
    }
  } catch {
    // Fall through to fallback models
  }

  if (!sanitizeSvg(rawOutput)) {
    for (const model of ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"]) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: userTask }] }],
          config: { systemInstruction: svgSystemInstruction },
        });
        if (res?.text && sanitizeSvg(res.text)) {
          rawOutput = res.text;
          break;
        }
      } catch {
        // Continue trying fallback model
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

function isTextLikeMime(mimeType) {
  return (
    mimeType.startsWith("text/") ||
    mimeType.includes("json") ||
    mimeType.includes("javascript") ||
    mimeType.includes("typescript") ||
    mimeType.includes("csv")
  );
}

export const handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin;

  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: buildHeaders(origin),
      body: "",
    };
  }

  if (event.httpMethod !== "POST") {
    return jsonResponse(
      405,
      { error: "Faqat POST so'roviga ruxsat berilgan." },
      origin
    );
  }

  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    ""
  ).trim();

  if (!apiKey) {
    return jsonResponse(
      503,
      {
        error:
          "Serverda GEMINI_API_KEY topilmadi. Netlify Environment Variables bo'limida kalitni qo'shib, qayta deploy qiling.",
        isRetryable: false,
      },
      origin
    );
  }

  let body;
  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf-8")
      : event.body || "";
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return jsonResponse(
      400,
      { error: "So'rov formati noto'g'ri (yaroqsiz JSON)." },
      origin
    );
  }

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
  } = body || {};

  const safeAttachments = Array.isArray(attachments) ? attachments.slice(0, 8) : [];
  const userQuery = typeof message === "string" ? message.trim().slice(0, 12000) : "";

  if (!userQuery && safeAttachments.length === 0) {
    return jsonResponse(400, { error: "Xabar yoki fayl kiritilmadi." }, origin);
  }

  const selectedModel = resolveOsonModel(modelId);
  const useWebSearch = Boolean(webSearch);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  try {
    const imageKeywords = [
      "rasm chiz",
      "rasm yarat",
      "surat chiz",
      "chizib ber",
      "rasmini chiz",
      "generate image",
      "draw image",
      "create image",
      "picture of",
    ];
    const isDirectImageRequest = imageKeywords.some((kw) =>
      userQuery.toLowerCase().includes(kw)
    );

    if (isDirectImageRequest && safeAttachments.length === 0) {
      const imageResult = await generateImage(ai, userQuery);
      return jsonResponse(
        200,
        {
          reply: imageResult,
          modelId: selectedModel.id,
          modelLabel: selectedModel.label,
          sources: [],
          webSearchUsed: false,
          webSearchFallback: false,
        },
        origin
      );
    }

    // Build fallback contents array for models.generateContent
    const contents = [];
    if (Array.isArray(history)) {
      for (const msg of history.slice(-16)) {
        const parts = [];
        if (Array.isArray(msg?.attachments)) {
          for (const att of msg.attachments.slice(0, 4)) {
            let base64Data = typeof att?.data === "string" ? att.data : "";
            if (base64Data.includes(",")) base64Data = base64Data.split(",")[1];
            if (base64Data) {
              parts.push({
                inlineData: {
                  mimeType: att.type || "image/jpeg",
                  data: base64Data,
                },
              });
            }
          }
        }
        parts.push({ text: typeof msg?.text === "string" ? msg.text.slice(0, 4000) : "" });
        contents.push({
          role: msg?.role === "user" ? "user" : "model",
          parts,
        });
      }
    }

    const currentParts = [];
    for (const att of safeAttachments) {
      let base64Data = typeof att?.data === "string" ? att.data : "";
      if (base64Data.includes(",")) base64Data = base64Data.split(",")[1];
      if (!base64Data) continue;

      const mimeType = typeof att?.type === "string" ? att.type : "application/octet-stream";
      if (isTextLikeMime(mimeType)) {
        try {
          const decodedText = Buffer.from(base64Data, "base64").toString("utf-8").slice(0, 20000);
          currentParts.push({
            text: `\n[Fayl yuklandi: ${att.name || "file"}]\n\`\`\`\n${decodedText}\n\`\`\`\n`,
          });
        } catch {
          currentParts.push({ inlineData: { mimeType, data: base64Data } });
        }
      } else {
        currentParts.push({ inlineData: { mimeType, data: base64Data } });
      }
    }
    currentParts.push({ text: userQuery || "Faylni tahlil qilib ber." });
    contents.push({ role: "user", parts: currentParts });

    // System instruction
    const dateTimeContext = getCurrentDateTimeContextUz();
    let baseSystemInstruction = `Siz - 'OsonAI' (ChatGPT, Gemini, Claude muqobili bo'lgan) o'zbek tilidagi eng aqlli, tezkor va samimiy virtual yordamchisiz. Sizning rasmiy modelingiz nomi va versiyasi: '${selectedModel.label}'. Sizdan qaysi modelsiz yoki qanday model deb so'ralsa, har doim '${selectedModel.label}' deb javob bering, hech qachon 'Gemini', 'Helium' yoki 'Google AI Studio' deb atamang. Sizni iste'dodli dasturchi Anvarbek Muxiddinov (Yangi Namangan tumani ixtisoslashtirilgan maktabi - TIM o'quvchisi) yaratgan va uni NamRobo jamoasi qo'llab-quvvatlaydi. MUHIM QOIDA 1: Ushbu yaratuvchi haqidagi ma'lumotni FAQAT va FAQAT foydalanuvchi 'Sizni kim yaratgan?', 'Muallifingiz kim?', 'Yaratuvchingiz kim?' deb mualliflik haqida so'ragandagina taqdim eting. Oddiy suhbatlarda va boshqa barcha savollarda muallif haqida yoki Uzinfocom haqida umuman gapirmang. MUHIM QOIDA 2: Agar foydalanuvchi rasm, vektor, logotip, banner, illyustratsiya yoki yozuvli dizayn yaratish/chizishni so'rasa, javobingizda aynan [GENERATE_IMAGE: exact detailed description in English, preserving any requested word/name/text in double quotes] tegni kiriting. Foydalanuvchilar yuklagan barcha turdagi fayllar va savollarga mukammal, tushunarli javoblar berasiz. Agar kod yozsangiz, uni markdown (\`\`\`code blocks) formatida bering.\n\n${dateTimeContext}`;

    const safeGemName = typeof gemName === "string" ? gemName.trim().slice(0, 120) : "";
    const safeCustomPrompt =
      typeof customSystemPrompt === "string" ? customSystemPrompt.trim().slice(0, 4000) : "";
    if (safeGemName && safeCustomPrompt) {
      baseSystemInstruction += `\n\n[FAOL GEM / PERSONA: ${safeGemName}]\n${safeCustomPrompt}`;
    } else if (safeCustomPrompt) {
      baseSystemInstruction += `\n\n[MAXSUS KO'RSATMA / PROMPTLAR]:\n${safeCustomPrompt}`;
    }

    const safeProjectContext =
      typeof projectContext === "string" ? projectContext.trim().slice(0, 12000) : "";
    if (safeProjectContext) {
      baseSystemInstruction += `\n\n[FAOL LOYIHA KONTEKSTI / PROJECT KNOWLEDGE]:\n${safeProjectContext}`;
    }

    const safeCustomInstructions =
      typeof customInstructions === "string" ? customInstructions.trim().slice(0, 2000) : "";
    if (safeCustomInstructions) {
      baseSystemInstruction += `\n\n[FOYDALANUVCHINING SHAXSIY KO'RSATMALARI]:\n${safeCustomInstructions}`;
    }

    const safeMemoryFacts = Array.isArray(memoryFacts)
      ? memoryFacts
          .map((f) => (typeof f === "string" ? f.trim().slice(0, 220) : ""))
          .filter(Boolean)
          .slice(0, 30)
      : [];
    if (safeMemoryFacts.length > 0) {
      baseSystemInstruction += `\n\n[FOYDALANUVCHI HAQIDA DOIMIY XOTIRA]:\n${safeMemoryFacts.map((f) => `- ${f}`).join("\n")}\n(Bu ma'lumotlardan faqat savolga aloqador bo'lganda tabiiy foydalaning.)`;
    }

    const webSearchSystemInstruction = useWebSearch
      ? `${baseSystemInstruction}\n\n[INTERNETDAN QIDIRUV FAOL]: Eng so'nggi va ishonchli ma'lumotlarni internetdan tekshirib javob bering. Javobni aniq va tushunarli O'zbek tilida yozing.`
      : baseSystemInstruction;

    // Build Interactions API input
    const interactionInput = [];
    if (Array.isArray(history) && history.length > 0) {
      const historyLines = [];
      for (const msg of history.slice(-16)) {
        const roleLabel = msg?.role === "user" ? "Foydalanuvchi" : "OsonAI";
        const snippet = typeof msg?.text === "string" ? msg.text.trim() : "";
        if (snippet) {
          historyLines.push(`${roleLabel}: ${snippet.slice(0, 2000)}`);
        }
      }
      if (historyLines.length > 0) {
        interactionInput.push({
          type: "text",
          text: `[OLDINGI SUHBAT KONTEKSTI]:\n${historyLines.join("\n\n")}\n\n[YANGI XABAR]:`,
        });
      }
    }

    for (const att of safeAttachments) {
      let base64Data = typeof att?.data === "string" ? att.data : "";
      if (base64Data.includes(",")) base64Data = base64Data.split(",")[1];
      if (!base64Data) continue;

      const mimeType = typeof att?.type === "string" ? att.type : "application/octet-stream";
      if (isTextLikeMime(mimeType)) {
        try {
          const decodedText = Buffer.from(base64Data, "base64").toString("utf-8").slice(0, 20000);
          interactionInput.push({
            type: "text",
            text: `\n[Fayl yuklandi: ${att.name || "file"}]\n\`\`\`\n${decodedText}\n\`\`\`\n`,
          });
        } catch {
          interactionInput.push({ type: "document", mime_type: mimeType, data: base64Data });
        }
      } else if (mimeType.startsWith("image/")) {
        interactionInput.push({ type: "image", mime_type: mimeType, data: base64Data });
      } else if (mimeType.startsWith("audio/")) {
        interactionInput.push({ type: "audio", mime_type: mimeType, data: base64Data });
      } else if (mimeType.startsWith("video/")) {
        interactionInput.push({ type: "video", mime_type: mimeType, data: base64Data });
      } else {
        interactionInput.push({ type: "document", mime_type: mimeType, data: base64Data });
      }
    }

    interactionInput.push({
      type: "text",
      text: userQuery || "Faylni tahlil qilib ber.",
    });

    let finalReply = "";
    let lastError = null;
    const sources = [];
    const seenUrls = new Set();
    let webSearchUsed = false;
    let webSearchFallback = false;

    const addCitation = (rawUrl, rawTitle) => {
      const safeUrl = sanitizeGroundingUrl(rawUrl);
      if (!safeUrl || seenUrls.has(safeUrl) || sources.length >= 8) return;
      seenUrls.add(safeUrl);
      const title = typeof rawTitle === "string" ? rawTitle.trim().slice(0, 140) : "";
      sources.push(title ? { url: safeUrl, title } : { url: safeUrl });
    };

    try {
      const primaryModel = useWebSearch ? "gemini-helium" : selectedModel.backendModel;
      const interaction = await ai.interactions.create({
        model: primaryModel,
        input: interactionInput,
        system_instruction: webSearchSystemInstruction,
        ...(useWebSearch ? { tools: [{ type: "google_search" }] } : {}),
        generation_config: { thinking_level: selectedModel.thinkingLevel },
        store: false,
      });

      if (interaction?.output_text) {
        finalReply = interaction.output_text;
      }

      if (useWebSearch) {
        webSearchUsed = true;
        for (const step of interaction.steps || []) {
          if (step.type === "model_output") {
            for (const block of step.content || []) {
              if (block.type === "text") {
                for (const ann of block.annotations || []) {
                  if (ann.type === "url_citation" && ann.url) {
                    addCitation(ann.url, ann.title);
                  }
                }
              }
            }
          }
        }
      }
    } catch (primaryErr) {
      lastError = primaryErr;
      if (useWebSearch) {
        webSearchFallback = true;
        try {
          const retryInteraction = await ai.interactions.create({
            model: selectedModel.backendModel,
            input: interactionInput,
            system_instruction: baseSystemInstruction,
            generation_config: { thinking_level: selectedModel.thinkingLevel },
            store: false,
          });
          if (retryInteraction?.output_text) {
            finalReply = retryInteraction.output_text;
          }
        } catch (retryErr) {
          lastError = retryErr;
        }
      }
    }

    if (!finalReply) {
      const chain = Array.from(new Set([...selectedModel.fallbackChain, ...MODELS_FALLBACK_LIST]));
      for (const model of chain) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents,
            config: { systemInstruction: baseSystemInstruction },
          });
          if (response?.text) {
            finalReply = response.text;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }
    }

    if (!finalReply) {
      const status = lastError?.status === 429 || String(lastError?.message || "").includes("429")
        ? 429
        : lastError?.status === 403 || String(lastError?.message || "").includes("PERMISSION_DENIED")
          ? 403
          : 502;
      const friendlyMsg =
        status === 429
          ? "So'rov limiti vaqtincha tugadi. Birozdan so'ng qayta urinib ko'ring."
          : status === 403
            ? "API kalitni Netlify Environment Variables bo'limida tekshiring."
            : "Sun'iy intellekt xizmati vaqtincha band. Qayta urinib ko'ring.";
      return jsonResponse(status, { error: friendlyMsg, isRetryable: status !== 403 }, origin);
    }

    const imageTagRegex = /\[GENERATE_IMAGE:\s*([\s\S]*?)\]/;
    const tagMatch = finalReply.match(imageTagRegex);
    if (tagMatch && tagMatch[1]) {
      const generatedImgMarkdown = await generateImage(ai, tagMatch[1].trim());
      finalReply = finalReply.replace(imageTagRegex, generatedImgMarkdown);
    }

    return jsonResponse(
      200,
      {
        reply: finalReply,
        modelId: selectedModel.id,
        modelLabel: selectedModel.label,
        sources,
        webSearchUsed,
        webSearchFallback,
      },
      origin
    );
  } catch (err) {
    console.error("Netlify chat function error:", err?.message || err);
    return jsonResponse(
      500,
      {
        error: "Serverda vaqtinchalik xatolik yuz berdi. Qayta urinib ko'ring.",
        isRetryable: true,
      },
      origin
    );
  }
};
