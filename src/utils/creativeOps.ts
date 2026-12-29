import type {
  AnimatedOverlayClip,
  EditingStylePreset,
  EditorState,
  MotionKeyframe,
  OverlayAnimationId,
  SfxEvent,
  TextOverlay,
} from "../types/editor";
import { createSpeedRampFromPreset } from "./speedRamp";

export function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

export interface MotionTransformState {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export function interpolateMotionKeyframes(
  keyframes: MotionKeyframe[] | undefined,
  progress: number,
  fallback: MotionTransformState
): MotionTransformState {
  if (!keyframes || keyframes.length === 0) return { ...fallback };
  const t = Math.max(0, Math.min(1, progress));
  const sorted = [...keyframes].sort((a, b) => a.offset - b.offset);

  if (sorted.length === 1 || t <= sorted[0].offset) {
    const k = sorted[0];
    return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation };
  }
  const last = sorted[sorted.length - 1];
  if (t >= last.offset) {
    return { x: last.x, y: last.y, scale: last.scale, rotation: last.rotation };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (t >= a.offset && t <= b.offset) {
      const span = Math.max(0.0001, b.offset - a.offset);
      const local = (t - a.offset) / span;
      // Smoothstep easing for natural keyframe motion
      const ease = local * local * (3 - 2 * local);
      return {
        x: a.x + (b.x - a.x) * ease,
        y: a.y + (b.y - a.y) * ease,
        scale: a.scale + (b.scale - a.scale) * ease,
        rotation: a.rotation + (b.rotation - a.rotation) * ease,
      };
    }
  }
  return { ...fallback };
}

export interface OverlayAnimParams {
  animIn: OverlayAnimationId;
  animOut?: OverlayAnimationId;
  localTime: number;
  duration: number;
  animDuration?: number;
  intensity?: number;
  frameWidth: number;
  frameHeight: number;
}

export interface OverlayAnimOutput {
  offsetX: number;
  offsetY: number;
  scale: number;
  rotationDeg: number;
  alpha: number;
}

function easeOutCubic(p: number): number {
  const c = Math.max(0, Math.min(1, p));
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(p: number): number {
  const c = Math.max(0, Math.min(1, p));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/**
 * Computes consistent entrance, continuous/loop, and exit transforms for both
 * TextOverlay and MemeEvent across live canvas preview and final MP4 export.
 */
export function computeOverlayAnimationTransform(params: OverlayAnimParams): OverlayAnimOutput {
  const {
    animIn,
    animOut = "fade",
    localTime,
    duration,
    animDuration = 0.28,
    intensity = 1,
    frameWidth,
    frameHeight,
  } = params;

  const safeDur = Math.max(0.2, duration);
  const dIn = Math.max(0.08, Math.min(safeDur * 0.45, animDuration));
  const dOut = Math.max(0.08, Math.min(safeDur * 0.35, animDuration * 0.85));
  const pIn = Math.max(0, Math.min(1, localTime / dIn));
  const remaining = Math.max(0, safeDur - localTime);
  const pOut = Math.max(0, Math.min(1, remaining / dOut));
  const power = Math.max(0.25, Math.min(2, intensity));
  const baseDim = Math.min(frameWidth, frameHeight);

  let offsetX = 0;
  let offsetY = 0;
  let scale = 1;
  let rotationDeg = 0;
  let alpha = 1;

  // Entrance / continuous motion
  switch (animIn) {
    case "none":
      break;
    case "fade":
      alpha *= easeOutCubic(pIn);
      break;
    case "pop": {
      if (pIn < 1) {
        scale *= Math.max(0.15, 0.35 + easeOutBack(pIn) * 0.65);
        alpha *= Math.min(1, pIn * 2.2);
      }
      break;
    }
    case "scale_zoom": {
      const startScale = 1 + 0.55 * power;
      if (pIn < 1) {
        scale *= startScale - (startScale - 1) * easeOutCubic(pIn);
        alpha *= Math.min(1, pIn * 1.8);
      }
      break;
    }
    case "bounce": {
      if (pIn < 1) {
        scale *= 0.65 + easeOutCubic(pIn) * 0.35;
      }
      offsetY -= Math.abs(Math.sin(localTime * 6.8)) * baseDim * 0.032 * power;
      alpha *= Math.min(1, pIn * 2.5);
      break;
    }
    case "shake": {
      const wobble = Math.sin(localTime * 42) * baseDim * 0.015 * power;
      offsetX += wobble;
      rotationDeg += Math.cos(localTime * 36) * 4.5 * power;
      if (pIn < 1) {
        scale *= 0.8 + easeOutCubic(pIn) * 0.2;
      }
      break;
    }
    case "spin": {
      if (pIn < 1) {
        const e = easeOutCubic(pIn);
        rotationDeg += (1 - e) * 360 * (power >= 1 ? 1 : 0.65);
        scale *= 0.35 + e * 0.65;
        alpha *= Math.min(1, pIn * 2);
      }
      break;
    }
    case "slide_up": {
      if (pIn < 1) {
        offsetY += (1 - easeOutCubic(pIn)) * baseDim * 0.14 * power;
        alpha *= easeOutCubic(pIn);
      }
      break;
    }
    case "slide_left":
    case "slide": {
      if (pIn < 1) {
        offsetX += (1 - easeOutCubic(pIn)) * baseDim * 0.22 * power;
        alpha *= easeOutCubic(pIn);
      }
      break;
    }
    case "slide_right": {
      if (pIn < 1) {
        offsetX -= (1 - easeOutCubic(pIn)) * baseDim * 0.22 * power;
        alpha *= easeOutCubic(pIn);
      }
      break;
    }
    case "slide_down": {
      if (pIn < 1) {
        offsetY -= (1 - easeOutCubic(pIn)) * baseDim * 0.16 * power;
        alpha *= easeOutCubic(pIn);
      }
      break;
    }
    case "rotate_3d": {
      // Simulated perspective Y-axis spin using horizontal scale cosine
      const spinPhase = pIn < 1 ? (1 - easeOutCubic(pIn)) * Math.PI * 1.5 : 0;
      const perspScale = Math.max(0.18, Math.abs(Math.cos(spinPhase)));
      scale *= pIn < 1 ? 0.6 + easeOutCubic(pIn) * 0.4 : 1;
      rotationDeg += Math.sin(spinPhase) * 14 * power;
      alpha *= pIn < 1 ? Math.min(1, pIn * 2.1) * (0.4 + 0.6 * perspScale) : 1;
      break;
    }
    case "combo_epic": {
      if (pIn < 1) {
        const e = easeOutBack(pIn);
        scale *= Math.max(0.2, 0.4 + e * 0.6);
        rotationDeg += (1 - easeOutCubic(pIn)) * -28 * power;
        offsetY += (1 - easeOutCubic(pIn)) * baseDim * 0.08 * power;
        alpha *= Math.min(1, pIn * 2.2);
      } else {
        scale *= 1 + Math.sin(localTime * 4.5) * 0.03 * power;
      }
      break;
    }
    case "typewriter":
    case "word_by_word": {
      alpha *= Math.min(1, localTime / 0.08);
      break;
    }
    case "blur_slide": {
      if (pIn < 1) {
        const e = easeOutCubic(pIn);
        offsetX += (1 - e) * baseDim * 0.18 * power;
        scale *= 1.12 - 0.12 * e;
        alpha *= Math.pow(e, 1.3);
      }
      break;
    }
    case "elastic_pop": {
      if (pIn < 1) {
        const elastic =
          pIn === 0
            ? 0
            : Math.pow(2, -9 * pIn) * Math.sin((pIn * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
        scale *= Math.max(0.15, elastic);
        alpha *= Math.min(1, pIn * 3);
      }
      break;
    }
    case "whip_zoom": {
      if (pIn < 1) {
        const e = easeOutCubic(pIn);
        scale *= 0.25 + e * 0.75;
        offsetX -= (1 - e) * baseDim * 0.26 * power;
        rotationDeg += (1 - e) * -12 * power;
        alpha *= Math.min(1, pIn * 2.4);
      }
      break;
    }
    case "glitch_flash": {
      if (pIn < 1) {
        const jitter = (1 - pIn) * baseDim * 0.045 * power;
        offsetX += Math.sin(localTime * 95) * jitter;
        offsetY += Math.cos(localTime * 71) * jitter * 0.4;
        alpha *= pIn < 0.25 || Math.sin(localTime * 68) > -0.35 ? Math.min(1, pIn * 2.4) : 0.35;
      }
      break;
    }
    case "flip_3d": {
      if (pIn < 1) {
        const e = easeOutCubic(pIn);
        const angle = (1 - e) * Math.PI;
        scale *= 0.7 + 0.3 * Math.max(0.15, Math.abs(Math.cos(angle)));
        rotationDeg += Math.sin(angle) * 22 * power;
        alpha *= Math.min(1, e * 1.9);
      }
      break;
    }
    case "vapor_fade": {
      if (pIn < 1) {
        const e = easeOutCubic(pIn);
        offsetY += (1 - e) * baseDim * 0.07 * power;
        scale *= 0.92 + 0.08 * e;
        alpha *= e * e;
      }
      break;
    }
    case "drop_bounce": {
      if (pIn < 1) {
        const drop = pIn < 0.55 ? (pIn / 0.55) * (pIn / 0.55) : 1 - Math.abs(Math.sin(((pIn - 0.55) / 0.45) * Math.PI)) * 0.22 * (1 - (pIn - 0.55) / 0.45);
        offsetY -= (1 - drop) * baseDim * 0.28 * power;
        alpha *= Math.min(1, pIn * 3);
      }
      break;
    }
    case "cinematic_push": {
      const slowDrift = Math.min(1, localTime / safeDur);
      scale *= 0.94 + easeOutCubic(Math.min(1, pIn)) * 0.06 + slowDrift * 0.06 * power;
      alpha *= Math.min(1, easeOutCubic(pIn) * 1.25);
      break;
    }
  }

  // Exit motion
  if (pOut < 1 && animOut !== "none") {
    const outEase = 1 - easeOutCubic(pOut); // 0 when visible -> 1 when gone
    switch (animOut) {
      case "fade":
      case "typewriter":
      case "word_by_word":
        alpha *= pOut;
        break;
      case "pop":
      case "scale_zoom":
      case "combo_epic":
        scale *= Math.max(0.2, 1 - outEase * 0.65);
        alpha *= pOut;
        break;
      case "slide_up":
        offsetY -= outEase * baseDim * 0.12 * power;
        alpha *= pOut;
        break;
      case "slide_down":
        offsetY += outEase * baseDim * 0.12 * power;
        alpha *= pOut;
        break;
      case "slide_left":
      case "slide":
        offsetX -= outEase * baseDim * 0.2 * power;
        alpha *= pOut;
        break;
      case "slide_right":
        offsetX += outEase * baseDim * 0.2 * power;
        alpha *= pOut;
        break;
      case "spin":
      case "rotate_3d":
        rotationDeg += outEase * 240;
        scale *= Math.max(0.2, 1 - outEase * 0.7);
        alpha *= pOut;
        break;
      case "bounce":
        offsetY += outEase * baseDim * 0.12 * power;
        alpha *= pOut;
        break;
      case "shake":
        offsetX += Math.sin(localTime * 50) * baseDim * 0.012 * outEase;
        alpha *= pOut;
        break;
      case "blur_slide":
        offsetX -= outEase * baseDim * 0.18 * power;
        scale *= 1 + outEase * 0.12;
        alpha *= pOut * pOut;
        break;
      case "elastic_pop":
        scale *= Math.max(0.12, 1 + Math.sin(outEase * Math.PI) * 0.18 - outEase * 0.92);
        alpha *= Math.pow(pOut, 1.4);
        break;
      case "whip_zoom":
        scale *= 1 + outEase * 0.95 * power;
        offsetX += outEase * baseDim * 0.24 * power;
        rotationDeg += outEase * 10 * power;
        alpha *= pOut;
        break;
      case "glitch_flash":
        offsetX += Math.sin(localTime * 110) * baseDim * 0.05 * outEase * power;
        alpha *= Math.sin(localTime * 75) > -0.2 ? pOut : pOut * 0.25;
        break;
      case "flip_3d":
        rotationDeg -= outEase * 32 * power;
        scale *= Math.max(0.18, 1 - outEase * 0.65);
        alpha *= pOut;
        break;
      case "vapor_fade":
        offsetY -= outEase * baseDim * 0.08 * power;
        scale *= 1 + outEase * 0.1;
        alpha *= pOut * pOut;
        break;
      case "drop_bounce":
        offsetY += outEase * outEase * baseDim * 0.3 * power;
        alpha *= pOut;
        break;
      case "cinematic_push":
        scale *= Math.max(0.5, 1 - outEase * 0.16 * power);
        alpha *= Math.pow(pOut, 1.3);
        break;
    }
  }

  return {
    offsetX,
    offsetY,
    scale: Math.max(0.1, scale),
    rotationDeg,
    alpha: Math.max(0, Math.min(1, alpha)),
  };
}

export interface MotionPathPreset {
  id: string;
  label: string;
  keyframes: MotionKeyframe[];
}

export const MOTION_PATH_PRESETS: MotionPathPreset[] = [
  {
    id: "none",
    label: "بدون مسیر",
    keyframes: [],
  },
  {
    id: "drift_right",
    label: "حرکت چپ به راست",
    keyframes: [
      { offset: 0, x: 0.25, y: 0.5, scale: 0.9, rotation: 0 },
      { offset: 1, x: 0.75, y: 0.5, scale: 1.05, rotation: 0 },
    ],
  },
  {
    id: "rise_center",
    label: "صعود به مرکز",
    keyframes: [
      { offset: 0, x: 0.5, y: 0.85, scale: 0.75, rotation: -4 },
      { offset: 0.65, x: 0.5, y: 0.45, scale: 1.12, rotation: 2 },
      { offset: 1, x: 0.5, y: 0.35, scale: 1.0, rotation: 0 },
    ],
  },
  {
    id: "arc_jump",
    label: "پرش قوسی",
    keyframes: [
      { offset: 0, x: 0.2, y: 0.72, scale: 0.8, rotation: -12 },
      { offset: 0.5, x: 0.5, y: 0.26, scale: 1.15, rotation: 0 },
      { offset: 1, x: 0.8, y: 0.72, scale: 0.85, rotation: 12 },
    ],
  },
  {
    id: "zoom_punch",
    label: "پانچ و چرخش",
    keyframes: [
      { offset: 0, x: 0.5, y: 0.5, scale: 0.55, rotation: -16 },
      { offset: 0.25, x: 0.5, y: 0.5, scale: 1.25, rotation: 4 },
      { offset: 1, x: 0.5, y: 0.5, scale: 1.0, rotation: 0 },
    ],
  },
];

export interface ApplyPresetOptions {
  scope: "segment" | "all";
  targetSegmentId?: string;
  playheadTime?: number;
  duration: number;
  applyVisuals: boolean;
  applyTransitions: boolean;
  applySpeedRamp: boolean;
  addOverlay: boolean;
  addSfx: boolean;
  addSampleText: boolean;
  idFactory?: (prefix: string) => string;
  overlayTrackId?: string;
  sfxTrackId?: string;
  textTrackId?: string;
}

let fallbackSeq = 1;

export function applyEditingStylePresetToState(
  state: EditorState,
  preset: EditingStylePreset,
  options: ApplyPresetOptions
): EditorState {
  const mkId =
    options.idFactory ||
    ((prefix: string) => `${prefix}_${Date.now()}_${fallbackSeq++}`);

  const segments = state.segments.map((seg) => {
    if (seg.protected) return seg;
    const shouldTarget =
      options.scope === "all" || seg.id === options.targetSegmentId;
    if (!shouldTarget) return seg;

    return {
      ...seg,
      ...(options.applyVisuals
        ? {
            filter: preset.filter,
            effect: preset.effect,
            effectIntensity: preset.effectIntensity,
          }
        : {}),
      ...(options.applyTransitions
        ? {
            transition: preset.transition,
            transitionDuration: preset.transitionDuration,
          }
        : {}),
      ...(options.applySpeedRamp &&
      preset.speedRampPreset !== "none" &&
      preset.speedRampPreset !== "custom"
        ? {
            speedRamp: createSpeedRampFromPreset(preset.speedRampPreset),
          }
        : {}),
    };
  });

  const targetSeg =
    options.targetSegmentId
      ? segments.find((s) => s.id === options.targetSegmentId)
      : segments.find((s) => s.keep) || segments[0];

  const baseTime = Math.max(
    0,
    Math.min(
      Math.max(0.1, options.duration - 0.5),
      options.playheadTime ?? targetSeg?.start ?? 0
    )
  );
  const clipEnd = Math.min(options.duration, baseTime + 2.6);

  const nextOverlays: AnimatedOverlayClip[] = [...(state.animatedOverlays || [])];
  if (options.addOverlay) {
    nextOverlays.push({
      id: mkId("aov"),
      trackId: options.overlayTrackId || "trk_overlay",
      kind: preset.overlayKind,
      label: preset.name,
      start: Number(baseTime.toFixed(2)),
      end: Number(Math.max(baseTime + 0.5, clipEnd).toFixed(2)),
      opacity: 0.9,
      intensity: preset.overlayIntensity,
      color: preset.overlayColor || preset.accentHex,
    });
  }

  const nextSfx: SfxEvent[] = [...state.sfxEvents];
  if (options.addSfx) {
    nextSfx.push({
      id: mkId("sfx"),
      time: Number(baseTime.toFixed(2)),
      sfxId: preset.sfxPrimary,
      volume: 0.8,
      label: `${preset.name} (اصلی)`,
      trackId: options.sfxTrackId || "trk_sfx",
    });
    const secondTime = Math.min(options.duration - 0.1, baseTime + 1.1);
    if (secondTime > baseTime + 0.2) {
      nextSfx.push({
        id: mkId("sfx"),
        time: Number(secondTime.toFixed(2)),
        sfxId: preset.sfxSecondary,
        volume: 0.65,
        label: `${preset.name} (مکمل)`,
        trackId: options.sfxTrackId || "trk_sfx",
      });
    }
  }

  const nextTexts: TextOverlay[] = [...state.textOverlays];
  if (options.addSampleText) {
    nextTexts.push({
      id: mkId("txt"),
      start: Number(baseTime.toFixed(2)),
      end: Number(Math.max(baseTime + 0.8, Math.min(options.duration, baseTime + 2.4)).toFixed(2)),
      text: preset.sampleText,
      style: preset.textStyle,
      x: 0.5,
      y: preset.textStyle === "cinematic_title" ? 0.48 : 0.78,
      scale: 1,
      customColor: preset.sampleColor,
      trackId: options.textTrackId || "trk_text",
      animIn: preset.textAnimIn,
      animOut: preset.textAnimOut,
      animDuration: 0.3,
      animIntensity: 1,
    });
  }

  return {
    ...state,
    segments,
    animatedOverlays: nextOverlays,
    sfxEvents: nextSfx,
    textOverlays: nextTexts,
  };
}
