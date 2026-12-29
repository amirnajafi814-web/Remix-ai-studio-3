import type { ClipCrop, FacecamConfig } from "../types/editor";

export type CropRatioId = "free" | "16:9" | "9:16" | "1:1" | "4:5" | "4:3" | "21:9";

export interface CropRatioPreset {
  id: CropRatioId;
  label: string;
  ratio: number | null; // width / height, null = free/reset
}

export const CROP_RATIO_PRESETS: CropRatioPreset[] = [
  { id: "free", label: "آزاد", ratio: null },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "9:16", label: "9:16", ratio: 9 / 16 },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "4:5", label: "4:5", ratio: 4 / 5 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "21:9", label: "21:9", ratio: 21 / 9 },
];

export const NEUTRAL_CROP: ClipCrop = { top: 0, right: 0, bottom: 0, left: 0 };

function clampEdge(v: number): number {
  return Math.max(0, Math.min(0.45, Math.round(v * 1000) / 1000));
}

/**
 * Computes a centered ClipCrop (0..0.45 per edge) that reframes any source
 * width×height image or video to match the requested aspect ratio preset.
 */
export function computeCenteredCropForAspect(
  sourceWidth: number,
  sourceHeight: number,
  targetAspectId: CropRatioId
): ClipCrop {
  const preset = CROP_RATIO_PRESETS.find((p) => p.id === targetAspectId);
  if (!preset || !preset.ratio) return { ...NEUTRAL_CROP };

  const sw = Math.max(1, sourceWidth);
  const sh = Math.max(1, sourceHeight);
  const currentRatio = sw / sh;
  const targetRatio = preset.ratio;

  if (Math.abs(currentRatio - targetRatio) < 0.005) {
    return { ...NEUTRAL_CROP };
  }

  if (currentRatio > targetRatio) {
    // Source is wider than target → trim left/right equally
    const visibleFrac = targetRatio / currentRatio;
    const edge = clampEdge((1 - visibleFrac) / 2);
    return { top: 0, bottom: 0, left: edge, right: edge };
  }

  // Source is taller than target → trim top/bottom equally
  const visibleFrac = currentRatio / targetRatio;
  const edge = clampEdge((1 - visibleFrac) / 2);
  return { top: edge, bottom: edge, left: 0, right: 0 };
}

export interface EyeContactAdjustment {
  active: boolean;
  zoomBoost: number; // multiplier >= 1
  shiftX: number; // normalized fraction of width (-0.12..0.12)
  shiftY: number; // normalized fraction of height (-0.12..0.12)
  eyeLiftAlpha: number; // 0..0.28 subtle upper-face eye-line catchlight
  brightnessBoost: number; // 1..1.14
  contrastBoost: number; // 1..1.12
}

/**
 * Pure geometry & tone enhancement model for the AI Eye Contact mode.
 * Applies a subtle camera-axis gaze lift, micro-zoom framing, and soft
 * upper-face clarity highlight so talking-head clips engage viewers better.
 */
export function computeEyeContactAdjustment(
  config?: Partial<FacecamConfig> | null
): EyeContactAdjustment {
  if (!config?.eyeContact) {
    return {
      active: false,
      zoomBoost: 1,
      shiftX: 0,
      shiftY: 0,
      eyeLiftAlpha: 0,
      brightnessBoost: 1,
      contrastBoost: 1,
    };
  }
  const strength = Math.max(0, Math.min(1, config.eyeContactStrength ?? 0.65));
  const offX = Math.max(-0.2, Math.min(0.2, config.eyeContactOffsetX ?? 0));
  const offY = Math.max(-0.2, Math.min(0.2, config.eyeContactOffsetY ?? -0.04));

  return {
    active: strength > 0.01,
    zoomBoost: 1 + strength * 0.09,
    shiftX: offX * 0.45,
    shiftY: (offY - 0.02 * strength) * 0.55,
    eyeLiftAlpha: strength * 0.22,
    brightnessBoost: 1 + strength * 0.09,
    contrastBoost: 1 + strength * 0.08,
  };
}
