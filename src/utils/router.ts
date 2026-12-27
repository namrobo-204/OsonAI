import { useCallback, useEffect, useState } from "react";

export type AppRouteName =
  | "chat"
  | "share"
  | "voice"
  | "live-voice"
  | "gems"
  | "projects"
  | "telegram"
  | "settings"
  | "login"
  | "register"
  | "terms"
  | "privacy"
  | "not-found";

export interface ParsedRoute {
  name: AppRouteName;
  pathname: string;
  conversationId: string | null;
  shareId: string | null;
}

const ROUTE_TITLES: Record<AppRouteName, string> = {
  chat: "OsonAI — Sun’iy intellekt yordamchisi",
  share: "Ulashilgan suhbat — OsonAI",
  voice: "Ovoz va MP3 Studiyasi — OsonAI",
  "live-voice": "Jonli ovozli suhbat — OsonAI",
  gems: "Gems — OsonAI",
  projects: "Loyihalar — OsonAI",
  telegram: "Telegram Bot — OsonAI",
  settings: "Sozlamalar — OsonAI",
  login: "Kirish — OsonAI",
  register: "Ro‘yxatdan o‘tish — OsonAI",
  terms: "Foydalanish shartlari — OsonAI",
  privacy: "Maxfiylik siyosati — OsonAI",
  "not-found": "Sahifa topilmadi — OsonAI",
};

export function parsePathname(rawPathname: string): ParsedRoute {
  const cleaned = (rawPathname || "/").split("?")[0].split("#")[0];
  const pathname = cleaned.length > 1 ? cleaned.replace(/\/+$/, "") : cleaned;

  if (pathname === "/" || pathname === "/chat") {
    return { name: "chat", pathname, conversationId: null, shareId: null };
  }
  const convMatch = pathname.match(/^\/c\/([A-Za-z0-9._-]+)$/);
  if (convMatch) {
    return { name: "chat", pathname, conversationId: convMatch[1], shareId: null };
  }
  const shareMatch = pathname.match(/^\/share\/([A-Za-z0-9_-]+)$/);
  if (shareMatch) {
    return { name: "share", pathname, conversationId: null, shareId: shareMatch[1] };
  }
  if (pathname === "/voice" || pathname === "/mp3") {
    return { name: "voice", pathname: "/voice", conversationId: null, shareId: null };
  }
  if (pathname === "/live-voice") {
    return { name: "live-voice", pathname, conversationId: null, shareId: null };
  }
  if (pathname === "/gems") {
    return { name: "gems", pathname, conversationId: null, shareId: null };
  }
  if (pathname === "/projects") {
    return { name: "projects", pathname, conversationId: null, shareId: null };
  }
  if (pathname === "/telegram") {
    return { name: "telegram", pathname, conversationId: null, shareId: null };
  }
  if (pathname === "/settings") {
    return { name: "settings", pathname, conversationId: null, shareId: null };
  }
  if (pathname === "/login") {
    return { name: "login", pathname, conversationId: null, shareId: null };
  }
  if (pathname === "/register" || pathname === "/signup") {
    return { name: "register", pathname: "/register", conversationId: null, shareId: null };
  }
  if (pathname === "/terms") {
    return { name: "terms", pathname, conversationId: null, shareId: null };
  }
  if (pathname === "/privacy") {
    return { name: "privacy", pathname, conversationId: null, shareId: null };
  }
  return { name: "not-found", pathname, conversationId: null, shareId: null };
}

export function useAppRouter() {
  const [route, setRoute] = useState<ParsedRoute>(() =>
    typeof window !== "undefined"
      ? parsePathname(window.location.pathname)
      : { name: "chat", pathname: "/", conversationId: null, shareId: null }
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(parsePathname(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[route.name] || ROUTE_TITLES.chat;
  }, [route.name]);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const target = to.startsWith("/") ? to : `/${to}`;
    const current = window.location.pathname;
    if (current !== target) {
      if (options?.replace) {
        window.history.replaceState(null, "", target);
      } else {
        window.history.pushState(null, "", target);
      }
    }
    const next = parsePathname(target);
    setRoute(next);
    if (next.name !== "chat") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  return { route, navigate };
}
