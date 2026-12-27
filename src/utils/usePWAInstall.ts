import { useCallback, useEffect, useState } from "react";
import { safeSessionGetItem, safeSessionSetItem } from "./safeStorage";

export type BrowserHint = "chromium" | "yandex" | "via" | "opera" | "ios" | "other";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

const BANNER_DISMISSED_KEY = "osonai_install_banner_dismissed_session";
const BANNER_SYNC_EVENT = "osonai:pwa-state-sync";

function detectBrowserHint(): BrowserHint {
  if (typeof window === "undefined") return "other";
  const ua = window.navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/yabrowser/.test(ua)) return "yandex";
  if (/\bvia\b|viabrowser/.test(ua)) return "via";
  if (/\bopr\/|opera|opt\//.test(ua)) return "opera";
  if (/edg\/|chrome\/|samsungbrowser/.test(ua)) return "chromium";
  return "other";
}

function checkIsInstalled(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia =
    typeof window.matchMedia === "function" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches);
  const iosStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const twaReferrer =
    typeof document !== "undefined" && document.referrer.startsWith("android-app://");
  return Boolean(standaloneMedia || iosStandalone || twaReferrer);
}

function checkCanFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.documentElement as FullscreenElement;
  return Boolean(
    document.fullscreenEnabled ||
      typeof el.requestFullscreen === "function" ||
      typeof el.webkitRequestFullscreen === "function"
  );
}

function checkIsFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

// Keep deferredPrompt shared across hook instances (header button + bottom banner)
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;

function notifySync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(BANNER_SYNC_EVENT));
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    sharedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => checkIsInstalled());
  const [browserHint] = useState<BrowserHint>(() => detectBrowserHint());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => checkIsFullscreen());
  const [canFullscreen, setCanFullscreen] = useState<boolean>(() => checkCanFullscreen());
  const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(
    () => safeSessionGetItem(BANNER_DISMISSED_KEY) === "1"
  );

  const isIOS = browserHint === "ios";

  useEffect(() => {
    setIsInstalled(checkIsInstalled());
    setCanFullscreen(checkCanFullscreen());
    setIsFullscreen(checkIsFullscreen());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      sharedDeferredPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(sharedDeferredPrompt);
      notifySync();
    };

    const handleAppInstalled = () => {
      sharedDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      notifySync();
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(checkIsFullscreen());
    };

    const handleSync = () => {
      setDeferredPrompt(sharedDeferredPrompt);
      setIsInstalled(checkIsInstalled());
      setIsBannerDismissed(safeSessionGetItem(BANNER_DISMISSED_KEY) === "1");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener(BANNER_SYNC_EVENT, handleSync);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener(BANNER_SYNC_EVENT, handleSync);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    const promptEvent = sharedDeferredPrompt || deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted") {
        sharedDeferredPrompt = null;
        setDeferredPrompt(null);
        setIsInstalled(true);
        notifySync();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [deferredPrompt]);

  const toggleFullscreen = useCallback(async (): Promise<boolean> => {
    if (typeof document === "undefined") return false;
    const doc = document as FullscreenDocument;
    const el = document.documentElement as FullscreenElement;

    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (typeof doc.exitFullscreen === "function") {
          await doc.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === "function") {
          await doc.webkitExitFullscreen();
        }
        setIsFullscreen(false);
        return true;
      }

      if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen();
        setIsFullscreen(true);
        return true;
      }
      if (typeof el.webkitRequestFullscreen === "function") {
        await el.webkitRequestFullscreen();
        setIsFullscreen(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const dismissBanner = useCallback(() => {
    safeSessionSetItem(BANNER_DISMISSED_KEY, "1");
    setIsBannerDismissed(true);
    notifySync();
  }, []);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    browserHint,
    isFullscreen,
    canFullscreen,
    isBannerDismissed,
    install,
    toggleFullscreen,
    dismissBanner,
  };
}
