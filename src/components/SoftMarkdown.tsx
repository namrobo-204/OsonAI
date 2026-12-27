import React, { useEffect, useState } from "react";
import { Check, Copy, Download, Eye, PanelRight } from "lucide-react";

interface ChatPart {
  type: "text" | "code";
  content: string;
  language?: string;
}

function parseMarkdownAndCode(text: string): ChatPart[] {
  const parts: ChatPart[] = [];
  const regex = /```(\w*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({
        type: "text",
        content: text.slice(lastIndex, match.index),
      });
    }
    parts.push({
      type: "code",
      language: match[1] || "code",
      content: match[2],
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push({
      type: "text",
      content: text.slice(lastIndex),
    });
  }

  return parts;
}

function renderInline(line: string, isLight: boolean): React.ReactNode[] {
  // Handle inline code `...`, bold **...**, italic *...*
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={match.index}
          className={`px-1.5 py-0.5 rounded-md font-mono text-[0.88em] ${
            isLight
              ? "bg-slate-200/70 text-slate-800"
              : "bg-white/[0.08] text-slate-100"
          }`}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong
          key={match.index}
          className={isLight ? "font-semibold text-slate-900" : "font-semibold text-slate-50"}
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={match.index} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }

  return nodes;
}

interface SoftMarkdownProps {
  text: string;
  msgId: string;
  theme: "light" | "dark";
  stream?: boolean;
  copiedId: string | null;
  onCopy: (content: string, id: string) => void;
  onLivePreview: (payload: { code: string; language: string }) => void;
  onPreviewImage: (url: string) => void;
  onStreamComplete?: () => void;
}

export const SoftMarkdown: React.FC<SoftMarkdownProps> = ({
  text,
  msgId,
  theme,
  stream = false,
  copiedId,
  onCopy,
  onLivePreview,
  onPreviewImage,
  onStreamComplete,
}) => {
  const isLight = theme === "light";
  const [visibleLength, setVisibleLength] = useState<number>(stream ? 0 : text.length);
  const isStreaming = stream && visibleLength < text.length;
  const completedRef = React.useRef(false);
  const onCompleteRef = React.useRef(onStreamComplete);
  onCompleteRef.current = onStreamComplete;

  useEffect(() => {
    if (!stream) {
      completedRef.current = false;
      setVisibleLength(text.length);
      return;
    }

    completedRef.current = false;
    setVisibleLength(0);

    // Smooth adaptive word-paced reveal (~0.5–1.6s total depending on response size)
    const step = Math.max(4, Math.ceil(text.length / 65));
    const timer = window.setInterval(() => {
      setVisibleLength((prev) => {
        const next = Math.min(text.length, prev + step);
        if (next >= text.length) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [text, stream]);

  useEffect(() => {
    if (stream && visibleLength >= text.length && !completedRef.current) {
      completedRef.current = true;
      onCompleteRef.current?.();
    }
  }, [stream, visibleLength, text.length]);

  const displayedText = isStreaming ? text.slice(0, visibleLength) : text;
  const parts = parseMarkdownAndCode(displayedText);

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.72] select-text">
      {parts.map((part, partIdx) => {
        if (part.type === "code") {
          const codeContent = part.content.trim();
          const codeCopyId = `${msgId}-code-${partIdx}`;
          const isCopied = copiedId === codeCopyId;

          return (
            <div
              key={partIdx}
              className={`my-4 rounded-2xl overflow-hidden font-mono text-[13px] border transition-colors ${
                isLight
                  ? "bg-[#f1f3f7] border-slate-900/[0.06]"
                  : "bg-[#0d1017] border-white/[0.07]"
              }`}
            >
              <div
                className={`px-4 py-2.5 flex items-center justify-between border-b ${
                  isLight
                    ? "bg-[#e9edf3] border-slate-900/[0.06] text-slate-600"
                    : "bg-[#141822] border-white/[0.06] text-slate-400"
                }`}
              >
                <span className="text-[11px] font-medium lowercase tracking-wide">
                  {part.language || "code"}
                </span>

                <div className="flex items-center gap-1.5 font-sans">
                  <button
                    onClick={() =>
                      onLivePreview({ code: codeContent, language: part.language || "html" })
                    }
                    className={`text-[11px] px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer font-medium active:scale-95 ${
                      isLight
                        ? "hover:bg-blue-600/10 text-blue-700"
                        : "hover:bg-blue-400/15 text-blue-300"
                    }`}
                    title="Yon panelda jonli ko'rish"
                  >
                    <PanelRight className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>

                  <button
                    onClick={() => onCopy(codeContent, codeCopyId)}
                    className={`text-[11px] px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer font-medium active:scale-95 ${
                      isLight
                        ? "hover:bg-slate-900/[0.06] text-slate-600"
                        : "hover:bg-white/[0.08] text-slate-300"
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">Nusxalandi</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Nusxa</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <pre
                className={`p-4 overflow-x-auto leading-relaxed max-h-[380px] soft-scroll select-text ${
                  isLight ? "text-slate-800" : "text-slate-200"
                }`}
              >
                <code>{codeContent}</code>
              </pre>
            </div>
          );
        }

        const lines = part.content.split("\n");
        return (
          <div key={partIdx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();

              if (!trimmed) {
                return <div key={lineIdx} className="h-1.5" />;
              }

              // Markdown image
              const imageMarkdownRegex = /!\[(.*?)\]\((.*?)\)/g;
              const imgMatches = [...line.matchAll(imageMarkdownRegex)];
              if (imgMatches.length > 0) {
                const exportSvgAsPng = (svgDataUrl: string) => {
                  const img = new Image();
                  img.crossOrigin = "anonymous";
                  img.onload = () => {
                    const width = img.naturalWidth > 0 ? img.naturalWidth * 2 : 1600;
                    const height = img.naturalHeight > 0 ? img.naturalHeight * 2 : 1200;
                    const canvas = document.createElement("canvas");
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return;
                    ctx.drawImage(img, 0, 0, width, height);
                    canvas.toBlob((blob) => {
                      if (!blob) return;
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "osonai-vektor.png";
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      setTimeout(() => URL.revokeObjectURL(url), 1500);
                    }, "image/png");
                  };
                  img.src = svgDataUrl;
                };

                return (
                  <div key={lineIdx} className="my-3">
                    {imgMatches.map((match, imgIdx) => {
                      const altText = match[1];
                      const imageUrl = match[2];
                      const isSvg = imageUrl.startsWith("data:image/svg+xml");

                      return (
                        <div
                          key={imgIdx}
                          className={`max-w-lg my-2 rounded-2xl overflow-hidden border shadow-[var(--shadow-card)] ${
                            isLight
                              ? "bg-white border-slate-900/[0.08]"
                              : "bg-[#141822] border-white/[0.09]"
                          }`}
                        >
                          <img
                            src={imageUrl}
                            alt={altText || "OsonAI Vektor"}
                            className={`w-full h-auto max-h-[420px] cursor-pointer transition-transform duration-300 hover:scale-[1.01] ${
                              isSvg ? "object-contain" : "object-cover"
                            }`}
                            onClick={() => onPreviewImage(imageUrl)}
                            referrerPolicy="no-referrer"
                          />
                          <div
                            className={`px-3 py-2 border-t flex items-center justify-between gap-2 ${
                              isLight
                                ? "bg-slate-50/80 border-slate-900/[0.06]"
                                : "bg-white/[0.03] border-white/[0.06]"
                            }`}
                          >
                            <span
                              className={`text-[12px] truncate ${
                                isLight ? "text-slate-500" : "text-slate-400"
                              }`}
                            >
                              {isSvg ? "Vektor grafik (SVG)" : altText || "Rasm"}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onPreviewImage(imageUrl)}
                                className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium flex items-center gap-1 transition cursor-pointer ${
                                  isLight
                                    ? "hover:bg-slate-200/70 text-slate-700"
                                    : "hover:bg-white/[0.09] text-slate-200"
                                }`}
                                title="Katta ko'rish"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Ko&apos;rish</span>
                              </button>

                              {isSvg ? (
                                <>
                                  <a
                                    href={imageUrl}
                                    download="osonai-vektor.svg"
                                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-medium flex items-center gap-1 transition cursor-pointer"
                                    title="SVG vektor faylni yuklab olish"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span>SVG</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => exportSvgAsPng(imageUrl)}
                                    className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium flex items-center gap-1 transition cursor-pointer ${
                                      isLight
                                        ? "bg-slate-900 hover:bg-slate-800 text-white"
                                        : "bg-slate-100 hover:bg-white text-slate-900"
                                    }`}
                                    title="Yuqori sifatli PNG yuklab olish"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span>PNG</span>
                                  </button>
                                </>
                              ) : (
                                <a
                                  href={imageUrl}
                                  download="osonai-image.jpg"
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[12px] font-medium flex items-center gap-1 transition cursor-pointer"
                                  title="Yuklab olish"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>Yuklab olish</span>
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              }

              // Headings
              if (trimmed.startsWith("### ")) {
                return (
                  <h4
                    key={lineIdx}
                    className={`text-[15px] font-semibold tracking-tight pt-2 ${
                      isLight ? "text-slate-900" : "text-slate-50"
                    }`}
                  >
                    {renderInline(trimmed.slice(4), isLight)}
                  </h4>
                );
              }
              if (trimmed.startsWith("## ")) {
                return (
                  <h3
                    key={lineIdx}
                    className={`text-[17px] font-semibold tracking-tight pt-3 ${
                      isLight ? "text-slate-900" : "text-slate-50"
                    }`}
                  >
                    {renderInline(trimmed.slice(3), isLight)}
                  </h3>
                );
              }
              if (trimmed.startsWith("# ")) {
                return (
                  <h2
                    key={lineIdx}
                    className={`text-[19px] font-bold tracking-tight pt-3 ${
                      isLight ? "text-slate-900" : "text-slate-50"
                    }`}
                  >
                    {renderInline(trimmed.slice(2), isLight)}
                  </h2>
                );
              }

              // Bullet list item
              if (/^[-*•]\s+/.test(trimmed)) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
                    <span
                      className={`mt-[10px] h-1.5 w-1.5 rounded-full shrink-0 ${
                        isLight ? "bg-slate-400" : "bg-slate-500"
                      }`}
                    />
                    <p className="flex-1">{renderInline(trimmed.replace(/^[-*•]\s+/, ""), isLight)}</p>
                  </div>
                );
              }

              // Numbered list item
              const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
              if (numMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
                    <span
                      className={`text-[14px] font-semibold tabular-nums shrink-0 min-w-[18px] ${
                        isLight ? "text-slate-500" : "text-slate-400"
                      }`}
                    >
                      {numMatch[1]}.
                    </span>
                    <p className="flex-1">{renderInline(numMatch[2], isLight)}</p>
                  </div>
                );
              }

              // Regular paragraph
              return (
                <p key={lineIdx} className="whitespace-pre-wrap break-words">
                  {renderInline(line, isLight)}
                  {isStreaming && partIdx === parts.length - 1 && lineIdx === lines.length - 1 && (
                    <span
                      className={`inline-block w-1.5 h-4 ml-1 align-middle rounded-full soft-caret ${
                        isLight ? "bg-blue-600" : "bg-blue-400"
                      }`}
                    />
                  )}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
