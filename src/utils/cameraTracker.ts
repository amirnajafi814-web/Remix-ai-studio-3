import type {
  CameraTrackingConfig,
  CameraTrackKeyframe,
  ChannelModeId,
  VideoSegment,
} from "../types/editor";
import { drawDemoSourceFrame } from "./demoCanvas";

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0.5;
  return Math.max(0, Math.min(1, v));
}

export function createDefaultCameraTrack(): CameraTrackingConfig {
  return {
    enabled: false,
    mode: "follow_subject",
    targetX: 0.5,
    targetY: 0.45,
    zoom: 1.25,
    smoothing: 0.65,
    keyframes: [],
  };
}

/**
 * Converts RGBA ImageData bytes to a compact 8-bit grayscale buffer for fast
 * mobile-friendly block-matching motion tracking.
 */
export function rgbaToGrayscale(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = Math.round(rgba[p] * 0.299 + rgba[p + 1] * 0.587 + rgba[p + 2] * 0.114);
  }
  return out;
}

/**
 * Real block-matching template tracker (SAD) over grayscale frames.
 * Finds where the subject patch at (prevX, prevY) moved in the next frame.
 */
export function trackTemplateInGrayscale(
  prevGray: Uint8Array,
  currGray: Uint8Array,
  width: number,
  height: number,
  prevX: number,
  prevY: number,
  patchRadius = 8,
  searchRadius = 18
): { x: number; y: number; confidence: number } {
  const cx = Math.max(patchRadius, Math.min(width - patchRadius - 1, Math.round(prevX)));
  const cy = Math.max(patchRadius, Math.min(height - patchRadius - 1, Math.round(prevY)));

  const minDx = Math.max(patchRadius - cx, -searchRadius);
  const maxDx = Math.min(width - patchRadius - 1 - cx, searchRadius);
  const minDy = Math.max(patchRadius - cy, -searchRadius);
  const maxDy = Math.min(height - patchRadius - 1 - cy, searchRadius);

  let bestScore = Number.POSITIVE_INFINITY;
  let bestDx = 0;
  let bestDy = 0;
  let samples = 0;

  // Step by 2 pixels for fast tracking on Redmi Note 14 / mid-range CPUs
  for (let dy = minDy; dy <= maxDy; dy += 2) {
    for (let dx = minDx; dx <= maxDx; dx += 2) {
      let sad = 0;
      let count = 0;
      for (let py = -patchRadius; py <= patchRadius; py += 2) {
        const prevRow = (cy + py) * width;
        const currRow = (cy + py + dy) * width;
        for (let px = -patchRadius; px <= patchRadius; px += 2) {
          const diff = prevGray[prevRow + cx + px] - currGray[currRow + cx + px + dx];
          sad += diff < 0 ? -diff : diff;
          count++;
        }
      }
      // Small center bias prevents drifting into flat backgrounds on ties
      const avgDiff = sad / Math.max(1, count) + (Math.abs(dx) + Math.abs(dy)) * 0.04;
      if (avgDiff < bestScore) {
        bestScore = avgDiff;
        bestDx = dx;
        bestDy = dy;
      }
      samples++;
    }
  }

  const confidence = samples > 0 ? Math.max(0, Math.min(1, 1 - bestScore / 85)) : 0;
  return {
    x: cx + bestDx,
    y: cy + bestDy,
    confidence,
  };
}

/**
 * Exponential bidirectional smoothing to remove handheld jitter from keyframes.
 */
export function smoothTrackKeyframes(
  keyframes: CameraTrackKeyframe[],
  smoothing = 0.65
): CameraTrackKeyframe[] {
  if (keyframes.length <= 2) return keyframes.map((k) => ({ ...k }));
  const alpha = Math.max(0.12, Math.min(0.95, 1 - Math.max(0, Math.min(0.95, smoothing)) * 0.85));

  const forward: CameraTrackKeyframe[] = [{ ...keyframes[0] }];
  for (let i = 1; i < keyframes.length; i++) {
    const prev = forward[i - 1];
    const curr = keyframes[i];
    forward.push({
      time: curr.time,
      x: prev.x + (curr.x - prev.x) * alpha,
      y: prev.y + (curr.y - prev.y) * alpha,
      zoom: prev.zoom + (curr.zoom - prev.zoom) * alpha,
    });
  }

  const result = forward.map((k) => ({ ...k }));
  for (let i = result.length - 2; i >= 0; i--) {
    const next = result[i + 1];
    const curr = result[i];
    result[i] = {
      time: curr.time,
      x: clamp01(curr.x + (next.x - curr.x) * (1 - alpha) * 0.5),
      y: clamp01(curr.y + (next.y - curr.y) * (1 - alpha) * 0.5),
      zoom: Math.max(1, Math.min(2.4, curr.zoom + (next.zoom - curr.zoom) * (1 - alpha) * 0.5)),
    };
  }
  return result;
}

/**
 * Linearly interpolates the camera tracking focal point at any source timestamp.
 */
export function sampleCameraTrack(
  track: CameraTrackingConfig | undefined,
  sourceTime: number
): { x: number; y: number; zoom: number } | null {
  if (!track || !track.enabled) return null;
  const kfs = track.keyframes;
  if (!kfs || kfs.length === 0) {
    return {
      x: clamp01(track.targetX),
      y: clamp01(track.targetY),
      zoom: Math.max(1, Math.min(2.4, track.zoom || 1.2)),
    };
  }
  if (sourceTime <= kfs[0].time) {
    return { x: kfs[0].x, y: kfs[0].y, zoom: kfs[0].zoom };
  }
  const last = kfs[kfs.length - 1];
  if (sourceTime >= last.time) {
    return { x: last.x, y: last.y, zoom: last.zoom };
  }
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (sourceTime >= a.time && sourceTime <= b.time) {
      const span = Math.max(1e-5, b.time - a.time);
      const t = (sourceTime - a.time) / span;
      // Smoothstep easing for cinematic camera pan
      const s = t * t * (3 - 2 * t);
      return {
        x: a.x + (b.x - a.x) * s,
        y: a.y + (b.y - a.y) * s,
        zoom: a.zoom + (b.zoom - a.zoom) * s,
      };
    }
  }
  return { x: last.x, y: last.y, zoom: last.zoom };
}

/**
 * Converts a normalized camera track point (x, y, zoom) into safe canvas draw
 * scale and clamped pixel translation so black edges never appear!
 */
export function computeTrackTransform(
  track: CameraTrackingConfig | undefined,
  sourceTime: number,
  width: number,
  height: number,
  baseScale = 1
): { scale: number; tx: number; ty: number } {
  const sample = sampleCameraTrack(track, sourceTime);
  if (!sample) return { scale: baseScale, tx: 0, ty: 0 };

  const modeZoomBoost =
    track?.mode === "lock_zoom"
      ? 1.15
      : track?.mode === "auto_reframe"
      ? 1.08
      : 1.0;

  const finalScale = Math.max(1.02, Math.min(2.6, baseScale * sample.zoom * modeZoomBoost));
  const maxShiftX = ((finalScale - 1) * width) / 2;
  const maxShiftY = ((finalScale - 1) * height) / 2;

  const rawTx = (0.5 - sample.x) * width * finalScale;
  const rawTy = (0.5 - sample.y) * height * finalScale;

  return {
    scale: finalScale,
    tx: Math.max(-maxShiftX, Math.min(maxShiftX, rawTx)),
    ty: Math.max(-maxShiftY, Math.min(maxShiftY, rawTy)),
  };
}

/**
 * Analyzes real pixel frames across a segment on a lightweight 160×90 buffer
 * to generate smooth camera-tracking keyframes directly in the browser.
 */
export async function analyzeVideoCameraTrack(params: {
  segment: VideoSegment;
  videoEl: HTMLVideoElement | null;
  isDemoMode: boolean;
  channelMode: ChannelModeId;
  config: CameraTrackingConfig;
  sampleIntervalSec?: number;
  maxSamples?: number;
  onProgress?: (pct: number) => void;
}): Promise<CameraTrackKeyframe[]> {
  const { segment, videoEl, isDemoMode, channelMode, config, onProgress } = params;
  const w = 160;
  const h = 90;
  const probeCanvas = document.createElement("canvas");
  probeCanvas.width = w;
  probeCanvas.height = h;
  const ctx = probeCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  const duration = Math.max(0.4, segment.end - segment.start);
  const maxSamples = params.maxSamples ?? 28;
  const step = Math.max(params.sampleIntervalSec ?? 0.35, duration / maxSamples);
  const times: number[] = [];
  for (let t = segment.start; t <= segment.end; t += step) {
    times.push(Number(Math.min(segment.end, t).toFixed(3)));
  }
  if (times[times.length - 1] < segment.end - 0.05) {
    times.push(segment.end);
  }

  let curX = clamp01(config.targetX) * w;
  let curY = clamp01(config.targetY) * h;
  let prevGray: Uint8Array | null = null;
  const rawKeyframes: CameraTrackKeyframe[] = [];

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (!isDemoMode && videoEl && videoEl.readyState >= 1) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          videoEl.removeEventListener("seeked", done);
          resolve();
        }, 1200);
        const done = () => {
          window.clearTimeout(timer);
          videoEl.removeEventListener("seeked", done);
          resolve();
        };
        if (Math.abs(videoEl.currentTime - t) < 0.02) {
          window.clearTimeout(timer);
          resolve();
          return;
        }
        videoEl.addEventListener("seeked", done);
        videoEl.currentTime = Math.max(0, Math.min(Math.max(0, (videoEl.duration || t) - 0.02), t));
      });
      ctx.drawImage(videoEl, 0, 0, w, h);
    } else {
      drawDemoSourceFrame(ctx, w, h, t, channelMode);
    }

    const img = ctx.getImageData(0, 0, w, h);
    const gray = rgbaToGrayscale(img.data, w, h);

    if (prevGray) {
      const tracked = trackTemplateInGrayscale(prevGray, gray, w, h, curX, curY, 7, 16);
      // Only follow when confidence is reasonable so blank walls don't pull the frame
      if (tracked.confidence >= 0.25) {
        const blend = Math.max(0.35, tracked.confidence);
        curX = curX + (tracked.x - curX) * blend;
        curY = curY + (tracked.y - curY) * blend;
      }
    }

    rawKeyframes.push({
      time: t,
      x: clamp01(curX / w),
      y: clamp01(curY / h),
      zoom: Math.max(1.05, Math.min(2.2, config.zoom || 1.25)),
    });
    prevGray = gray;
    onProgress?.(Math.round(((i + 1) / times.length) * 100));
    await new Promise<void>((r) => window.setTimeout(r, 0));
  }

  return smoothTrackKeyframes(rawKeyframes, config.smoothing);
}
