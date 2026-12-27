// Configurable API and WebSocket URL helpers.
// When hosted on the same origin (default), relative paths are used.
// When the static frontend is hosted separately (e.g. AirNet cPanel on oson-ai.uz),
// set VITE_API_BASE_URL (and optionally VITE_WS_BASE_URL) at build time.

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "";
const RAW_WS_BASE = (import.meta.env.VITE_WS_BASE_URL as string | undefined) || "";

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = stripTrailingSlash(RAW_API_BASE.trim());
  if (!base) return normalizedPath;
  return `${base}${normalizedPath}`;
}

export function wsUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const explicitWs = stripTrailingSlash(RAW_WS_BASE.trim());
  if (explicitWs) {
    return `${explicitWs}${normalizedPath}`;
  }

  const apiBase = stripTrailingSlash(RAW_API_BASE.trim());
  if (apiBase) {
    if (apiBase.startsWith("https://")) {
      return `wss://${apiBase.slice("https://".length)}${normalizedPath}`;
    }
    if (apiBase.startsWith("http://")) {
      return `ws://${apiBase.slice("http://".length)}${normalizedPath}`;
    }
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}${normalizedPath}`;
}

// Safely parses JSON responses so HTML fallback/error pages never surface raw SyntaxError messages.
export async function safeJsonResponse<T = Record<string, any>>(
  res: Response
): Promise<T> {
  const rawText = await res.text();
  if (!rawText.trim()) {
    return {} as T;
  }
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(rawText) as T;
    } catch {
      throw new Error("Serverdan kutilmagan javob keldi. Qayta urinib ko'ring.");
    }
  }
  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new Error(
      res.ok
        ? "Server API manzili noto'g'ri sozlangan (JSON o'rniga HTML qaytdi)."
        : `Server javob bermadi (HTTP ${res.status}). Qayta urinib ko'ring.`
    );
  }
}

