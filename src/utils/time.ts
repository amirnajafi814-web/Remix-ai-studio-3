import type { VideoSegment } from "../types/editor";
import { getSegmentEffectiveDuration } from "./speedRamp";

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);

  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function formatCompactClock(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const formatTime = formatCompactClock;

// Parses "01:23:45", "12:30", or plain seconds "90" into seconds
export function parseTimeInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/[۰-۹]/g, (d) =>
    String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))
  );
  if (!cleaned) return null;
  if (/^\d+(\.\d+)?$/.test(cleaned)) {
    return Math.max(0, Number(cleaned));
  }
  const parts = cleaned.split(":").map((p) => Number(p.trim()));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return null;
}

export function formatShortSec(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  if (safe >= 3600) {
    const h = Math.floor(safe / 3600);
    const m = Math.round((safe % 3600) / 60);
    return `${h} ساعت و ${m} دقیقه`;
  }
  if (safe >= 60) {
    const m = Math.floor(safe / 60);
    const s = Math.round(safe % 60);
    return s > 0 ? `${m} دقیقه و ${s} ثانیه` : `${m} دقیقه`;
  }
  return `${safe.toFixed(0)} ثانیه`;
}

export function getKeptDuration(segments: VideoSegment[]): number {
  return segments.reduce((sum, seg) => {
    if (!seg.keep) return sum;
    return sum + getSegmentEffectiveDuration(seg);
  }, 0);
}

export function getRemovedDuration(segments: VideoSegment[]): number {
  return segments.reduce((sum, seg) => {
    if (seg.keep) return sum;
    return sum + Math.max(0, seg.end - seg.start);
  }, 0);
}

export function findSegmentAtTime(
  segments: VideoSegment[],
  time: number
): VideoSegment | null {
  return (
    segments.find((s) => time >= s.start - 0.001 && time <= s.end + 0.001) ||
    segments[segments.length - 1] ||
    null
  );
}
