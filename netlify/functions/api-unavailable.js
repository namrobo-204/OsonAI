const STATIC_ALLOWED_ORIGINS = new Set([
  "https://oson-ai.netlify.app",
  "https://oson-ai.uz",
  "https://www.oson-ai.uz",
  "https://osonai.ai.studio",
]);

function isOriginAllowed(origin) {
  if (!origin || typeof origin !== "string") return false;
  const normalized = origin.trim().replace(/\/+$/, "");
  if (STATIC_ALLOWED_ORIGINS.has(normalized)) return true;
  if (/^https:\/\/[a-z0-9-]+--oson-ai\.netlify\.app$/i.test(normalized)) return true;
  return false;
}

// Ensures any unmapped /api/* path on Netlify returns valid JSON instead of index.html HTML.
export const handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin;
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

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  return {
    statusCode: 501,
    headers,
    body: JSON.stringify({
      error: "Bu xizmat hozircha ushbu serverda faol emas.",
      code: "ENDPOINT_NOT_ON_NETLIFY",
    }),
  };
};
