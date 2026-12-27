import type {
  SpeedRampConfig,
  SpeedRampCurve,
  SpeedRampPoint,
  SpeedRampPresetId,
  VideoSegment,
} from "../types/editor";

export const MIN_RAMP_SPEED = 0.25;
export const MAX_RAMP_SPEED = 4.0;

export interface SpeedRampPresetMeta {
  id: Exclude<SpeedRampPresetId, "custom">;
  name: string;
  shortDesc: string;
}

export const SPEED_RAMP_PRESETS: SpeedRampPresetMeta[] = [
  { id: "none", name: "ثابت", shortDesc: "بدون تغییر تدریجی" },
  { id: "hero_slow", name: "اوج اسلوموشن", shortDesc: "سریع تا اوج، بعد آرام" },
  { id: "montage", name: "مونتاژ حرفه‌ای", shortDesc: "سریع ← آرام ← سریع" },
  { id: "bullet_time", name: "توقف دراماتیک", shortDesc: "اسلوموشن عمیق وسط صحنه" },
  { id: "flash_in", name: "آرام به سریع", shortDesc: "شروع آرام و اوج پرسرعت" },
  { id: "flash_out", name: "سریع به آرام", shortDesc: "شتاب اولیه و فرود نرم" },
  { id: "jump_cut", name: "موج طنز", shortDesc: "ضربانی و پرانرژی" },
];

export function clampSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return 1;
  return Number(Math.max(MIN_RAMP_SPEED, Math.min(MAX_RAMP_SPEED, speed)).toFixed(2));
}

export function clampPosition(pos: number): number {
  if (!Number.isFinite(pos)) return 0;
  return Number(Math.max(0, Math.min(1, pos)).toFixed(3));
}

export function normalizeRampPoints(points: SpeedRampPoint[]): SpeedRampPoint[] {
  if (!Array.isArray(points) || points.length === 0) {
    return [
      { position: 0, speed: 1 },
      { position: 1, speed: 1 },
    ];
  }

  const cleaned = points
    .map((p) => ({
      position: clampPosition(p.position),
      speed: clampSpeed(p.speed),
    }))
    .sort((a, b) => a.position - b.position);

  // Deduplicate nearly identical positions
  const unique: SpeedRampPoint[] = [];
  for (const pt of cleaned) {
    const prev = unique[unique.length - 1];
    if (prev && Math.abs(pt.position - prev.position) < 0.02) {
      unique[unique.length - 1] = pt;
    } else {
      unique.push(pt);
    }
  }

  if (unique.length === 1) {
    return [
      { position: 0, speed: unique[0].speed },
      { position: 1, speed: unique[0].speed },
    ];
  }

  if (unique[0].position > 0) {
    unique.unshift({ position: 0, speed: unique[0].speed });
  }
  if (unique[unique.length - 1].position < 1) {
    unique.push({ position: 1, speed: unique[unique.length - 1].speed });
  }

  return unique;
}

export function buildPresetPoints(
  preset: Exclude<SpeedRampPresetId, "custom">
): SpeedRampPoint[] {
  switch (preset) {
    case "hero_slow":
      return [
        { position: 0, speed: 2.0 },
        { position: 0.32, speed: 1.8 },
        { position: 0.55, speed: 0.45 },
        { position: 0.85, speed: 0.5 },
        { position: 1, speed: 1.0 },
      ];
    case "montage":
      return [
        { position: 0, speed: 2.4 },
        { position: 0.25, speed: 1.1 },
        { position: 0.5, speed: 0.5 },
        { position: 0.75, speed: 1.2 },
        { position: 1, speed: 2.4 },
      ];
    case "bullet_time":
      return [
        { position: 0, speed: 1.6 },
        { position: 0.28, speed: 0.35 },
        { position: 0.72, speed: 0.35 },
        { position: 1, speed: 1.6 },
      ];
    case "flash_in":
      return [
        { position: 0, speed: 0.5 },
        { position: 0.4, speed: 0.85 },
        { position: 1, speed: 2.5 },
      ];
    case "flash_out":
      return [
        { position: 0, speed: 2.5 },
        { position: 0.6, speed: 0.85 },
        { position: 1, speed: 0.5 },
      ];
    case "jump_cut":
      return [
        { position: 0, speed: 1.8 },
        { position: 0.25, speed: 0.75 },
        { position: 0.5, speed: 2.2 },
        { position: 0.75, speed: 0.65 },
        { position: 1, speed: 1.5 },
      ];
    case "none":
    default:
      return [
        { position: 0, speed: 1 },
        { position: 1, speed: 1 },
      ];
  }
}

export function createSpeedRampFromPreset(
  preset: Exclude<SpeedRampPresetId, "custom">,
  curve: SpeedRampCurve = "smooth"
): SpeedRampConfig {
  const points = buildPresetPoints(preset);
  return {
    enabled: preset !== "none",
    preset,
    startSpeed: points[0].speed,
    endSpeed: points[points.length - 1].speed,
    curve,
    points,
  };
}

export function createLinearRamp(
  startSpeed: number,
  endSpeed: number,
  curve: SpeedRampCurve = "smooth"
): SpeedRampConfig {
  const s = clampSpeed(startSpeed);
  const e = clampSpeed(endSpeed);
  return {
    enabled: true,
    preset: "custom",
    startSpeed: s,
    endSpeed: e,
    curve,
    points: [
      { position: 0, speed: s },
      { position: 0.5, speed: clampSpeed((s + e) / 2) },
      { position: 1, speed: e },
    ],
  };
}

export function evaluateRampPoints(
  points: SpeedRampPoint[],
  progress: number,
  curve: SpeedRampCurve = "smooth"
): number {
  const pts = normalizeRampPoints(points);
  const u = clampPosition(progress);

  if (u <= pts[0].position) return pts[0].speed;
  const last = pts[pts.length - 1];
  if (u >= last.position) return last.speed;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (u >= p0.position && u <= p1.position) {
      const span = Math.max(0.0001, p1.position - p0.position);
      const localT = (u - p0.position) / span;
      if (curve === "linear") {
        return clampSpeed(p0.speed + (p1.speed - p0.speed) * localT);
      }
      // Smooth cosine ease between control points so speed transitions feel cinematic
      const smoothT = (1 - Math.cos(localT * Math.PI)) / 2;
      return clampSpeed(p0.speed + (p1.speed - p0.speed) * smoothT);
    }
  }
  return 1;
}

export function getSpeedAtProgress(
  segment: Pick<VideoSegment, "speed" | "speedRamp">,
  progress: number
): number {
  const ramp = segment.speedRamp;
  if (!ramp || !ramp.enabled || !Array.isArray(ramp.points) || ramp.points.length < 2) {
    return clampSpeed(segment.speed || 1);
  }
  return evaluateRampPoints(ramp.points, progress, ramp.curve || "smooth");
}

export function getSpeedAtTime(
  segment: Pick<VideoSegment, "start" | "end" | "speed" | "speedRamp">,
  sourceTime: number
): number {
  const dur = Math.max(0.001, segment.end - segment.start);
  const progress = (sourceTime - segment.start) / dur;
  return getSpeedAtProgress(segment, progress);
}

/**
 * Integrates output duration = ∫(segDur / speed(u)) du using midpoint sampling.
 */
export function getSegmentEffectiveDuration(
  segment: Pick<VideoSegment, "start" | "end" | "speed" | "speedRamp">,
  samples = 40
): number {
  const srcDur = Math.max(0, segment.end - segment.start);
  if (srcDur === 0) return 0;

  if (!segment.speedRamp || !segment.speedRamp.enabled) {
    const constant = clampSpeed(segment.speed || 1);
    return srcDur / constant;
  }

  const n = Math.max(8, samples);
  const du = 1 / n;
  let totalNormalizedTime = 0;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * du;
    const speed = Math.max(MIN_RAMP_SPEED, getSpeedAtProgress(segment, u));
    totalNormalizedTime += du / speed;
  }
  return srcDur * totalNormalizedTime;
}

export function getSegmentSpeedSummary(
  segment: Pick<VideoSegment, "speed" | "speedRamp">
): string {
  if (!segment.speedRamp || !segment.speedRamp.enabled) {
    return `${clampSpeed(segment.speed || 1).toFixed(2).replace(/\.00$/, "")}x`;
  }
  const pts = normalizeRampPoints(segment.speedRamp.points);
  const speeds = pts.map((p) => p.speed);
  const min = Math.min(...speeds);
  const max = Math.max(...speeds);
  if (Math.abs(max - min) < 0.05) {
    return `${min.toFixed(1)}x`;
  }
  return `${min.toFixed(1)}–${max.toFixed(1)}x`;
}

export function getSpeedRange(
  ramp?: SpeedRampConfig
): { min: number; max: number } {
  if (!ramp || !ramp.enabled || !ramp.points.length) {
    return { min: 1, max: 1 };
  }
  const speeds = ramp.points.map((p) => clampSpeed(p.speed));
  return { min: Math.min(...speeds), max: Math.max(...speeds) };
}

export function normalizeSpeedRampInput(
  raw: unknown
): SpeedRampConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const enabled = Boolean(obj.enabled);
  const allowedPresets: SpeedRampPresetId[] = [
    "none",
    "montage",
    "hero_slow",
    "bullet_time",
    "flash_in",
    "flash_out",
    "jump_cut",
    "custom",
  ];
  const presetRaw = String(obj.preset || "none") as SpeedRampPresetId;
  const preset = allowedPresets.includes(presetRaw) ? presetRaw : "none";
  const curve: SpeedRampCurve = obj.curve === "linear" ? "linear" : "smooth";

  if (!enabled || preset === "none") {
    return createSpeedRampFromPreset("none", curve);
  }

  let points: SpeedRampPoint[];
  if (Array.isArray(obj.points) && obj.points.length >= 2) {
    points = normalizeRampPoints(
      obj.points.map((p) => {
        const pt = p as Record<string, unknown>;
        return {
          position: Number(pt.position),
          speed: Number(pt.speed),
        };
      })
    );
  } else if (preset !== "custom") {
    points = buildPresetPoints(preset);
  } else {
    const startSpeed = clampSpeed(Number(obj.startSpeed) || 1);
    const endSpeed = clampSpeed(Number(obj.endSpeed) || 1);
    points = [
      { position: 0, speed: startSpeed },
      { position: 0.5, speed: clampSpeed((startSpeed + endSpeed) / 2) },
      { position: 1, speed: endSpeed },
    ];
  }

  return {
    enabled: true,
    preset,
    startSpeed: points[0].speed,
    endSpeed: points[points.length - 1].speed,
    curve,
    points,
  };
}
