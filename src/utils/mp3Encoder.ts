// Pure client-side WAV/PCM -> real MP3 encoder using @breezystack/lamejs (128 kbps)
import { Mp3Encoder } from "@breezystack/lamejs";

interface DecodedPcm {
  sampleRate: number;
  channels: 1 | 2;
  left: Int16Array;
  right?: Int16Array;
}

// @breezystack/lamejs@1.2.7 has a bundling bug where internal references to
// BitStream.EQ, BitStream.NEQ, and Lame.LAME_ID remain undeclared globals.
// Defining them safely on globalThis prevents strict-ESM ReferenceError crashes.
function ensureLameGlobals(): void {
  const g = globalThis as Record<string, unknown>;
  const eq = (a: number, b: number) =>
    Math.abs(a) > Math.abs(b)
      ? Math.abs(a - b) <= Math.abs(a) * 1e-6
      : Math.abs(a - b) <= Math.abs(b) * 1e-6;
  if (!g.BitStream) {
    g.BitStream = {
      EQ: eq,
      NEQ: (a: number, b: number) => !eq(a, b),
    };
  }
  if (!g.Lame) {
    g.Lame = {
      LAME_ID: -487877, // 0xFFF88E3B signed 32-bit
    };
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const raw = base64.includes(",") ? base64.split(",")[1] : base64;
  const clean = raw.replace(/\s+/g, "");
  const binary = window.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function floatToInt16(floatData: Float32Array): Int16Array {
  const out = new Int16Array(floatData.length);
  for (let i = 0; i < floatData.length; i++) {
    const s = Math.max(-1, Math.min(1, floatData[i]));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

function isRiffWave(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  return (
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "RIFF" &&
    String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === "WAVE"
  );
}

function parseWavPcm16(bytes: Uint8Array): DecodedPcm | null {
  if (bytes.byteLength < 44 || !isRiffWave(bytes)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyStart = offset + 8;

    if (chunkId === "fmt " && chunkSize >= 16 && bodyStart + 16 <= bytes.byteLength) {
      audioFormat = view.getUint16(bodyStart, true);
      numChannels = view.getUint16(bodyStart + 2, true);
      sampleRate = view.getUint32(bodyStart + 4, true);
      bitsPerSample = view.getUint16(bodyStart + 14, true);
    } else if (chunkId === "data") {
      dataOffset = bodyStart;
      dataSize = Math.min(chunkSize, bytes.byteLength - bodyStart);
      break;
    }

    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (
    audioFormat !== 1 ||
    bitsPerSample !== 16 ||
    (numChannels !== 1 && numChannels !== 2) ||
    sampleRate <= 0 ||
    dataOffset < 0 ||
    dataSize <= 0
  ) {
    return null;
  }

  const totalSamples = Math.floor(dataSize / 2 / numChannels);
  const left = new Int16Array(totalSamples);
  const right = numChannels === 2 ? new Int16Array(totalSamples) : undefined;

  let pos = dataOffset;
  for (let i = 0; i < totalSamples; i++) {
    left[i] = view.getInt16(pos, true);
    pos += 2;
    if (right) {
      right[i] = view.getInt16(pos, true);
      pos += 2;
    }
  }

  return {
    sampleRate,
    channels: numChannels === 2 ? 2 : 1,
    left,
    right,
  };
}

async function decodeWithAudioContext(bytes: Uint8Array): Promise<DecodedPcm> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const copy = bytes.slice().buffer;
    const buffer = await ctx.decodeAudioData(copy);
    const channels: 1 | 2 = buffer.numberOfChannels >= 2 ? 2 : 1;
    const left = floatToInt16(buffer.getChannelData(0));
    const right = channels === 2 ? floatToInt16(buffer.getChannelData(1)) : undefined;
    return {
      sampleRate: buffer.sampleRate,
      channels,
      left,
      right,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function base64ToAudioBlob(
  audioBase64: string,
  mimeType = "audio/wav"
): { blob: Blob; durationSec: number; ext: "wav" | "mp3" } {
  const bytes = base64ToUint8Array(audioBase64);
  const pcm = parseWavPcm16(bytes);
  const durationSec = pcm ? pcm.left.length / pcm.sampleRate : 0;
  const normalizedMime = mimeType.toLowerCase();
  const isMp3 = normalizedMime.includes("mpeg") || normalizedMime.includes("mp3");
  const blobType = isMp3 ? "audio/mpeg" : isRiffWave(bytes) ? "audio/wav" : mimeType || "audio/wav";
  return {
    blob: new Blob([bytes as BlobPart], { type: blobType }),
    durationSec,
    ext: isMp3 ? "mp3" : "wav",
  };
}

export async function encodeAudioBase64ToMp3(
  audioBase64: string,
  mimeType = "audio/wav",
  kbps = 128
): Promise<{ blob: Blob; durationSec: number }> {
  ensureLameGlobals();
  const bytes = base64ToUint8Array(audioBase64);

  let pcm: DecodedPcm | null = null;
  if (mimeType.includes("wav") || mimeType.includes("wave") || isRiffWave(bytes)) {
    pcm = parseWavPcm16(bytes);
  }
  if (!pcm && mimeType.includes("pcm")) {
    // Raw 16-bit little-endian mono PCM fallback (24kHz default)
    const rateMatch = mimeType.match(/rate=(\d+)/i);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const sampleCount = Math.floor(bytes.byteLength / 2);
    const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
    const left = new Int16Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      left[i] = view.getInt16(i * 2, true);
    }
    pcm = { sampleRate, channels: 1, left };
  }
  if (!pcm) {
    pcm = await decodeWithAudioContext(bytes);
  }

  const encoder = new Mp3Encoder(pcm.channels, pcm.sampleRate, kbps);
  const blockSize = 1152;
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < pcm.left.length; i += blockSize) {
    const leftChunk = pcm.left.subarray(i, i + blockSize);
    const mp3buf =
      pcm.channels === 2 && pcm.right
        ? encoder.encodeBuffer(leftChunk, pcm.right.subarray(i, i + blockSize))
        : encoder.encodeBuffer(leftChunk);
    if (mp3buf.length > 0) {
      chunks.push(new Uint8Array(mp3buf));
    }
  }

  const flushed = encoder.flush();
  if (flushed.length > 0) {
    chunks.push(new Uint8Array(flushed));
  }

  if (chunks.length === 0) {
    throw new Error("MP3 encoder returned empty audio buffer");
  }

  const blob = new Blob(chunks as BlobPart[], { type: "audio/mpeg" });
  const durationSec = pcm.left.length / pcm.sampleRate;
  return { blob, durationSec };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
