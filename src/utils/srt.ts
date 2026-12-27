import type { TextOverlay, TextStyleId } from "../types/editor";

function toSrtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(Math.min(999, ms)).padStart(3, "0")}`;
}

function parseSrtTime(str: string): number {
  const m = str.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  if (!m) return 0;
  return (
    Number(m[1]) * 3600 +
    Number(m[2]) * 60 +
    Number(m[3]) +
    Number(m[4].padEnd(3, "0").slice(0, 3)) / 1000
  );
}

export function exportOverlaysToSrt(overlays: TextOverlay[]): string {
  const sorted = [...overlays].sort((a, b) => a.start - b.start);
  return sorted
    .map(
      (item, idx) =>
        `${idx + 1}\n${toSrtTime(item.start)} --> ${toSrtTime(item.end)}\n${item.text}\n`
    )
    .join("\n");
}

export function downloadSrtFile(overlays: TextOverlay[], filename = "subtitles.srt") {
  const content = "\uFEFF" + exportOverlaysToSrt(overlays);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseSrtToOverlays(
  srtText: string,
  duration: number,
  style: TextStyleId = "subtitle"
): TextOverlay[] {
  const clean = srtText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").trim();
  if (!clean) return [];

  const blocks = clean.split(/\n{2,}/);
  const out: TextOverlay[] = [];

  blocks.forEach((block, idx) => {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx === -1) return;
    const [startRaw, endRaw] = lines[timeLineIdx].split("-->");
    const start = Math.max(0, Math.min(duration - 0.2, parseSrtTime(startRaw)));
    const end = Math.max(
      start + 0.4,
      Math.min(duration, parseSrtTime(endRaw || ""))
    );
    const text = lines
      .slice(timeLineIdx + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (!text) return;

    out.push({
      id: `srt-${Date.now()}-${idx}`,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      text: text.slice(0, 120),
      style,
      x: 0.5,
      y: style === "bold_pop" ? 0.78 : 0.85,
      scale: style === "bold_pop" ? 1.05 : 1,
    });
  });

  return out;
}

// Encodes AudioBuffer channel data to compact 16kHz mono WAV base64 for server-side transcription
export async function extractAudioWavBase64(file: File, maxSeconds = 90): Promise<{
  base64: string;
  mimeType: string;
  durationSec: number;
}> {
  const arrayBuf = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const targetRate = 16000;
    const actualDuration = Math.min(decoded.duration, maxSeconds);
    const frameCount = Math.max(1, Math.floor(actualDuration * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0, 0, actualDuration);
    const rendered = await offline.startRendering();
    const samples = rendered.getChannelData(0);

    // Build 16-bit PCM WAV
    const wavBuffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(wavBuffer);
    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const clamped = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      offset += 2;
    }

    const bytes = new Uint8Array(wavBuffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return {
      base64: btoa(binary),
      mimeType: "audio/wav",
      durationSec: decoded.duration,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
