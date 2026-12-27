import React, { useState } from "react";
import { Download, Maximize2, Minimize2, Smartphone } from "lucide-react";
import { usePWAInstall } from "../utils/usePWAInstall";
import { PWAInstallGuideSheet } from "./PWAInstallBanner";

interface PWAInstallButtonProps {
  theme: "light" | "dark";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ theme }) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    browserHint,
    isFullscreen,
    canFullscreen,
    install,
    toggleFullscreen,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // If already running as an installed PWA, hide the install button
  if (isInstalled) {
    return null;
  }

  const buttonClasses = `px-2.5 py-2 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
    theme === "light"
      ? "hover:bg-blue-600/10 text-blue-700"
      : "hover:bg-blue-400/15 text-blue-300"
  }`;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowGuide(true);
      return;
    }
    if (canFullscreen && isFullscreen) {
      await toggleFullscreen();
      return;
    }
    setShowGuide(true);
  };

  const label = isInstallable
    ? "O'rnatish"
    : canFullscreen && isFullscreen
    ? "Chiqish"
    : isIOS
    ? "O'rnatish"
    : "To'liq ekran";

  const title = isInstallable
    ? "OsonAI ilovasini qurilmaga o'rnatish"
    : canFullscreen && isFullscreen
    ? "To'liq ekrandan chiqish"
    : "O'rnatish va to'liq ekran rejimi";

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses} title={title}>
        {isInstallable ? (
          <Download className="h-4 w-4" />
        ) : isIOS ? (
          <Smartphone className="h-4 w-4" />
        ) : isFullscreen ? (
          <Minimize2 className="h-4 w-4" />
        ) : (
          <Maximize2 className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">{label}</span>
      </button>

      <PWAInstallGuideSheet
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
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
