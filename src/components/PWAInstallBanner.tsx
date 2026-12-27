import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Download,
  Maximize2,
  Minimize2,
  X,
  HelpCircle,
  Share,
  MoreVertical,
} from "lucide-react";
import { BrowserHint, usePWAInstall } from "../utils/usePWAInstall";

interface GuideSheetProps {
  isOpen: boolean;
  onClose: () => void;
  theme: "light" | "dark";
  browserHint: BrowserHint;
  isInstallable: boolean;
  canFullscreen: boolean;
  isFullscreen: boolean;
  onInstall: () => Promise<boolean>;
  onToggleFullscreen: () => Promise<boolean>;
}

const GUIDE_TITLES: Record<BrowserHint, string> = {
  ios: "iPhone / iPad ga qo'shish",
  yandex: "Yandex Browser da o'rnatish",
  via: "Via Browser da ochish",
  opera: "Opera da o'rnatish",
  chromium: "Telefonga ilova qilib o'rnatish",
  other: "Bosh ekranga qo'shish",
};

export const PWAInstallGuideSheet: React.FC<GuideSheetProps> = ({
  isOpen,
  onClose,
  theme,
  browserHint,
  isInstallable,
  canFullscreen,
  isFullscreen,
  onInstall,
  onToggleFullscreen,
}) => {
  const [fullscreenNote, setFullscreenNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setFullscreenNote(null);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const handleFullscreenClick = async () => {
    const ok = await onToggleFullscreen();
    if (!ok) {
      setFullscreenNote(
        "Bu brauzer avtomatik to'liq ekranni cheklagan. Quyidagi qadamlar orqali bosh ekranga qo'shing."
      );
    } else {
      setFullscreenNote(null);
      onClose();
    }
  };

  const renderSteps = () => {
    if (browserHint === "ios") {
      return (
        <>
          <StepRow index={1} theme={theme}>
            Safari panelidagi{" "}
            <strong className="inline-flex items-center gap-1">
              Ulashish (<Share className="w-3.5 h-3.5 inline" />)
            </strong>{" "}
            tugmasini bosing.
          </StepRow>
          <StepRow index={2} theme={theme}>
            Pastga surib, <strong>«Ekran ‘Asosiy’ga qo‘shish»</strong> bandini tanlang.
          </StepRow>
          <StepRow index={3} theme={theme}>
            Yuqori o‘ngdagi <strong>«Qo‘shish»</strong> tugmasini bosing — ilova to‘liq ekranda ochiladi.
          </StepRow>
        </>
      );
    }

    if (browserHint === "yandex") {
      return (
        <>
          <StepRow index={1} theme={theme}>
            Pastdagi <strong>menyu (≡)</strong> tugmasini bosing va <strong>«Bosh ekranga qo‘shish»</strong> ni tanlang.
          </StepRow>
          <StepRow index={2} theme={theme}>
            Yandex ba&apos;zan manzil qatorini qoldiradi — shuning uchun pastdagi <strong>«To‘liq ekran»</strong> tugmasidan foydalaning.
          </StepRow>
          <StepRow index={3} theme={theme}>
            Doimiy manzil qatorsiz ochish uchun saytni <strong>Opera</strong> yoki <strong>Brave</strong> orqali o‘rnating.
          </StepRow>
        </>
      );
    }

    if (browserHint === "via") {
      return (
        <>
          <StepRow index={1} theme={theme}>
            Via menyusidan <strong>Sozlamalar → Umumiy → To‘liq ekran</strong> rejimini yoqing.
          </StepRow>
          <StepRow index={2} theme={theme}>
            Qidiruv qatori chiqmasligi uchun menyudagi <strong>«Bosh ekranga qo‘shish»</strong> orqali saqlang.
          </StepRow>
          <StepRow index={3} theme={theme}>
            Yoki pastdagi <strong>«To‘liq ekran»</strong> tugmasi bilan hozirning o‘zida panellarni yashiring.
          </StepRow>
        </>
      );
    }

    if (browserHint === "opera") {
      return (
        <>
          <StepRow index={1} theme={theme}>
            Yuqori yoki pastki menyudan{" "}
            <strong className="inline-flex items-center gap-0.5">
              (<MoreVertical className="w-3.5 h-3.5 inline" />)
            </strong>{" "}
            <strong>«Bosh ekranga qo‘shish»</strong> bandini tanlang.
          </StepRow>
          <StepRow index={2} theme={theme}>
            Ochilgan oynada <strong>«O‘rnatish»</strong> tugmasini bosing — ilova alohida to‘liq ekranda ishlaydi.
          </StepRow>
        </>
      );
    }

    return (
      <>
        <StepRow index={1} theme={theme}>
          Brauzer menyusini{" "}
          <strong className="inline-flex items-center gap-0.5">
            (<MoreVertical className="w-3.5 h-3.5 inline" />)
          </strong>{" "}
          oching.
        </StepRow>
        <StepRow index={2} theme={theme}>
          <strong>«Ilovani o‘rnatish»</strong> yoki <strong>«Bosh ekranga qo‘shish»</strong> bandini tanlang.
        </StepRow>
        <StepRow index={3} theme={theme}>
          Agar brauzer manzil qatorini yashirmasa, quyidagi <strong>«To‘liq ekran»</strong> tugmasini bosing.
        </StepRow>
      </>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-sm p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 soft-modal"
            style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-4" />

            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="OsonAI"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl shrink-0 border border-slate-200 dark:border-slate-700"
                />
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold truncate">
                    {GUIDE_TITLES[browserHint]}
                  </h3>
                  <p
                    className={`text-[12px] truncate ${
                      theme === "light" ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    OsonAI · To&apos;liq ekran rejimi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Yopish"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center hover:bg-slate-500/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 mb-5">{renderSteps()}</div>

            {fullscreenNote && (
              <p
                className={`text-[12px] mb-4 px-3 py-2 rounded-xl border ${
                  theme === "light"
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-amber-500/10 border-amber-500/25 text-amber-300"
                }`}
              >
                {fullscreenNote}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const installed = await onInstall();
                    if (installed) onClose();
                  }}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  Ilovani o&apos;rnatish
                </button>
              )}

              {canFullscreen && (
                <button
                  type="button"
                  onClick={handleFullscreenClick}
                  className={`flex-1 min-h-[44px] px-4 rounded-xl text-[13px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isInstallable
                      ? theme === "light"
                        ? "bg-slate-100 hover:bg-slate-200 text-slate-800"
                        : "bg-slate-800 hover:bg-slate-700 text-slate-100"
                      : "bg-blue-600 hover:bg-blue-700 text-white"
                  }`}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="w-4 h-4" />
                      Ekrandan chiqish
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-4 h-4" />
                      To&apos;liq ekran
                    </>
                  )}
                </button>
              )}

              {!isInstallable && !canFullscreen && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[13px] font-medium hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Tushunarli
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const StepRow: React.FC<{
  index: number;
  theme: "light" | "dark";
  children: React.ReactNode;
}> = ({ index, theme, children }) => (
  <div className="flex items-start gap-2.5 text-[13px] leading-relaxed">
    <span
      className={`w-6 h-6 rounded-lg text-[12px] font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
        theme === "light"
          ? "bg-blue-50 text-blue-700"
          : "bg-blue-500/15 text-blue-300"
      }`}
    >
      {index}
    </span>
    <span className={theme === "light" ? "text-slate-700" : "text-slate-200"}>
      {children}
    </span>
  </div>
);

interface PWAInstallBannerProps {
  theme: "light" | "dark";
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ theme }) => {
  const {
    isInstallable,
    isInstalled,
    browserHint,
    isFullscreen,
    canFullscreen,
    isBannerDismissed,
    install,
    toggleFullscreen,
    dismissBanner,
  } = usePWAInstall();

  const [guideOpen, setGuideOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);

  // Hide compact bottom banner while typing in a mobile input so it never crowds the keyboard
  useEffect(() => {
    const isEditable = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
    };

    const onFocusIn = (e: FocusEvent) => {
      if (isEditable(e.target)) setInputFocused(true);
    };
    const onFocusOut = () => {
      setInputFocused(false);
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  if (isInstalled) return null;

  const shouldShowBanner = !isBannerDismissed && !inputFocused;

  const handlePrimaryAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (canFullscreen && !isFullscreen) {
      const ok = await toggleFullscreen();
      if (ok) return;
    }
    setGuideOpen(true);
  };

  const primaryLabel = isInstallable
    ? "O'rnatish"
    : canFullscreen
    ? isFullscreen
      ? "Chiqish"
      : "To'liq ekran"
    : "Yo'riqnoma";

  return (
    <>
      <AnimatePresence>
        {shouldShowBanner && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="region"
            aria-label="OsonAI ni o'rnatish"
            className="fixed z-40 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[calc(100%-2rem)] sm:max-w-lg rounded-2xl soft-modal px-3 py-2 flex items-center gap-2.5"
            style={{
              bottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
            }}
          >
            <img
              src="/pwa-192x192.png"
              alt="OsonAI"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl shrink-0 border border-slate-200 dark:border-slate-700"
            />

            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-semibold leading-tight truncate">
                OsonAI ilovasi
              </div>
              <div
                className={`text-[11px] leading-tight truncate mt-0.5 ${
                  theme === "light" ? "text-slate-500" : "text-slate-400"
                }`}
              >
                {isInstallable
                  ? "Bosh ekranga qo'shib to'liq oching"
                  : "To'liq ekran va tezkor kirish"}
              </div>
            </div>

            <button
              type="button"
              onClick={handlePrimaryAction}
              className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isInstallable ? (
                <Download className="w-3.5 h-3.5" />
              ) : isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span>{primaryLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="O'rnatish yo'riqnomasi"
              title="O'rnatish yo'riqnomasi"
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                theme === "light"
                  ? "text-slate-600 hover:bg-slate-100"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Bannerni yopish"
              title="Yopish"
              className={`min-w-[36px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                theme === "light"
                  ? "text-slate-500 hover:bg-slate-100"
                  : "text-slate-400 hover:bg-slate-800"
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <PWAInstallGuideSheet
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        theme={theme}
        browserHint={browserHint}
        isInstallable={isInstallable}
        canFullscreen={canFullscreen}
        isFullscreen={isFullscreen}
        onInstall={install}
        onToggleFullscreen={toggleFullscreen}
      />
    </>
  );
};
