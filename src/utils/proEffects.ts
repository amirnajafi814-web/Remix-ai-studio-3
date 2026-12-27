import type {
  ChromaKeyConfig,
  ClipCrop,
  ColorAdjustments,
  MaskConfig,
  VideoSegment,
} from "../types/editor";
import { getOrderedSegments } from "./exportPlanner";
import { createSegmentId } from "./timelineOps";

export const DEFAULT_COLOR_ADJUSTMENTS: Required<ColorAdjustments> = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  sharpen: 0,
  blur: 0,
  vignette: 0,
};

export const DEFAULT_CLIP_CROP: ClipCrop = {
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function hasColorAdjustments(color?: ColorAdjustments): boolean {
  if (!color) return false;
  return Boolean(
    color.brightness ||
      color.contrast ||
      color.saturation ||
      color.exposure ||
      color.temperature ||
      color.tint ||
      color.highlights ||
      color.shadows ||
      color.sharpen ||
      color.blur ||
      color.vignette
  );
}

/**
 * Builds a CSS filter string for fast GPU-accelerated color grading in canvas rendering.
 * Keeps values bounded so extreme sliders never blank out the video frame.
 */
export function buildColorFilterCss(color?: ColorAdjustments): string {
  if (!color) return "";
  const parts: string[] = [];
  const brightness = clamp(1 + ((color.brightness || 0) + (color.exposure || 0) * 0.75) / 100, 0.2, 2.5);
  const contrast = clamp(1 + ((color.contrast || 0) + (color.highlights || 0) * 0.15 - (color.shadows || 0) * 0.15) / 100, 0.2, 2.5);
  const saturate = clamp(1 + (color.saturation || 0) / 100, 0, 3);
  const blur = clamp(color.blur || 0, 0, 24);

  if (Math.abs(brightness - 1) > 0.005) parts.push(`brightness(${brightness.toFixed(3)})`);
  if (Math.abs(contrast - 1) > 0.005) parts.push(`contrast(${contrast.toFixed(3)})`);
  if (Math.abs(saturate - 1) > 0.005) parts.push(`saturate(${saturate.toFixed(3)})`);
  if (blur > 0.05) parts.push(`blur(${blur.toFixed(1)}px)`);
  if ((color.temperature || 0) > 10) {
    parts.push(`sepia(${clamp(((color.temperature || 0) / 100) * 0.28, 0, 0.28).toFixed(3)})`);
  }
  return parts.join(" ");
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || "#00ff00").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return { r: 0, g: 255, b: 0 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Applies pixel-level chroma key removal directly onto RGBA image data.
 * Uses Euclidean RGB distance with smooth ramp + optional green/blue spill suppression.
 */
export function applyChromaKeyToImageData(
  data: Uint8ClampedArray,
  config: ChromaKeyConfig
): void {
  if (!config.enabled) return;
  const key = hexToRgb(config.colorHex || "#00ff00");
  const maxDist = Math.sqrt(255 * 255 * 3);
  const sim = clamp(config.similarity, 0.02, 0.85) * maxDist;
  const smooth = Math.max(1, clamp(config.smoothness, 0.01, 0.5) * maxDist);
  const spill = Boolean(config.spillSuppress);
  const isGreenKey = key.g > key.r + 30 && key.g > key.b + 30;
  const isBlueKey = key.b > key.r + 30 && key.b > key.g + 30;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const dr = r - key.r;
    const dg = g - key.g;
    const db = b - key.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    if (dist <= sim) {
      data[i + 3] = 0;
    } else if (dist < sim + smooth) {
      const alphaFactor = (dist - sim) / smooth;
      data[i + 3] = Math.round(data[i + 3] * clamp(alphaFactor, 0, 1));
      if (spill) {
        if (isGreenKey && g > Math.max(r, b)) {
          data[i + 1] = Math.round((r + b) * 0.5 + (g - (r + b) * 0.5) * alphaFactor);
        } else if (isBlueKey && b > Math.max(r, g)) {
          data[i + 2] = Math.round((r + g) * 0.5 + (b - (r + g) * 0.5) * alphaFactor);
        }
      }
    } else if (spill) {
      if (isGreenKey && g > Math.max(r, b) * 1.1) {
        data[i + 1] = Math.round((g + Math.max(r, b)) * 0.5);
      } else if (isBlueKey && b > Math.max(r, g) * 1.1) {
        data[i + 2] = Math.round((b + Math.max(r, g)) * 0.5);
      }
    }
  }
}

/**
 * Lightweight 3x3 unsharp kernel for canvas pixel sharpening.
 * Mutates a copy buffer safely without allocating extra state per pixel.
 */
export function applySharpenToImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount01: number
): void {
  const k = clamp(amount01, 0, 1) * 0.85;
  if (k <= 0.01 || width < 3 || height < 3) return;
  const copy = new Uint8ClampedArray(data);
  const centerWeight = 1 + 4 * k;
  const sideWeight = -k;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      const top = idx - width * 4;
      const bot = idx + width * 4;
      const left = idx - 4;
      const right = idx + 4;
      for (let c = 0; c < 3; c++) {
        const val =
          copy[idx + c] * centerWeight +
          (copy[top + c] + copy[bot + c] + copy[left + c] + copy[right + c]) * sideWeight;
        data[idx + c] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
      }
    }
  }
}

/**
 * Fast per-pixel highlights / shadows lift & recovery adjustment.
 */
export function applyToneRecoveryToImageData(
  data: Uint8ClampedArray,
  highlights: number,
  shadows: number
): void {
  if (Math.abs(highlights) < 1 && Math.abs(shadows) < 1) return;
  const hFactor = clamp(highlights, -100, 100) / 100;
  const sFactor = clamp(shadows, -100, 100) / 100;

  for (let i = 0; i < data.length; i += 4) {
    const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
    // Smooth masks: shadows strongest near 0, highlights strongest near 1
    const shadowMask = (1 - lum) * (1 - lum);
    const highlightMask = lum * lum;
    const delta = (sFactor * shadowMask + hFactor * highlightMask) * 65;
    data[i] = clamp(Math.round(data[i] + delta), 0, 255);
    data[i + 1] = clamp(Math.round(data[i + 1] + delta), 0, 255);
    data[i + 2] = clamp(Math.round(data[i + 2] + delta), 0, 255);
  }
}

export function computeClipCropRect(
  srcWidth: number,
  srcHeight: number,
  crop?: ClipCrop
): { sx: number; sy: number; sw: number; sh: number } {
  const top = clamp(crop?.top ?? 0, 0, 0.45);
  const right = clamp(crop?.right ?? 0, 0, 0.45);
  const bottom = clamp(crop?.bottom ?? 0, 0, 0.45);
  const left = clamp(crop?.left ?? 0, 0, 0.45);

  const sx = Math.round(srcWidth * left);
  const sy = Math.round(srcHeight * top);
  const sw = Math.max(1, Math.round(srcWidth * Math.max(0.1, 1 - left - right)));
  const sh = Math.max(1, Math.round(srcHeight * Math.max(0.1, 1 - top - bottom)));
  return { sx, sy, sw, sh };
}

export function traceMaskPath(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mask: MaskConfig
): void {
  const cx = w * clamp(mask.x ?? 0.5, 0.05, 0.95);
  const cy = h * clamp(mask.y ?? 0.5, 0.05, 0.95);
  const s = clamp(mask.scale ?? 0.75, 0.15, 1.8);
  const minDim = Math.min(w, h);

  ctx.beginPath();
  if (mask.invert) {
    // Outer rectangle for evenodd inverse clipping
    ctx.rect(0, 0, w, h);
  }

  switch (mask.shape) {
    case "circle": {
      const r = minDim * 0.45 * s;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      break;
    }
    case "ellipse": {
      const rx = w * 0.42 * s;
      const ry = h * 0.42 * s;
      ctx.moveTo(cx + rx, cy);
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      break;
    }
    case "rect": {
      const rw = w * 0.8 * s;
      const rh = h * 0.8 * s;
      ctx.rect(cx - rw / 2, cy - rh / 2, rw, rh);
      break;
    }
    case "rounded_rect": {
      const rw = w * 0.82 * s;
      const rh = h * 0.82 * s;
      const rad = Math.min(rw, rh) * 0.16;
      ctx.roundRect(cx - rw / 2, cy - rh / 2, rw, rh, rad);
      break;
    }
    case "heart": {
      const hr = minDim * 0.42 * s;
      ctx.moveTo(cx, cy + hr * 0.78);
      ctx.bezierCurveTo(cx - hr * 1.15, cy + hr * 0.1, cx - hr * 0.95, cy - hr * 0.82, cx, cy - hr * 0.25);
      ctx.bezierCurveTo(cx + hr * 0.95, cy - hr * 0.82, cx + hr * 1.15, cy + hr * 0.1, cx, cy + hr * 0.78);
      ctx.closePath();
      break;
    }
    case "split_h": {
      const hh = h * 0.5 * clamp(s, 0.2, 1.5);
      ctx.rect(0, cy - hh / 2, w, hh);
      break;
    }
    case "split_v": {
      const ww = w * 0.5 * clamp(s, 0.2, 1.5);
      ctx.rect(cx - ww / 2, 0, ww, h);
      break;
    }
    default:
      ctx.rect(0, 0, w, h);
  }
}

/**
 * Deterministic low-frequency damping offset used by digital software stabilization.
 * Always pairs with a safety zoom margin so edges stay covered.
 */
export function computeStabilizationTransform(
  timeSec: number,
  strength: number,
  cropMargin: number
): { dx: number; dy: number; rotRad: number; scale: number } {
  const s = clamp(strength, 0, 1);
  if (s <= 0.01) return { dx: 0, dy: 0, rotRad: 0, scale: 1 };
  // Mild counter-sway smoothing simulation (normalized fractions of frame width/height)
  const dx = Math.sin(timeSec * 1.7) * 0.008 * s + Math.cos(timeSec * 3.1) * 0.003 * s;
  const dy = Math.cos(timeSec * 1.3) * 0.006 * s + Math.sin(timeSec * 2.7) * 0.002 * s;
  const rotRad = Math.sin(timeSec * 1.1) * 0.008 * s;
  const scale = clamp(cropMargin || 1.06, 1.02, 1.25);
  return { dx, dy, rotRad, scale };
}

/**
 * Computes effective gain multiplier for a background audio clip when ducking is active
 * and any kept main/voice segment is currently playing at `outTime`.
 */
export function computeDuckingMultiplier(
  activeRanges: Array<{ start: number; end: number }>,
  timeSec: number,
  duckingAmount: number,
  rampSec = 0.2
): number {
  const amt = clamp(duckingAmount, 0, 0.92);
  if (amt <= 0.01 || activeRanges.length === 0) return 1;
  let maxDepth = 0;
  for (const r of activeRanges) {
    if (timeSec >= r.start - rampSec && timeSec <= r.end + rampSec) {
      if (timeSec >= r.start && timeSec <= r.end) {
        maxDepth = Math.max(maxDepth, 1);
      } else if (timeSec < r.start) {
        maxDepth = Math.max(maxDepth, (timeSec - (r.start - rampSec)) / rampSec);
      } else {
        maxDepth = Math.max(maxDepth, (r.end + rampSec - timeSec) / rampSec);
      }
    }
  }
  return 1 - amt * clamp(maxDepth, 0, 1);
}

/**
 * Duplicates a segment right after itself in explicit playback order.
 */
export function duplicateSegment(
  segments: VideoSegment[],
  segmentId: string
): { segments: VideoSegment[]; newId: string | null } {
  const ordered = getOrderedSegments(segments);
  const idx = ordered.findIndex((s) => s.id === segmentId);
  if (idx === -1) return { segments, newId: null };
  const target = ordered[idx];
  const newId = createSegmentId("seg-dup");
  const clone: VideoSegment = {
    ...target,
    id: newId,
    label: `${target.label} (کپی)`,
    protected: false,
    color: target.color ? { ...target.color } : undefined,
    crop: target.crop ? { ...target.crop } : undefined,
    mask: target.mask ? { ...target.mask } : undefined,
    chromaKey: target.chromaKey ? { ...target.chromaKey } : undefined,
    stabilization: target.stabilization ? { ...target.stabilization } : undefined,
    audioFx: target.audioFx ? { ...target.audioFx } : undefined,
  };
  const next = [...ordered];
  next.splice(idx + 1, 0, clone);
  return {
    segments: next.map((s, order) => ({ ...s, order })),
    newId,
  };
}

/**
 * Permanently removes a segment and compacts playback order (ripple delete).
 * Refuses to delete if it's the last remaining kept segment.
 */
export function rippleDeleteSegment(
  segments: VideoSegment[],
  segmentId: string
): { segments: VideoSegment[]; removed: boolean } {
  const ordered = getOrderedSegments(segments);
  const target = ordered.find((s) => s.id === segmentId);
  if (!target) return { segments, removed: false };
  const remaining = ordered.filter((s) => s.id !== segmentId);
  if (remaining.length === 0 || remaining.every((s) => !s.keep)) {
    return { segments, removed: false };
  }
  return {
    segments: remaining.map((s, order) => ({ ...s, order })),
    removed: true,
  };
}

/**
 * Toggles freeze-frame mode on a segment anchored to `freezeAtSec` (clamped inside the segment).
 */
export function toggleFreezeFrameSegment(
  segments: VideoSegment[],
  segmentId: string,
  freezeAtSec?: number
): VideoSegment[] {
  return segments.map((s) => {
    if (s.id !== segmentId) return s;
    const nextFreeze = !s.freezeFrame;
    const anchor =
      typeof freezeAtSec === "number" && Number.isFinite(freezeAtSec)
        ? clamp(freezeAtSec, s.start, s.end)
        : (s.start + s.end) / 2;
    return {
      ...s,
      freezeFrame: nextFreeze,
      freezeAt: nextFreeze ? Number(anchor.toFixed(2)) : s.freezeAt,
    };
  });
}

/**
 * Toggles reverse playback on a segment.
 */
export function toggleReverseSegment(
  segments: VideoSegment[],
  segmentId: string
): VideoSegment[] {
  return segments.map((s) => (s.id === segmentId ? { ...s, reversed: !s.reversed } : s));
}

/**
 * Splits a clip cleanly for text typewriter / word-by-word reveal animations.
 */
export function revealTextByMode(
  text: string,
  progress01: number,
  mode: "typewriter" | "word_by_word" | "full"
): string {
  if (!text) return "";
  const p = clamp(progress01, 0, 1);
  if (mode === "full" || p >= 0.999) return text;
  if (mode === "typewriter") {
    const chars = Array.from(text);
    const count = Math.max(1, Math.ceil(chars.length * p));
    return chars.slice(0, count).join("");
  }
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return text;
  const count = Math.max(1, Math.ceil(words.length * p));
  return words.slice(0, count).join(" ");
}
