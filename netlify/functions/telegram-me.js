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
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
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

// Guest-mode fallback for Netlify where the persistent Telegram bot session server isn't running.
// Returns HTTP 200 JSON so browser DevTools stays free of red 404/401 console errors.
export const handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin;
  const headers = buildHeaders(origin);

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (event.httpMethod === "POST") {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true }),
    };
  }

  if (event.httpMethod === "GET") {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        authenticated: false,
        user: null,
        mode: "guest",
        telegramAuthAvailable: false,
      }),
    };
  }

  return {
    statusCode: 405,
    headers,
    body: JSON.stringify({ error: "Method not allowed" }),
  };
};
