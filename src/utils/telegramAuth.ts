import { apiUrl } from "./api";

export interface TelegramUserProfile {
  telegramId: number;
  firstName: string;
  lastName?: string;
  username?: string;
  displayName: string;
  provider: "telegram";
}

export interface TelegramAuthStartResult {
  sessionId: string;
  code: string;
  deepLink: string;
  botUsername: string;
  expiresAt: number;
}

export interface TelegramAuthStatusResult {
  status: "pending" | "verified" | "expired" | "not_found";
  user?: TelegramUserProfile;
  token?: string;
}

// Held strictly in JS module memory (never written to localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function getTelegramToken(): string | null {
  return inMemoryToken;
}

export function setTelegramToken(token: string | null): void {
  inMemoryToken = token;
}

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Requested-With": "OsonAI",
  };
  if (inMemoryToken) {
    headers["Authorization"] = `Bearer ${inMemoryToken}`;
  }
  return headers;
}

export async function startTelegramAuth(): Promise<TelegramAuthStartResult> {
  const res = await fetch(apiUrl("/api/auth/telegram/start"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-Requested-With": "OsonAI" },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.sessionId) {
    throw new Error(data?.error || "Telegram tasdiqlash seansini boshlab bo‘lmadi.");
  }
  return data as TelegramAuthStartResult;
}

export async function checkTelegramAuthStatus(
  sessionId: string
): Promise<TelegramAuthStatusResult> {
  const res = await fetch(
    apiUrl(`/api/auth/telegram/status/${encodeURIComponent(sessionId)}`),
    {
      method: "GET",
      credentials: "include",
      headers: { "X-Requested-With": "OsonAI" },
    }
  );
  const data = await res.json().catch(() => ({ status: "not_found" }));
  if (data?.status === "verified" && data?.token) {
    inMemoryToken = data.token;
  }
  return data as TelegramAuthStatusResult;
}

export async function fetchCurrentTelegramUser(): Promise<TelegramUserProfile | null> {
  try {
    const res = await fetch(apiUrl("/api/auth/telegram/me"), {
      method: "GET",
      credentials: "include",
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    return data?.user || null;
  } catch {
    return null;
  }
}

export async function logoutTelegramUser(): Promise<void> {
  try {
    await fetch(apiUrl("/api/auth/telegram/logout"), {
      method: "POST",
      credentials: "include",
      headers: authHeaders(),
    });
  } catch {
    // Clear local session regardless of network state
  } finally {
    inMemoryToken = null;
  }
}
