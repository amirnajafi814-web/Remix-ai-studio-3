import type { VideoSegment } from "../types/editor";
import { drawDemoSourceFrame } from "./demoCanvas";

export function createSegmentId(prefix = "seg"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function splitSegmentsAt(
  segments: VideoSegment[],
  splitTime: number
): VideoSegment[] {
  const next: VideoSegment[] = [];
  let changed = false;

  for (const seg of segments) {
    if (splitTime > seg.start + 0.2 && splitTime < seg.end - 0.2) {
      changed = true;
      const t = Number(splitTime.toFixed(2));
      next.push({
        ...seg,
        end: t,
      });
      next.push({
        ...seg,
        id: createSegmentId(),
        start: t,
        label: `${seg.label} (۲)`,
        transition: seg.transition === "cut" ? "zoom" : seg.transition,
      });
    } else {
      next.push(seg);
    }
  }

  return changed ? next : segments;
}

export function applyRangeAction(
  segments: VideoSegment[],
  fromSec: number,
  toSec: number,
  duration: number,
  mode: "remove" | "keep_only"
): VideoSegment[] {
  const start = Math.max(0, Math.min(duration, Math.min(fromSec, toSec)));
  const end = Math.max(0, Math.min(duration, Math.max(fromSec, toSec)));
  if (end - start < 0.15) return segments;

  // First split at both boundaries so range maps cleanly onto segments
  let updated = splitSegmentsAt(segments, start);
  updated = splitSegmentsAt(updated, end);

  const mapped = updated.map((seg) => {
    const mid = (seg.start + seg.end) / 2;
    const inside = mid >= start && mid <= end;
    if (mode === "remove") {
      return inside ? { ...seg, keep: false } : seg;
    } else {
      return { ...seg, keep: inside };
    }
  });

  // Never allow deleting 100% of timeline
  if (mapped.every((s) => !s.keep) && mapped.length > 0) {
    return segments;
  }

  return mapped;
}

export async function extractKeyframes(
  videoEl: HTMLVideoElement | null,
  isDemoMode: boolean,
  duration: number,
  count = 5
): Promise<Array<{ time: number; dataUrl: string }>> {
  const frames: Array<{ time: number; dataUrl: string }> = [];
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 270;
  const ctx = canvas.getContext("2d");
  if (!ctx) return frames;

  const times: number[] = [];
  for (let i = 0; i < count; i++) {
    times.push(Number(((duration * (i + 0.5)) / count).toFixed(2)));
  }

  if (isDemoMode || !videoEl || videoEl.readyState < 2) {
    for (const t of times) {
      drawDemoSourceFrame(ctx, canvas.width, canvas.height, t);
      frames.push({
        time: t,
        dataUrl: canvas.toDataURL("image/jpeg", 0.68),
      });
    }
    return frames;
  }

  const prevTime = videoEl.currentTime;
  const wasPaused = videoEl.paused;
  videoEl.pause();

  try {
    for (const t of times) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          videoEl.removeEventListener("seeked", onSeeked);
          resolve();
        }, 700);
        const onSeeked = () => {
          window.clearTimeout(timer);
          videoEl.removeEventListener("seeked", onSeeked);
          resolve();
        };
        videoEl.addEventListener("seeked", onSeeked);
        videoEl.currentTime = Math.max(0, Math.min(duration - 0.05, t));
      });
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      frames.push({
        time: t,
        dataUrl: canvas.toDataURL("image/jpeg", 0.62),
      });
    }
  } finally {
    videoEl.currentTime = prevTime;
    if (!wasPaused) {
      void videoEl.play().catch(() => {});
    }
  }

  return frames;
}
