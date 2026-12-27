import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { WebSource } from "../db";

export interface ExportableMessage {
  role: "user" | "model";
  text: string;
  timestamp: string | Date;
  sources?: WebSource[];
}

function slugifyFilename(title: string): string {
  const cleaned = (title || "osonai-suhbat")
    .toLowerCase()
    .replace(/['‘’ʻ`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "osonai-suhbat";
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 12000);
}

function formatDateUz(input: string | Date): string {
  try {
    const d = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("uz-UZ", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function exportChatAsMarkdown(title: string, messages: ExportableMessage[]): void {
  const lines: string[] = [
    `# ${title || "OsonAI suhbat"}`,
    "",
    `_Eksport qilingan sana: ${formatDateUz(new Date())}_`,
    "",
    "---",
    "",
  ];

  for (const msg of messages) {
    const speaker = msg.role === "user" ? "Siz" : "OsonAI";
    const time = formatDateUz(msg.timestamp);
    lines.push(`### ${speaker}${time ? ` · ${time}` : ""}`);
    lines.push("");
    lines.push(msg.text || "");
    if (msg.sources && msg.sources.length > 0) {
      lines.push("");
      lines.push("**Manbalar:**");
      for (const s of msg.sources) {
        lines.push(`- [${s.title || s.url}](${s.url})`);
      }
    }
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  triggerDownload(blob, `${slugifyFilename(title)}.md`);
}

export function exportChatAsText(title: string, messages: ExportableMessage[]): void {
  const lines: string[] = [
    title || "OsonAI suhbat",
    "=".repeat(Math.min(48, Math.max(12, (title || "OsonAI suhbat").length))),
    `Sana: ${formatDateUz(new Date())}`,
    "",
  ];

  for (const msg of messages) {
    const speaker = msg.role === "user" ? "SIZ" : "OSONAI";
    const time = formatDateUz(msg.timestamp);
    const plainText = (msg.text || "")
      .replace(/!\[[^\]]*\]\(data:[^)]+\)/g, "[Tasvir]")
      .replace(/\*\*/g, "")
      .replace(/__/g, "");
    lines.push(`[${speaker}${time ? ` | ${time}` : ""}]`);
    lines.push(plainText);
    if (msg.sources && msg.sources.length > 0) {
      lines.push("Manbalar:");
      for (const s of msg.sources) {
        lines.push(`  - ${s.title ? `${s.title}: ` : ""}${s.url}`);
      }
    }
    lines.push("");
    lines.push("----------------------------------------");
    lines.push("");
  }

  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  triggerDownload(blob, `${slugifyFilename(title)}.txt`);
}

// Convert non-WinAnsi characters so StandardFonts.Helvetica in pdf-lib never throws
function toPdfSafeText(input: string): string {
  const normalized = (input || "")
    .replace(/!\[[^\]]*\]\(data:[^)]+\)/g, "[Tasvir]")
    .replace(/[\u2018\u2019\u02BB\u02BC`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
  return normalized;
}

function wrapText(text: string, maxChars: number): string[] {
  const out: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) {
      out.push("");
      continue;
    }
    let remaining = rawLine;
    while (remaining.length > maxChars) {
      let breakAt = remaining.lastIndexOf(" ", maxChars);
      if (breakAt < Math.floor(maxChars * 0.45)) breakAt = maxChars;
      out.push(remaining.slice(0, breakAt).trimEnd());
      remaining = remaining.slice(breakAt).trimStart();
    }
    out.push(remaining);
  }
  return out;
}

export async function exportChatAsPdf(title: string, messages: ExportableMessage[]): Promise<void> {
  const pdfDoc = await PDFDocument.create();
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 46;
  const contentWidth = pageWidth - margin * 2;
  const lineHeight = 14.5;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  // Header
  const safeTitle = toPdfSafeText(title || "OsonAI suhbat");
  page.drawText(safeTitle.slice(0, 80), {
    x: margin,
    y: y - 18,
    size: 17,
    font: boldFont,
    color: rgb(0.08, 0.12, 0.2),
  });
  y -= 28;

  const dateLine = toPdfSafeText(`OsonAI · ${formatDateUz(new Date())}`);
  page.drawText(dateLine, {
    x: margin,
    y: y - 10,
    size: 9.5,
    font: regularFont,
    color: rgb(0.42, 0.47, 0.55),
  });
  y -= 20;

  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 0.75,
    color: rgb(0.82, 0.85, 0.9),
  });
  y -= 18;

  for (const msg of messages) {
    ensureSpace(44);
    const speaker = msg.role === "user" ? "Siz" : "OsonAI";
    const speakerColor = msg.role === "user" ? rgb(0.15, 0.39, 0.92) : rgb(0.08, 0.12, 0.2);
    const timeStr = toPdfSafeText(formatDateUz(msg.timestamp));
    page.drawText(timeStr ? `${speaker}  ·  ${timeStr}` : speaker, {
      x: margin,
      y: y - 11,
      size: 10.5,
      font: boldFont,
      color: speakerColor,
    });
    y -= 20;

    const cleanBody = toPdfSafeText(
      (msg.text || "").replace(/\*\*/g, "").replace(/```[a-zA-Z0-9_-]*/g, "").replace(/```/g, "")
    );
    const wrapped = wrapText(cleanBody, 84);
    for (const line of wrapped) {
      ensureSpace(lineHeight + 2);
      if (line.length > 0) {
        page.drawText(line, {
          x: margin,
          y: y - 10,
          size: 9.8,
          font: regularFont,
          color: rgb(0.18, 0.22, 0.28),
          maxWidth: contentWidth,
        });
      }
      y -= lineHeight;
    }

    if (msg.sources && msg.sources.length > 0) {
      ensureSpace(24);
      y -= 4;
      page.drawText("Manbalar:", {
        x: margin,
        y: y - 9,
        size: 9,
        font: boldFont,
        color: rgb(0.35, 0.4, 0.48),
      });
      y -= 14;
      for (const s of msg.sources) {
        ensureSpace(14);
        const srcLine = toPdfSafeText(`- ${(s.title ? `${s.title}: ` : "")}${s.url}`).slice(0, 96);
        page.drawText(srcLine, {
          x: margin + 6,
          y: y - 9,
          size: 8.5,
          font: regularFont,
          color: rgb(0.15, 0.39, 0.92),
        });
        y -= 12.5;
      }
    }

    y -= 14;
  }

  const pdfBytes = await pdfDoc.save();
  const safeArray = new Uint8Array(pdfBytes.length);
  safeArray.set(pdfBytes);
  const blob = new Blob([safeArray], { type: "application/pdf" });
  triggerDownload(blob, `${slugifyFilename(title)}.pdf`);
}
