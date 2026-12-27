import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  X,
  Monitor,
  Tablet,
  Smartphone,
  Copy,
  Check,
  RotateCcw,
  Download,
  Maximize2,
  Minimize2,
  Eye,
  Code2,
  Columns2,
} from "lucide-react";

interface LiveCanvasModalProps {
  initialCode: string;
  language: string;
  theme: "light" | "dark";
  onClose: () => void;
}

type ViewMode = "preview" | "code" | "split";
type DeviceMode = "desktop" | "tablet" | "mobile";

function detectArtifactKind(code: string, language: string): "html" | "svg" | "css" | "js" {
  const lang = (language || "").toLowerCase().trim();
  const trimmed = code.trim();

  if (lang === "svg" || /^<svg[\s>]/i.test(trimmed)) return "svg";
  if (
    lang === "html" ||
    lang === "htm" ||
    /<!doctype\s+html/i.test(trimmed) ||
    /<html[\s>]/i.test(trimmed) ||
    /<(div|section|main|header|footer|button|form|card|table|style|body|canvas)[\s>]/i.test(trimmed)
  ) {
    return "html";
  }
  if (lang === "css") return "css";
  return "js";
}

function deriveArtifactTitle(code: string, kind: "html" | "svg" | "css" | "js"): string {
  const titleMatch = code.match(/<title[^>]*>([^<]{1,42})<\/title>/i);
  if (titleMatch?.[1]?.trim()) return titleMatch[1].trim();

  const h1Match = code.match(/<h1[^>]*>([^<]{1,38})<\/h1>/i);
  if (h1Match?.[1]?.trim()) return h1Match[1].trim();

  if (kind === "svg") return "SVG grafik";
  if (kind === "css") return "Uslub namunasi";
  if (kind === "js") return "Interaktiv skript";
  return "Jonli ko'rinish";
}

function buildSrcDoc(code: string, kind: "html" | "svg" | "css" | "js", theme: "light" | "dark"): string {
  const isLight = theme === "light";
  const bg = isLight ? "#f7f8fa" : "#13161d";
  const surface = isLight ? "#fdfdfe" : "#1a1e27";
  const text = isLight ? "#171b24" : "#eceff4";
  const muted = isLight ? "#64748b" : "#94a3b8";
  const border = isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.08)";

  if (kind === "html") {
    if (/<html[\s>]/i.test(code) || /<!doctype\s+html/i.test(code)) {
      return code;
    }
    return `<!DOCTYPE html>
<html lang="uz">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
        margin: 0;
        padding: 24px;
        min-height: 100vh;
        background: ${bg};
        color: ${text};
        -webkit-font-smoothing: antialiased;
      }
    </style>
  </head>
  <body>${code}</body>
</html>`;
  }

  if (kind === "svg") {
    return `<!DOCTYPE html>
<html lang="uz">
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background-color: ${bg};
        background-image: radial-gradient(${isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.08)"} 1px, transparent 1px);
        background-size: 20px 20px;
        padding: 24px;
        box-sizing: border-box;
      }
      svg {
        max-width: 100%;
        max-height: 100%;
        height: auto;
        filter: drop-shadow(0 8px 24px rgba(15, 23, 42, 0.08));
      }
    </style>
  </head>
  <body>${code}</body>
</html>`;
  }

  if (kind === "css") {
    return `<!DOCTYPE html>
<html lang="uz">
  <head>
    <meta charset="utf-8" />
    <style>
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 16px;
        padding: 32px;
        background: ${bg};
        color: ${text};
        box-sizing: border-box;
      }
      ${code}
    </style>
  </head>
  <body>
    <button class="btn button">Tugma namunasi</button>
    <div class="card box" style="padding:20px 24px;border-radius:16px;">CSS namuna kartasi</div>
  </body>
</html>`;
  }

  // Safe JavaScript execution console with soft light/dark styling
  return `<!DOCTYPE html>
<html lang="uz">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body {
        margin: 0;
        padding: 20px;
        background: ${bg};
        color: ${text};
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13px;
        line-height: 1.65;
      }
      .shell {
        background: ${surface};
        border: 1px solid ${border};
        border-radius: 16px;
        overflow: hidden;
        box-shadow: 0 4px 18px -6px rgba(15,23,42,0.08);
      }
      .bar {
        padding: 10px 14px;
        font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
        font-size: 12px;
        font-weight: 600;
        color: ${muted};
        border-bottom: 1px solid ${border};
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .dot { width: 8px; height: 8px; border-radius: 999px; background: #10b981; }
      #console-log { padding: 14px 16px; display: flex; flex-direction: column; gap: 6px; min-height: 80px; }
      .line { white-space: pre-wrap; word-break: break-word; padding: 6px 10px; border-radius: 10px; background: ${isLight ? "rgba(15,23,42,0.035)" : "rgba(255,255,255,0.04)"}; }
      .line-err { color: ${isLight ? "#be123c" : "#fda4af"}; background: ${isLight ? "rgba(225,29,72,0.07)" : "rgba(244,63,94,0.12)"}; }
      .line-warn { color: ${isLight ? "#b45309" : "#fcd34d"}; background: ${isLight ? "rgba(217,119,6,0.08)" : "rgba(245,158,11,0.12)"}; }
      .empty { color: ${muted}; font-style: italic; font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif; }
    </style>
  </head>
  <body>
    <div class="shell">
      <div class="bar"><span class="dot"></span><span>Natija oynasi</span></div>
      <div id="console-log"></div>
    </div>
    <script>
      (function() {
        var logDiv = document.getElementById('console-log');
        var count = 0;
        function formatArg(a) {
          if (typeof a === 'object' && a !== null) {
            try { return JSON.stringify(a, null, 2); } catch (e) { return String(a); }
          }
          return String(a);
        }
        function appendLine(args, cls) {
          count++;
          var el = document.createElement('div');
          el.className = 'line' + (cls ? ' ' + cls : '');
          el.textContent = args.map(formatArg).join(' ');
          logDiv.appendChild(el);
        }
        console.log = function() { appendLine(Array.prototype.slice.call(arguments), ''); };
        console.info = function() { appendLine(Array.prototype.slice.call(arguments), ''); };
        console.warn = function() { appendLine(Array.prototype.slice.call(arguments), 'line-warn'); };
        console.error = function() { appendLine(Array.prototype.slice.call(arguments), 'line-err'); };
        try {
          ${code.replace(/<\/script>/gi, "<\\/script>")}
          if (count === 0) {
            var empty = document.createElement('div');
            empty.className = 'empty';
            empty.textContent = 'Kod xatosiz bajarildi (console.log chiqishi yo\\'q).';
            logDiv.appendChild(empty);
          }
        } catch (err) {
          appendLine([err && err.message ? err.message : String(err)], 'line-err');
        }
      })();
    </script>
  </body>
</html>`;
}

export const LiveCanvasModal: React.FC<LiveCanvasModalProps> = ({
  initialCode,
  language,
  theme,
  onClose,
}) => {
  const isLight = theme === "light";

  const [code, setCode] = useState(initialCode);
  const [debouncedCode, setDebouncedCode] = useState(initialCode);
  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [device, setDevice] = useState<DeviceMode>("desktop");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [panelWidthPct, setPanelWidthPct] = useState(48);
  const [isDragging, setIsDragging] = useState(false);

  const isDraggingRef = useRef(false);

  // Sync if user clicks Preview on a different code block while panel is open
  useEffect(() => {
    setCode(initialCode);
    setDebouncedCode(initialCode);
    setRefreshKey((prev) => prev + 1);
  }, [initialCode, language]);

  // Smooth debounced preview update so typing in code editor never flickers
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedCode(code);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [code]);

  // Escape closes expanded view first, then panel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isExpanded) {
          setIsExpanded(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExpanded, onClose]);

  // Drag-to-resize on desktop split panel
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const pct = ((window.innerWidth - e.clientX) / window.innerWidth) * 100;
      setPanelWidthPct(Math.max(32, Math.min(72, pct)));
    };
    const onUp = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setIsDragging(false);
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    setIsDragging(true);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  };

  const artifactKind = useMemo(() => detectArtifactKind(code, language), [code, language]);
  const artifactTitle = useMemo(() => deriveArtifactTitle(code, artifactKind), [code, artifactKind]);
  const srcDoc = useMemo(
    () => buildSrcDoc(debouncedCode, artifactKind, theme),
    [debouncedCode, artifactKind, theme]
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), 1800);
  };

  const handleDownload = () => {
    const ext =
      artifactKind === "svg"
        ? "svg"
        : artifactKind === "css"
          ? "css"
          : artifactKind === "js"
            ? "js"
            : "html";
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `osonai-preview.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const deviceFrameClass =
    device === "mobile"
      ? "w-[375px] max-w-full h-[680px] max-h-full"
      : device === "tablet"
        ? "w-[768px] max-w-full h-full"
        : "w-full h-full";

  const showCode = viewMode === "code" || viewMode === "split";
  const showPreview = viewMode === "preview" || viewMode === "split";

  return (
    <motion.aside
      initial={{ x: "100%", opacity: 0.6 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: "100%", opacity: 0.6 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      style={
        !isExpanded
          ? ({ "--preview-panel-width": `${panelWidthPct}%` } as React.CSSProperties)
          : undefined
      }
      className={
        isExpanded
          ? `fixed inset-0 z-40 flex flex-col soft-canvas ${
              isLight ? "bg-[#f7f8fa]" : "bg-[#13161d]"
            }`
          : `fixed inset-0 z-40 lg:relative lg:inset-auto lg:z-10 flex flex-col shrink-0 w-full lg:w-[var(--preview-panel-width)] lg:min-w-[380px] lg:max-w-[74vw] h-full border-l transition-colors ${
              isLight
                ? "bg-[#f7f8fa] border-slate-900/[0.07] shadow-[-12px_0_40px_-24px_rgba(15,23,42,0.18)] lg:shadow-none"
                : "bg-[#13161d] border-white/[0.07] shadow-[-12px_0_40px_-24px_rgba(0,0,0,0.6)] lg:shadow-none"
            }`
      }
    >
      {/* Subtle Desktop Drag Handle */}
      {!isExpanded && (
        <div
          onMouseDown={startResize}
          title="O'lchamni o'zgartirish"
          className={`hidden lg:flex absolute -left-1.5 top-0 bottom-0 w-3 z-20 cursor-col-resize items-center justify-center group`}
        >
          <div
            className={`w-[3px] h-12 rounded-full transition-colors ${
              isDragging
                ? "bg-blue-500"
                : isLight
                  ? "bg-transparent group-hover:bg-slate-900/20"
                  : "bg-transparent group-hover:bg-white/25"
            }`}
          />
        </div>
      )}

      {/* Soft Frosted Header Toolbar */}
      <div
        className={`h-14 md:h-15 px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 soft-glass border-b ${
          isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
        }`}
      >
        {/* Left: Artifact Title */}
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
              isLight ? "bg-blue-600/10 text-blue-600" : "bg-blue-400/15 text-blue-400"
            }`}
          >
            <Code2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3
              className={`text-[13.5px] font-semibold tracking-tight truncate ${
                isLight ? "text-slate-900" : "text-slate-100"
              }`}
            >
              {artifactTitle}
            </h3>
            <p
              className={`text-[11px] font-mono uppercase tracking-wide leading-none mt-0.5 ${
                isLight ? "text-slate-400" : "text-slate-500"
              }`}
            >
              {language || artifactKind}
            </p>
          </div>
        </div>

        {/* Center: Soft Segmented View Toggle (Preview / Code / Split) */}
        <div
          className={`flex items-center p-0.5 rounded-xl border shrink-0 ${
            isLight
              ? "bg-slate-900/[0.045] border-slate-900/[0.05]"
              : "bg-white/[0.05] border-white/[0.06]"
          }`}
        >
          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={`px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === "preview"
                ? isLight
                  ? "bg-white text-slate-900 shadow-[0_1px_4px_rgba(15,23,42,0.08)]"
                  : "bg-[#232836] text-slate-50 shadow-xs"
                : isLight
                  ? "text-slate-500 hover:text-slate-800"
                  : "text-slate-400 hover:text-slate-200"
            }`}
            title="Ko'rinish"
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ko'rinish</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("code")}
            className={`px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium flex items-center gap-1.5 transition cursor-pointer ${
              viewMode === "code"
                ? isLight
                  ? "bg-white text-slate-900 shadow-[0_1px_4px_rgba(15,23,42,0.08)]"
                  : "bg-[#232836] text-slate-50 shadow-xs"
                : isLight
                  ? "text-slate-500 hover:text-slate-800"
                  : "text-slate-400 hover:text-slate-200"
            }`}
            title="Kod"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Kod</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`hidden md:flex px-2 py-1.5 rounded-[10px] text-[12px] font-medium items-center transition cursor-pointer ${
              viewMode === "split"
                ? isLight
                  ? "bg-white text-slate-900 shadow-[0_1px_4px_rgba(15,23,42,0.08)]"
                  : "bg-[#232836] text-slate-50 shadow-xs"
                : isLight
                  ? "text-slate-500 hover:text-slate-800"
                  : "text-slate-400 hover:text-slate-200"
            }`}
            title="Yonma-yon (Kod + Ko'rinish)"
          >
            <Columns2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right: Quiet Utility Actions */}
        <div className="flex items-center gap-0.5 shrink-0">
          {showPreview && (
            <button
              type="button"
              onClick={() => setRefreshKey((prev) => prev + 1)}
              className={`p-2 rounded-xl transition cursor-pointer active:scale-95 ${
                isLight
                  ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                  : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
              }`}
              title="Qayta yuklash"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className={`p-2 rounded-xl transition cursor-pointer active:scale-95 ${
              isCopied
                ? isLight
                  ? "bg-emerald-500/12 text-emerald-700"
                  : "bg-emerald-400/15 text-emerald-400"
                : isLight
                  ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                  : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
            }`}
            title={isCopied ? "Nusxalandi" : "Kodni nusxalash"}
          >
            {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className={`hidden sm:flex p-2 rounded-xl transition cursor-pointer active:scale-95 ${
              isLight
                ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
            }`}
            title="Faylni yuklab olish"
          >
            <Download className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className={`hidden lg:flex p-2 rounded-xl transition cursor-pointer active:scale-95 ${
              isLight
                ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
            }`}
            title={isExpanded ? "Panelga qaytarish" : "Kengaytirish"}
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-xl transition cursor-pointer active:scale-95 ${
              isLight
                ? "hover:bg-slate-900/[0.06] text-slate-500 hover:text-slate-900"
                : "hover:bg-white/[0.08] text-slate-400 hover:text-slate-100"
            }`}
            title="Yopish"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div
        className={`flex-1 min-h-0 flex ${
          viewMode === "split" ? "flex-col xl:flex-row" : "flex-col"
        } overflow-hidden`}
      >
        {/* Soft Editable Code Surface */}
        {showCode && (
          <div
            className={`flex flex-col min-h-0 ${
              viewMode === "split" ? "flex-1 border-b xl:border-b-0 xl:border-r" : "flex-1"
            } ${
              isLight
                ? "bg-[#f1f4f8] border-slate-900/[0.06]"
                : "bg-[#0e1116] border-white/[0.06]"
            }`}
          >
            <div
              className={`px-4 py-2 text-[11.5px] flex items-center justify-between border-b shrink-0 ${
                isLight
                  ? "border-slate-900/[0.05] text-slate-500"
                  : "border-white/[0.05] text-slate-400"
              }`}
            >
              <span>Kodni tahrirlashingiz mumkin</span>
              <span className="opacity-70">Avto-yangilanadi</span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className={`flex-1 w-full p-4 sm:p-5 font-mono text-[13px] leading-[1.68] bg-transparent outline-none resize-none soft-scroll ${
                isLight
                  ? "text-slate-800 selection:bg-blue-500/20"
                  : "text-slate-200 selection:bg-blue-400/25"
              }`}
            />
          </div>
        )}

        {/* Soft Sandboxed Preview Surface */}
        {showPreview && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Subtle Preview Viewport Bar */}
            <div
              className={`px-4 py-2 flex items-center justify-between shrink-0 border-b ${
                isLight
                  ? "bg-[#f7f8fa] border-slate-900/[0.05]"
                  : "bg-[#13161d] border-white/[0.05]"
              }`}
            >
              <span
                className={`text-[11.5px] ${
                  isLight ? "text-slate-400" : "text-slate-500"
                }`}
              >
                {device === "mobile"
                  ? "Mobil · 375px"
                  : device === "tablet"
                    ? "Planshet · 768px"
                    : "Keng ekran"}
              </span>

              <div className="flex items-center gap-0.5">
                {(
                  [
                    { id: "desktop", icon: Monitor, label: "Kompyuter" },
                    { id: "tablet", icon: Tablet, label: "Planshet" },
                    { id: "mobile", icon: Smartphone, label: "Telefon" },
                  ] as const
                ).map(({ id, icon: Icon, label }) => {
                  const active = device === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDevice(id)}
                      title={label}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        active
                          ? isLight
                            ? "bg-white text-blue-600 shadow-xs"
                            : "bg-white/[0.1] text-blue-400"
                          : isLight
                            ? "text-slate-400 hover:text-slate-700"
                            : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Padded Soft Preview Canvas */}
            <div
              className={`flex-1 min-h-0 flex items-center justify-center p-3 sm:p-4 overflow-auto soft-scroll ${
                isLight ? "bg-[#eef1f5]" : "bg-[#0e1116]"
              }`}
            >
              <div
                className={`transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] rounded-2xl overflow-hidden border ${deviceFrameClass} ${
                  isLight
                    ? "bg-white border-slate-900/[0.07] shadow-[0_8px_28px_-10px_rgba(15,23,42,0.12)]"
                    : "bg-[#1a1e27] border-white/[0.08] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.55)]"
                }`}
              >
                <iframe
                  key={refreshKey}
                  srcDoc={srcDoc}
                  title={artifactTitle}
                  className={`w-full h-full border-0 ${
                    isDragging ? "pointer-events-none" : ""
                  }`}
                  sandbox="allow-scripts allow-modals allow-same-origin"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.aside>
  );
};
