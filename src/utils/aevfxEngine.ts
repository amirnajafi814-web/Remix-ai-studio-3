import type {
  AevfxCategory,
  AevfxClip,
  AevfxKeyframe,
  AevfxKind,
  AevfxPreset,
  CameraTrackingConfig,
} from "../types/editor";
import { sampleCameraTrack } from "./cameraTracker";
import { hexToRgb } from "./proEffects";

export interface AevfxMeta {
  id: AevfxKind;
  name: string;
  englishName: string;
  category: AevfxCategory;
  description: string;
  supportsTracking: boolean;
  supportsText?: boolean;
  cost: "سبک" | "متوسط" | "سنگین";
  approximationNote?: string;
  defaults: {
    intensity: number;
    speed: number;
    color: string;
    secondaryColor?: string;
    angle: number;
    x: number;
    y: number;
    scale: number;
    radius?: number;
    feather?: number;
    blendMode?: AevfxClip["blendMode"];
    text?: string;
  };
}

export const AEVFX_CATEGORIES: Array<{ id: AevfxCategory | "all"; label: string }> = [
  { id: "all", label: "همه (۲۸)" },
  { id: "light_cinematic", label: "نور و سینمایی" },
  { id: "depth_3d", label: "سه‌بعدی و عمق" },
  { id: "energy_magic", label: "انرژی و جادویی" },
  { id: "distort_texture", label: "اعوجاج و بافت" },
  { id: "motion_track", label: "ردیابی و حرکت" },
];

export const AEVFX_CATALOG: AevfxMeta[] = [
  // 1. Liquid Glass
  {
    id: "liquid_glass",
    name: "شیشه مایع",
    englishName: "Liquid Glass",
    category: "light_cinematic",
    description: "پنل یا متن شیشه‌ای با انعکاس، شکست نور و موج مایع زنده",
    supportsTracking: true,
    supportsText: true,
    cost: "متوسط",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#a5f3fc",
      secondaryColor: "#c084fc",
      angle: 28,
      x: 0.5,
      y: 0.5,
      scale: 1,
      radius: 0.36,
      blendMode: "source-over",
      text: "LIQUID GLASS",
    },
  },
  // 2. Light Sweep
  {
    id: "light_sweep",
    name: "عبور نور",
    englishName: "Light Sweep",
    category: "light_cinematic",
    description: "عبور پرتو نور درخشان از روی سوژه، لوگو یا متن",
    supportsTracking: true,
    cost: "سبک",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#fff7d6",
      secondaryColor: "#f59e0b",
      angle: 25,
      x: 0.5,
      y: 0.5,
      scale: 1,
      radius: 0.25,
      blendMode: "screen",
    },
  },
  // 3. 3D Ground Shadow
  {
    id: "ground_shadow_3d",
    name: "سایه زمین سه‌بعدی",
    englishName: "3D Ground Shadow",
    category: "depth_3d",
    description: "سایه پرسپکتیوی نرم زیر متن یا سوژه با کنترل زاویه و فاصله",
    supportsTracking: true,
    supportsText: true,
    cost: "سبک",
    approximationNote: "شبیه‌سازی پرسپکتیوی دوبعدی در بوم (نه ری‌تریسینگ سه‌بعدی)",
    defaults: {
      intensity: 0.9,
      speed: 0.8,
      color: "#020617",
      angle: 35,
      x: 0.5,
      y: 0.68,
      scale: 1,
      feather: 0.5,
      text: "۳بعدی",
    },
  },
  // 4. 3D Camera Perspective
  {
    id: "camera_perspective_3d",
    name: "پرسپکتیو دوربین سه‌بعدی",
    englishName: "3D Camera Perspective",
    category: "depth_3d",
    description: "زاویه مایل سه‌بعدی که با حرکت دوربین به حالت صاف و روبه‌رو برمی‌گردد",
    supportsTracking: true,
    supportsText: true,
    cost: "متوسط",
    approximationNote: "تبدیل افاین/پرسپکتیو شبه‌سه‌بعدی (۲.۵ بعدی)",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#38bdf8",
      secondaryColor: "#0f172a",
      angle: 28,
      x: 0.5,
      y: 0.5,
      scale: 1,
      text: "CINEMA 3D",
    },
  },
  // 5. Motion Tracking HUD
  {
    id: "motion_tracking_hud",
    name: "قاب ردیابی حرکت",
    englishName: "Motion Tracking",
    category: "motion_track",
    description: "نشانگر فنی و خط اتصال روی سوژه ردیابی‌شده برای قفل کردن عناصر",
    supportsTracking: true,
    supportsText: true,
    cost: "سبک",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#22d3ee",
      secondaryColor: "#facc15",
      angle: 0,
      x: 0.5,
      y: 0.45,
      scale: 1,
      text: "TRACK LOCK",
    },
  },
  // 6. 3D Text Extrusion
  {
    id: "text_extrusion_3d",
    name: "متن سه‌بعدی حجیم",
    englishName: "3D Text Extrusion",
    category: "depth_3d",
    description: "لایه عمق‌دار سه‌بعدی با نورپردازی جانبی و انعکاس روی متن",
    supportsTracking: true,
    supportsText: true,
    cost: "متوسط",
    approximationNote: "اکستروژن لایه‌ای شبه‌سه‌بعدی در Canvas 2D",
    defaults: {
      intensity: 1.1,
      speed: 0.8,
      color: "#facc15",
      secondaryColor: "#92400e",
      angle: 35,
      x: 0.5,
      y: 0.5,
      scale: 1.05,
      text: "گل طلایی",
    },
  },
  // 7. Hologram
  {
    id: "hologram",
    name: "هولوگرام",
    englishName: "Hologram",
    category: "energy_magic",
    description: "نمایش دیجیتالی با خطوط اسکن، پرش رنگی فیروزه‌ای و پرش سیگنال",
    supportsTracking: true,
    cost: "متوسط",
    defaults: {
      intensity: 1,
      speed: 1.2,
      color: "#06b6d4",
      secondaryColor: "#38bdf8",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
      blendMode: "screen",
    },
  },
  // 8. Portal Effects
  {
    id: "portal",
    name: "پورتال فضایی",
    englishName: "Portal Effects",
    category: "energy_magic",
    description: "حلقه درخشان درگاه فضایی با جرقه‌های چرخان و اعوجاج مرکزی",
    supportsTracking: true,
    cost: "سنگین",
    defaults: {
      intensity: 1.15,
      speed: 1.25,
      color: "#f97316",
      secondaryColor: "#fde047",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
      radius: 0.34,
      blendMode: "screen",
    },
  },
  // 9. Energy Effects
  {
    id: "energy",
    name: "موج و صاعقه انرژی",
    englishName: "Energy Effects",
    category: "energy_magic",
    description: "صاعقه‌های شاخه‌ای، موج انرژی و جرقه درخشان اطراف سوژه",
    supportsTracking: true,
    cost: "متوسط",
    defaults: {
      intensity: 1.1,
      speed: 1.4,
      color: "#38bdf8",
      secondaryColor: "#a855f7",
      angle: 15,
      x: 0.5,
      y: 0.5,
      scale: 1,
      radius: 0.42,
      blendMode: "screen",
    },
  },
  // 10. Particle Systems
  {
    id: "particles_pro",
    name: "سیستم ذرات",
    englishName: "Particle Systems",
    category: "energy_magic",
    description: "ذرات نورانی، گردوغبار سینمایی و جرقه‌های دارای دنباله حرکتی",
    supportsTracking: true,
    cost: "متوسط",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#fde68a",
      secondaryColor: "#fb7185",
      angle: -30,
      x: 0.5,
      y: 0.5,
      scale: 1,
      blendMode: "screen",
    },
  },
  // 11. Liquid Distortion
  {
    id: "liquid_distortion",
    name: "اعوجاج مایع",
    englishName: "Liquid Distortion",
    category: "distort_texture",
    description: "موج‌های افقی و عمودی روی تصویر مثل انعکاس در آب متحرک",
    supportsTracking: false,
    cost: "متوسط",
    defaults: {
      intensity: 1,
      speed: 1.2,
      color: "#38bdf8",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
    },
  },
  // 12. Clone / Echo
  {
    id: "clone_echo",
    name: "کلون و تکرار سوژه",
    englishName: "Clone / Echo",
    category: "motion_track",
    description: "چند نسخه نیمه‌شفاف و دنباله‌دار از فریم برای حس سرعت و قدرت",
    supportsTracking: true,
    cost: "متوسط",
    approximationNote: "ترکیب چند نسخه جابه‌جا شده از تصویر (نه جداسازی سوژه ML)",
    defaults: {
      intensity: 0.9,
      speed: 1,
      color: "#a855f7",
      secondaryColor: "#22d3ee",
      angle: 18,
      x: 0.5,
      y: 0.5,
      scale: 1.04,
    },
  },
  // 13. 3D Parallax
  {
    id: "parallax_3d",
    name: "پارالاکس سه‌بعدی",
    englishName: "3D Parallax",
    category: "depth_3d",
    description: "حرکت دوربین عمق‌دار و تفکیک لایه پیش‌زمینه و پس‌زمینه",
    supportsTracking: true,
    cost: "متوسط",
    approximationNote: "شبیه‌سازی عمق با لایه مرکزی و پس‌زمینه در بوم دوبعدی",
    defaults: {
      intensity: 1,
      speed: 0.9,
      color: "#60a5fa",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1.08,
    },
  },
  // 14. Object Attachment
  {
    id: "object_attachment",
    name: "اتصال افکت به سوژه",
    englishName: "Object Attachment",
    category: "motion_track",
    description: "هاله و برچسب نورانی چسبیده به نقطه ردیابی حرکت سوژه",
    supportsTracking: true,
    supportsText: true,
    cost: "سبک",
    defaults: {
      intensity: 1,
      speed: 1.1,
      color: "#facc15",
      secondaryColor: "#ef4444",
      angle: 0,
      x: 0.5,
      y: 0.44,
      scale: 1,
      text: "★ هدف",
    },
  },
  // 15. Cinematic Reveal
  {
    id: "cinematic_reveal",
    name: "آشکارسازی سینمایی",
    englishName: "Cinematic Reveal",
    category: "light_cinematic",
    description: "باز شدن کادر سینمایی با نوارهای نورانی و عنوان نمایشی",
    supportsTracking: false,
    supportsText: true,
    cost: "سبک",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#f8fafc",
      secondaryColor: "#38bdf8",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
      text: "لحظه ویژه",
    },
  },
  // 16. Deep Glow
  {
    id: "deep_glow",
    name: "درخشش عمیق",
    englishName: "Deep Glow",
    category: "light_cinematic",
    description: "درخشش چندمرحله‌ای نرم و سینمایی روی بخش‌های روشن تصویر",
    supportsTracking: true,
    cost: "متوسط",
    defaults: {
      intensity: 1.1,
      speed: 0.8,
      color: "#fde68a",
      secondaryColor: "#fb7185",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
      radius: 0.45,
      blendMode: "screen",
    },
  },
  // 17. Long Shadow
  {
    id: "long_shadow",
    name: "سایه کشیده",
    englishName: "Long Shadow",
    category: "depth_3d",
    description: "سایه گرافیکی کشیده و زاویه‌دار پشت متن یا برچسب",
    supportsTracking: true,
    supportsText: true,
    cost: "سبک",
    defaults: {
      intensity: 1,
      speed: 0.6,
      color: "#f8fafc",
      secondaryColor: "#0f172a",
      angle: 45,
      x: 0.5,
      y: 0.5,
      scale: 1,
      text: "SHADOW",
    },
  },
  // 18. Motion Blur Pro
  {
    id: "motion_blur_pro",
    name: "محوشدگی حرکت",
    englishName: "Motion Blur",
    category: "motion_track",
    description: "تاری جهت‌دار چندلایه در راستای زاویه حرکت برای حس سرعت بالا",
    supportsTracking: true,
    cost: "متوسط",
    approximationNote: "نمونه‌برداری چندفریمی جهت‌دار (نه Optical Flow کامل)",
    defaults: {
      intensity: 1,
      speed: 1.2,
      color: "#e2e8f0",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
    },
  },
  // 19. Chromatic Aberration
  {
    id: "chromatic_aberration",
    name: "جدایی رنگ‌ها",
    englishName: "Chromatic Aberration",
    category: "distort_texture",
    description: "تفکیک کانال‌های قرمز و آبی در لبه‌ها مثل لنز سینمایی واقعی",
    supportsTracking: false,
    cost: "متوسط",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#ef4444",
      secondaryColor: "#38bdf8",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
    },
  },
  // 20. Turbulent Displace
  {
    id: "turbulent_displace",
    name: "اعوجاج موجی",
    englishName: "Turbulent Displace",
    category: "distort_texture",
    description: "بهم‌ریختگی ارگانیک و لرزش آشفته در نوارهای تصویری",
    supportsTracking: false,
    cost: "سنگین",
    defaults: {
      intensity: 1,
      speed: 1.5,
      color: "#22d3ee",
      angle: 12,
      x: 0.5,
      y: 0.5,
      scale: 1,
    },
  },
  // 21. Displacement Map
  {
    id: "displacement_map",
    name: "جابه‌جایی پیکسل‌ها",
    englishName: "Displacement Map",
    category: "distort_texture",
    description: "انحراف و شکست پیکسل‌ها با نقشه امواج هندسی متحرک",
    supportsTracking: false,
    cost: "سنگین",
    defaults: {
      intensity: 0.95,
      speed: 1.1,
      color: "#a78bfa",
      angle: 20,
      x: 0.5,
      y: 0.5,
      scale: 1,
    },
  },
  // 22. CC Light Sweep
  {
    id: "cc_light_sweep",
    name: "عبور نور دقیق (CC)",
    englishName: "CC Light Sweep",
    category: "light_cinematic",
    description: "پرتو باریک و تیز با لبه هایلایت دوگانه مشابه CC Light Sweep",
    supportsTracking: true,
    cost: "سبک",
    defaults: {
      intensity: 1.2,
      speed: 1.1,
      color: "#ffffff",
      secondaryColor: "#60a5fa",
      angle: -32,
      x: 0.5,
      y: 0.5,
      scale: 1,
      radius: 0.14,
      blendMode: "screen",
    },
  },
  // 23. Gaussian Blur
  {
    id: "gaussian_blur",
    name: "تاری نرم گوسی",
    englishName: "Gaussian Blur",
    category: "distort_texture",
    description: "محوشدگی یکنواخت و نرم کل کادر یا پیرامون سوژه (فوکوس نرم)",
    supportsTracking: true,
    cost: "سبک",
    defaults: {
      intensity: 0.85,
      speed: 0.5,
      color: "#94a3b8",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
      feather: 0.5,
    },
  },
  // 24. Roughen Edges
  {
    id: "roughen_edges",
    name: "لبه‌های زبر و فرسوده",
    englishName: "Roughen Edges",
    category: "distort_texture",
    description: "حاشیه زبر، نامنظم و بافت‌دار فیلم یا قاب قدیمی اطراف کادر",
    supportsTracking: false,
    cost: "متوسط",
    defaults: {
      intensity: 1,
      speed: 0.7,
      color: "#090d16",
      secondaryColor: "#78350f",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
    },
  },
  // 25. Echo Trail
  {
    id: "echo_trail",
    name: "تکرار حرکت (اکو)",
    englishName: "Echo",
    category: "motion_track",
    description: "رد حرکتی رنگی چندلایه و تدریجی پشت حرکت تصویر",
    supportsTracking: true,
    cost: "متوسط",
    defaults: {
      intensity: 0.95,
      speed: 1.2,
      color: "#ec4899",
      secondaryColor: "#38bdf8",
      angle: 12,
      x: 0.5,
      y: 0.5,
      scale: 1.03,
    },
  },
  // 26. Fractal Noise
  {
    id: "fractal_noise",
    name: "بافت ابری فرکتال",
    englishName: "Fractal Noise",
    category: "distort_texture",
    description: "بافت مه‌آلود، ابر و دود لایه‌دار با حرکت نرم و پیوسته",
    supportsTracking: false,
    cost: "متوسط",
    defaults: {
      intensity: 0.85,
      speed: 0.9,
      color: "#cbd5e1",
      secondaryColor: "#1e293b",
      angle: 15,
      x: 0.5,
      y: 0.5,
      scale: 1,
      blendMode: "screen",
    },
  },
  // 27. Radial Blur
  {
    id: "radial_blur",
    name: "تاری شعاعی",
    englishName: "Radial Blur",
    category: "light_cinematic",
    description: "تاری انفجاری و زوم از مرکز به لبه‌ها برای تاکید شدید روی سوژه",
    supportsTracking: true,
    cost: "متوسط",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#f8fafc",
      angle: 0,
      x: 0.5,
      y: 0.5,
      scale: 1,
    },
  },
  // 28. Eye Trace
  {
    id: "eye_trace",
    name: "هدایت مسیر نگاه",
    englishName: "Eye Trace",
    category: "motion_track",
    description: "کاهش نور محیط، حلقه فوکوس و مسیر نورانی برای هدایت چشم بیننده",
    supportsTracking: true,
    cost: "سبک",
    defaults: {
      intensity: 1,
      speed: 1,
      color: "#facc15",
      secondaryColor: "#020617",
      angle: 0,
      x: 0.5,
      y: 0.46,
      scale: 1,
      radius: 0.24,
    },
  },
];

export const AEVFX_BY_ID: Record<AevfxKind, AevfxMeta> = Object.fromEntries(
  AEVFX_CATALOG.map((m) => [m.id, m])
) as Record<AevfxKind, AevfxMeta>;

export function createAevfxClip(
  kind: AevfxKind,
  start: number,
  end: number,
  overrides?: Partial<AevfxClip>
): AevfxClip {
  const meta = AEVFX_BY_ID[kind] ?? AEVFX_CATALOG[0];
  const safeStart = Math.max(0, Number.isFinite(start) ? start : 0);
  const safeEnd = Math.max(safeStart + 0.3, Number.isFinite(end) ? end : safeStart + 3);
  return {
    id: `aevfx_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind: meta.id,
    label: meta.name,
    start: Number(safeStart.toFixed(2)),
    end: Number(safeEnd.toFixed(2)),
    enabled: true,
    intensity: meta.defaults.intensity,
    speed: meta.defaults.speed,
    color: meta.defaults.color,
    secondaryColor: meta.defaults.secondaryColor,
    angle: meta.defaults.angle,
    x: meta.defaults.x,
    y: meta.defaults.y,
    scale: meta.defaults.scale,
    radius: meta.defaults.radius,
    feather: meta.defaults.feather,
    blendMode: meta.defaults.blendMode ?? "source-over",
    attachToTrack: false,
    text: meta.defaults.text,
    keyframes: [],
    ...overrides,
  };
}

export function sampleAevfxKeyframes(
  clip: AevfxClip,
  localProgress: number
): { intensity: number; x: number; y: number; scale: number; angle: number } {
  const base = {
    intensity: clip.intensity,
    x: clip.x,
    y: clip.y,
    scale: clip.scale,
    angle: clip.angle,
  };
  const kfs = clip.keyframes;
  if (!kfs || kfs.length === 0) return base;

  const sorted = [...kfs].sort((a, b) => a.offset - b.offset);
  const p = Math.max(0, Math.min(1, localProgress));

  const mergeKf = (kf: AevfxKeyframe) => ({
    intensity: kf.intensity ?? base.intensity,
    x: kf.x ?? base.x,
    y: kf.y ?? base.y,
    scale: kf.scale ?? base.scale,
    angle: kf.angle ?? base.angle,
  });

  if (sorted.length === 1 || p <= sorted[0].offset) {
    return mergeKf(sorted[0]);
  }
  const last = sorted[sorted.length - 1];
  if (p >= last.offset) {
    return mergeKf(last);
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (p >= a.offset && p <= b.offset) {
      const span = Math.max(1e-5, b.offset - a.offset);
      const t = (p - a.offset) / span;
      const ease = t * t * (3 - 2 * t);
      const va = mergeKf(a);
      const vb = mergeKf(b);
      return {
        intensity: va.intensity + (vb.intensity - va.intensity) * ease,
        x: va.x + (vb.x - va.x) * ease,
        y: va.y + (vb.y - va.y) * ease,
        scale: va.scale + (vb.scale - va.scale) * ease,
        angle: va.angle + (vb.angle - va.angle) * ease,
      };
    }
  }
  return base;
}

export function resolveTrackedAnchor(
  baseX: number,
  baseY: number,
  attachToTrack: boolean | undefined,
  cameraTrack: CameraTrackingConfig | undefined,
  sourceTime: number
): { x: number; y: number; zoom: number; tracked: boolean } {
  if (attachToTrack && cameraTrack && cameraTrack.enabled) {
    const sample = sampleCameraTrack(cameraTrack, sourceTime);
    if (sample) {
      // Shift around frame center (0.5, 0.5) so user offset stays relative to subject
      const offsetX = baseX - 0.5;
      const offsetY = baseY - 0.5;
      return {
        x: Math.max(0.02, Math.min(0.98, sample.x + offsetX * 0.45)),
        y: Math.max(0.02, Math.min(0.98, sample.y + offsetY * 0.45)),
        zoom: sample.zoom,
        tracked: true,
      };
    }
  }
  return { x: baseX, y: baseY, zoom: 1, tracked: false };
}

const PRESETS_STORAGE_KEY = "tadvingar_aevfx_presets_v1";

export function loadAevfxPresets(): AevfxPreset[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAevfxPreset(name: string, clip: AevfxClip): AevfxPreset[] {
  const cleanName = name.trim() || clip.label;
  const preset: AevfxPreset = {
    id: `aepreset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    kind: clip.kind,
    createdAt: Date.now(),
    params: {
      kind: clip.kind,
      intensity: clip.intensity,
      speed: clip.speed,
      color: clip.color,
      secondaryColor: clip.secondaryColor,
      angle: clip.angle,
      x: clip.x,
      y: clip.y,
      scale: clip.scale,
      radius: clip.radius,
      feather: clip.feather,
      blendMode: clip.blendMode,
      attachToTrack: clip.attachToTrack,
      text: clip.text,
      keyframes: clip.keyframes ? clip.keyframes.map((k) => ({ ...k })) : [],
    },
  };
  const next = [preset, ...loadAevfxPresets()].slice(0, 40);
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function deleteAevfxPreset(id: string): AevfxPreset[] {
  const next = loadAevfxPresets().filter((p) => p.id !== id);
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

// Reusable scratch canvas to keep memory stable across 60fps preview and export
let _scratchCanvas: HTMLCanvasElement | null = null;
function getScratchCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === "undefined") return null;
  if (!_scratchCanvas) {
    _scratchCanvas = document.createElement("canvas");
  }
  if (_scratchCanvas.width !== w || _scratchCanvas.height !== h) {
    _scratchCanvas.width = Math.max(1, Math.round(w));
    _scratchCanvas.height = Math.max(1, Math.round(h));
  }
  const ctx = _scratchCanvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, _scratchCanvas.width, _scratchCanvas.height);
  return { canvas: _scratchCanvas, ctx };
}

function rgba(hex: string, alpha: number): string {
  const c = hexToRgb(hex || "#ffffff");
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function seededRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  steps: number,
  jitter: number
) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const bx = x1 + (x2 - x1) * t;
    const by = y1 + (y2 - y1) * t;
    const dx = (seededRand(seed + i * 7.3) - 0.5) * jitter;
    const dy = (seededRand(seed + i * 13.7) - 0.5) * jitter;
    ctx.lineTo(bx + dx, by + dy);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/**
 * Renders any of the 28 After Effects-inspired VFX directly onto the composite
 * canvas so both live preview and exported video share identical output.
 */
export function renderAevfxClip(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clip: AevfxClip,
  sourceTime: number,
  cameraTrack?: CameraTrackingConfig,
  litePreview = false
): void {
  if (!clip.enabled) return;
  if (sourceTime < clip.start || sourceTime > clip.end) return;

  const dur = Math.max(0.1, clip.end - clip.start);
  const progress = Math.max(0, Math.min(1, (sourceTime - clip.start) / dur));
  const kf = sampleAevfxKeyframes(clip, progress);
  const intensity = Math.max(0.1, Math.min(2.0, kf.intensity));
  const speed = Math.max(0.2, Math.min(3.0, clip.speed || 1));
  const t = (sourceTime - clip.start) * speed;
  const anchor = resolveTrackedAnchor(kf.x, kf.y, clip.attachToTrack, cameraTrack, sourceTime);
  const cx = anchor.x * width;
  const cy = anchor.y * height;
  const scale = Math.max(0.3, Math.min(2.5, kf.scale));
  const rad = (kf.angle * Math.PI) / 180;
  const primary = clip.color || "#38bdf8";
  const secondary = clip.secondaryColor || "#a855f7";
  const baseUnit = Math.min(width, height);
  const textLabel = (clip.text || AEVFX_BY_ID[clip.kind]?.defaults.text || clip.label).trim();

  // Subtle edge envelope so effects stay bold and readable even at frame 0
  const fade = Math.min(1, Math.min(progress / 0.08, (1 - progress) / 0.08));
  const alphaEnv = Math.max(0.78, fade);

  ctx.save();
  if (clip.blendMode && clip.blendMode !== "source-over") {
    ctx.globalCompositeOperation = clip.blendMode;
  }

  switch (clip.kind) {
    case "liquid_glass": {
      const pw = width * 0.52 * scale;
      const ph = height * 0.28 * scale;
      const px = cx - pw / 2;
      const py = cy - ph / 2;
      const wave = Math.sin(t * 2.2) * 8 * intensity;

      // Capture distorted background slab inside rounded glass shape
      const sc = getScratchCanvas(Math.ceil(pw), Math.ceil(ph));
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, px, py, pw, ph, 0, 0, pw, ph);
        ctx.save();
        drawRoundedRectPath(ctx, px, py, pw, ph, Math.min(ph * 0.24, 34));
        ctx.clip();
        ctx.filter = litePreview ? "blur(6px)" : "blur(12px) saturate(1.45)";
        ctx.drawImage(sc.canvas, px + wave * 0.4, py - wave * 0.25, pw, ph);
        ctx.filter = "none";
        // Chromatic glass edge sheen
        const grad = ctx.createLinearGradient(px, py, px + pw, py + ph);
        grad.addColorStop(0, rgba(primary, 0.34 * intensity * alphaEnv));
        grad.addColorStop(0.45, "rgba(255,255,255,0.08)");
        grad.addColorStop(0.55, rgba(secondary, 0.22 * intensity * alphaEnv));
        grad.addColorStop(1, "rgba(255,255,255,0.28)");
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, pw, ph);

        // Moving refraction highlight band
        const sweepX = px - pw * 0.4 + ((t * 0.45) % 1.8) * pw;
        const spec = ctx.createLinearGradient(sweepX - 50, py, sweepX + 50, py + ph);
        spec.addColorStop(0, "rgba(255,255,255,0)");
        spec.addColorStop(0.5, rgba("#ffffff", 0.36 * alphaEnv));
        spec.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = spec;
        ctx.fillRect(px, py, pw, ph);

        if (textLabel) {
          ctx.fillStyle = `rgba(255,255,255,${0.92 * alphaEnv})`;
          ctx.font = `800 ${Math.round(baseUnit * 0.068 * scale)}px "Vazirmatn", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(textLabel, cx, cy);
        }
        ctx.restore();

        // Crisp specular rim
        ctx.save();
        drawRoundedRectPath(ctx, px, py, pw, ph, Math.min(ph * 0.24, 34));
        ctx.lineWidth = Math.max(1.5, baseUnit * 0.004);
        ctx.strokeStyle = rgba("#ffffff", 0.65 * alphaEnv);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case "light_sweep":
    case "cc_light_sweep": {
      const isNarrow = clip.kind === "cc_light_sweep";
      const bandRatio = isNarrow ? (clip.radius ?? 0.14) : (clip.radius ?? 0.28);
      const bandW = Math.max(width * 0.06, width * bandRatio * scale);
      const sweepPos = ((t * 0.62) % 1.45) - 0.22;
      const sx = sweepPos * width;

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.translate(sx, cy);
      ctx.rotate(rad);
      const g = ctx.createLinearGradient(-bandW, 0, bandW, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.35, rgba(secondary, (isNarrow ? 0.35 : 0.25) * intensity * alphaEnv));
      g.addColorStop(0.5, rgba(primary, (isNarrow ? 0.92 : 0.68) * intensity * alphaEnv));
      g.addColorStop(0.65, rgba(secondary, (isNarrow ? 0.35 : 0.25) * intensity * alphaEnv));
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-bandW, -height * 1.4, bandW * 2, height * 2.8);
      ctx.restore();
      break;
    }

    case "ground_shadow_3d": {
      ctx.save();
      const fontSize = Math.round(baseUnit * 0.1 * scale);
      ctx.font = `900 ${fontSize}px "Lalezar", "Vazirmatn", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const shadowOffset = Math.cos(rad) * baseUnit * 0.08 * intensity;

      // Ground perspective shadow
      ctx.save();
      ctx.translate(cx + shadowOffset, cy + fontSize * 0.42);
      ctx.transform(1, 0, Math.sin(rad) * 0.95, -0.34, 0, 0);
      ctx.fillStyle = rgba(primary, 0.55 * Math.min(1.2, intensity) * alphaEnv);
      ctx.filter = `blur(${Math.round(4 + (clip.feather ?? 0.5) * 10)}px)`;
      ctx.fillText(textLabel, 0, 0);
      ctx.restore();

      // Main floating text
      ctx.fillStyle = `rgba(255,255,255,${alphaEnv})`;
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 14;
      ctx.fillText(textLabel, cx, cy);
      ctx.restore();
      break;
    }

    case "camera_perspective_3d": {
      // Smoothly rotates from dramatic 3D tilt to flat straight-on camera pose
      const tilt = (1 - Math.min(1, progress * 1.25)) * rad;
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        ctx.save();
        ctx.fillStyle = "#040712";
        ctx.fillRect(0, 0, width, height);
        ctx.translate(cx, cy);
        const squashX = Math.max(0.55, Math.cos(tilt * 0.85));
        const skewY = Math.sin(tilt) * 0.22 * intensity;
        const perspScale = 0.88 + Math.min(1, progress * 1.25) * 0.14;
        ctx.transform(squashX * perspScale * scale, skewY, -skewY * 0.35, perspScale * scale, 0, 0);
        ctx.drawImage(sc.canvas, -width / 2, -height / 2, width, height);
        ctx.strokeStyle = rgba(primary, 0.6 * alphaEnv);
        ctx.lineWidth = Math.max(2, baseUnit * 0.005);
        ctx.strokeRect(-width / 2, -height / 2, width, height);
        ctx.restore();
      }
      if (textLabel) {
        ctx.save();
        ctx.translate(cx, cy + baseUnit * 0.22 * (1 - progress));
        ctx.transform(1, Math.sin(tilt) * 0.14, 0, 1, 0, 0);
        ctx.font = `900 ${Math.round(baseUnit * 0.075 * scale)}px "Vazirmatn", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = rgba("#ffffff", 0.9 * (1 - progress * 0.25));
        ctx.shadowColor = primary;
        ctx.shadowBlur = 18 * intensity;
        ctx.fillText(textLabel, 0, 0);
        ctx.restore();
      }
      break;
    }

    case "motion_tracking_hud":
    case "object_attachment": {
      const r = baseUnit * (clip.kind === "motion_tracking_hud" ? 0.095 : 0.072) * scale;
      ctx.save();
      ctx.translate(cx, cy);
      const spin = t * 1.3;

      // Glowing lock circle
      ctx.strokeStyle = rgba(primary, 0.9 * alphaEnv);
      ctx.lineWidth = Math.max(2, baseUnit * 0.0045);
      ctx.shadowColor = primary;
      ctx.shadowBlur = 12 * intensity;
      ctx.beginPath();
      ctx.arc(0, 0, r, spin, spin + Math.PI * 1.45);
      ctx.stroke();

      if (clip.kind === "motion_tracking_hud") {
        // Corner target brackets
        const b = r * 1.25;
        const l = r * 0.36;
        ctx.strokeStyle = rgba(secondary, 0.95 * alphaEnv);
        const corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ];
        for (const [sx, sy] of corners) {
          ctx.beginPath();
          ctx.moveTo(sx * (b - l), sy * b);
          ctx.lineTo(sx * b, sy * b);
          ctx.lineTo(sx * b, sy * (b - l));
          ctx.stroke();
        }
        // Crosshair
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.moveTo(0, -10);
        ctx.lineTo(0, 10);
        ctx.stroke();
      } else {
        // Object attachment pulsing beacon
        const pulse = (Math.sin(t * 5) * 0.18 + 1) * r;
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, pulse * 1.4);
        glow.addColorStop(0, rgba(primary, 0.5 * intensity * alphaEnv));
        glow.addColorStop(1, rgba(secondary, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, pulse * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Callout connector line + label
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba(primary, 0.9 * alphaEnv);
      ctx.beginPath();
      ctx.moveTo(r * 0.78, -r * 0.78);
      ctx.lineTo(r * 1.45, -r * 1.35);
      ctx.lineTo(r * 2.8, -r * 1.35);
      ctx.stroke();

      ctx.font = `800 ${Math.round(baseUnit * 0.032 * scale)}px "Vazirmatn", sans-serif`;
      const tw = ctx.measureText(textLabel).width + 20;
      drawRoundedRectPath(ctx, r * 1.45, -r * 1.35 - 28, tw, 24, 8);
      ctx.fillStyle = "rgba(9,13,22,0.82)";
      ctx.fill();
      ctx.strokeStyle = rgba(primary, 0.8 * alphaEnv);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(textLabel, r * 1.45 + 10, -r * 1.35 - 16);
      ctx.restore();
      break;
    }

    case "text_extrusion_3d": {
      const fontSize = Math.round(baseUnit * 0.115 * scale);
      const layers = Math.max(6, Math.round((litePreview ? 8 : 16) * intensity));
      const dx = Math.cos(rad) * 1.8;
      const dy = Math.sin(rad) * 1.8;
      ctx.save();
      ctx.font = `900 ${fontSize}px "Lalezar", "Vazirmatn", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.translate(cx, cy);
      const wobble = Math.sin(t * 2) * 0.03;
      ctx.rotate(wobble);

      for (let i = layers; i >= 1; i--) {
        const shade = 0.25 + (1 - i / layers) * 0.65;
        ctx.fillStyle = rgba(secondary, shade * alphaEnv);
        ctx.fillText(textLabel, dx * i, dy * i);
      }
      const frontGrad = ctx.createLinearGradient(0, -fontSize / 2, 0, fontSize / 2);
      frontGrad.addColorStop(0, "#ffffff");
      frontGrad.addColorStop(0.42, primary);
      frontGrad.addColorStop(1, secondary);
      ctx.fillStyle = frontGrad;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 18 * intensity;
      ctx.fillText(textLabel, 0, 0);
      ctx.lineWidth = Math.max(1.5, fontSize * 0.025);
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.strokeText(textLabel, 0, 0);
      ctx.restore();
      break;
    }

    case "hologram": {
      ctx.save();
      const tint = rgba(primary, 0.22 * intensity * alphaEnv);
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, width, height);

      // Scanlines
      const gap = litePreview ? 6 : 4;
      ctx.fillStyle = rgba("#000000", 0.26 * Math.min(1.2, intensity));
      for (let y = Math.floor((t * 40) % gap); y < height; y += gap) {
        ctx.fillRect(0, y, width, 1.5);
      }

      // Vertical sweeping scan bar
      const scanY = ((t * 0.45) % 1) * height;
      const sg = ctx.createLinearGradient(0, scanY - 35, 0, scanY + 35);
      sg.addColorStop(0, rgba(primary, 0));
      sg.addColorStop(0.5, rgba(secondary, 0.52 * intensity * alphaEnv));
      sg.addColorStop(1, rgba(primary, 0));
      ctx.fillStyle = sg;
      ctx.fillRect(0, scanY - 35, width, 70);

      // Occasional horizontal glitch slice
      if (Math.sin(t * 17) > 0.72) {
        const gy = seededRand(Math.floor(t * 12)) * height;
        ctx.fillStyle = rgba(primary, 0.35 * alphaEnv);
        ctx.fillRect(0, gy, width, 6 + Math.round(intensity * 6));
      }

      // Outer hologram frame
      ctx.strokeStyle = rgba(primary, 0.55 * alphaEnv);
      ctx.lineWidth = Math.max(2, baseUnit * 0.004);
      ctx.strokeRect(12, 12, width - 24, height - 24);
      ctx.restore();
      break;
    }

    case "portal": {
      const r = baseUnit * (clip.radius ?? 0.33) * scale * (0.94 + Math.sin(t * 3) * 0.04);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalCompositeOperation = "screen";

      // Inner dark-energy vortex
      const core = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.15);
      core.addColorStop(0, rgba(secondary, 0.14 * intensity * alphaEnv));
      core.addColorStop(0.68, rgba(primary, 0.1 * alphaEnv));
      core.addColorStop(0.92, rgba(primary, 0.85 * intensity * alphaEnv));
      core.addColorStop(1, rgba(primary, 0));
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Spinning spark arcs
      const sparkCount = litePreview ? 28 : 64;
      for (let i = 0; i < sparkCount; i++) {
        const a = (i / sparkCount) * Math.PI * 2 + t * 2.8;
        const rr = r * (0.93 + Math.sin(i * 3 + t * 8) * 0.06);
        const sx = Math.cos(a) * rr;
        const sy = Math.sin(a) * rr;
        const tx = Math.cos(a - 0.18) * (rr + 8 + seededRand(i + Math.floor(t * 8)) * 18);
        const ty = Math.sin(a - 0.18) * (rr + 8 + seededRand(i + Math.floor(t * 8)) * 18);
        ctx.strokeStyle = i % 2 === 0 ? rgba(primary, 0.9 * alphaEnv) : rgba(secondary, 0.95 * alphaEnv);
        ctx.lineWidth = Math.max(1.5, baseUnit * 0.004 * (0.7 + seededRand(i) * 0.8));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case "energy": {
      const r = baseUnit * (clip.radius ?? 0.42) * scale;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      // Shockwave aura
      const waveR = r * (0.35 + ((t * 0.8) % 1) * 0.9);
      ctx.strokeStyle = rgba(primary, (1 - ((t * 0.8) % 1)) * 0.75 * intensity * alphaEnv);
      ctx.lineWidth = Math.max(2, baseUnit * 0.008 * intensity);
      ctx.beginPath();
      ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
      ctx.stroke();

      // Lightning arcs radiating from center
      const bolts = litePreview ? 4 : 7;
      for (let i = 0; i < bolts; i++) {
        const a = (i / bolts) * Math.PI * 2 + Math.floor(t * 14) * 0.5 + rad;
        const ex = cx + Math.cos(a) * r;
        const ey = cy + Math.sin(a) * r;
        ctx.strokeStyle = i % 2 === 0 ? rgba(primary, 0.92 * alphaEnv) : rgba(secondary, 0.85 * alphaEnv);
        ctx.lineWidth = Math.max(1.8, baseUnit * 0.005 * intensity);
        ctx.shadowColor = primary;
        ctx.shadowBlur = 14 * intensity;
        drawBolt(ctx, cx, cy, ex, ey, Math.floor(t * 15) + i * 19, 8, 28 * intensity);
      }
      ctx.restore();
      break;
    }

    case "particles_pro": {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const count = Math.round((litePreview ? 32 : 70) * Math.min(1.5, intensity));
      for (let i = 0; i < count; i++) {
        const seed = i + 1;
        const vx = Math.cos(rad) * 0.14 + (seededRand(seed * 2) - 0.5) * 0.25;
        const vy = Math.sin(rad) * 0.14 - 0.12 - seededRand(seed * 3) * 0.22;
        const px = ((seededRand(seed * 5) + vx * t) % 1 + 1) % 1 * width;
        const py = ((seededRand(seed * 7) + vy * t) % 1 + 1) % 1 * height;
        const pr = (2 + seededRand(seed * 11) * 5.5) * scale;
        const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + seed));
        const col = i % 3 === 0 ? secondary : primary;
        // Trail
        ctx.strokeStyle = rgba(col, twinkle * 0.45 * alphaEnv);
        ctx.lineWidth = Math.max(1, pr * 0.6);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - vx * 60, py - vy * 60);
        ctx.stroke();
        // Particle core
        ctx.fillStyle = rgba(col, twinkle * 0.9 * alphaEnv);
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case "liquid_distortion":
    case "turbulent_displace":
    case "displacement_map": {
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        const strips = litePreview ? 22 : clip.kind === "displacement_map" ? 36 : 44;
        const stripH = height / strips;
        const amp =
          (clip.kind === "turbulent_displace" ? 18 : clip.kind === "displacement_map" ? 14 : 11) *
          intensity *
          scale;
        ctx.save();
        for (let i = 0; i < strips; i++) {
          const sy = i * stripH;
          const phase =
            clip.kind === "turbulent_displace"
              ? Math.sin(i * 0.8 + t * 7.5) * Math.cos(i * 0.35 - t * 4.2)
              : clip.kind === "displacement_map"
              ? (seededRand(Math.floor(i / 2) + Math.floor(t * 6)) - 0.5) * 2
              : Math.sin(i * 0.42 + t * 4.4);
          const dx = phase * amp * alphaEnv;
          ctx.drawImage(sc.canvas, 0, sy, width, stripH + 1, dx, sy, width, stripH + 1);
        }
        ctx.restore();
      }
      break;
    }

    case "clone_echo":
    case "echo_trail": {
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        const copies = litePreview ? 3 : 5;
        const dx = Math.cos(rad) * 18 * intensity;
        const dy = Math.sin(rad) * 12 * intensity;
        ctx.save();
        for (let i = copies; i >= 1; i--) {
          const frac = i / copies;
          ctx.globalAlpha = (1 - frac * 0.72) * 0.42 * alphaEnv;
          ctx.globalCompositeOperation = clip.kind === "echo_trail" ? "screen" : "source-over";
          const wobbleX = Math.sin(t * 3 + i) * 6;
          ctx.drawImage(
            sc.canvas,
            dx * i + wobbleX,
            dy * i,
            width * (1 + (scale - 1) * frac),
            height * (1 + (scale - 1) * frac)
          );
        }
        if (clip.kind === "echo_trail") {
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = 0.16 * intensity * alphaEnv;
          ctx.fillStyle = primary;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.restore();
      }
      break;
    }

    case "parallax_3d": {
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        const driftX = Math.sin(t * 0.9) * width * 0.035 * intensity;
        const driftY = Math.cos(t * 0.7) * height * 0.02 * intensity;
        ctx.save();
        // Background layer pushes back gently
        ctx.drawImage(
          sc.canvas,
          -driftX - width * 0.04,
          -driftY - height * 0.04,
          width * 1.08,
          height * 1.08
        );
        // Foreground focal ellipse zooms forward with opposite parallax
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, width * 0.34 * scale, height * 0.4 * scale, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(
          sc.canvas,
          driftX * 0.85 - width * 0.06,
          driftY * 0.85 - height * 0.06,
          width * 1.12,
          height * 1.12
        );
        ctx.restore();
        ctx.restore();
      }
      break;
    }

    case "cinematic_reveal": {
      const open = Math.min(1, progress * 1.6);
      const ease = 1 - Math.pow(1 - open, 3);
      const barH = (height / 2) * (1 - ease);
      ctx.save();
      ctx.fillStyle = "#040712";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);

      // Glowing slit lines
      if (open < 0.98) {
        ctx.fillStyle = rgba(primary, (1 - ease * 0.7) * intensity);
        ctx.fillRect(0, barH - 2, width, 4);
        ctx.fillRect(0, height - barH - 2, width, 4);
      }

      if (textLabel) {
        ctx.globalAlpha = ease * alphaEnv;
        ctx.font = `900 ${Math.round(baseUnit * 0.08 * scale)}px "Lalezar", "Vazirmatn", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = secondary;
        ctx.shadowBlur = 20 * intensity;
        ctx.fillStyle = primary;
        ctx.fillText(textLabel, cx, cy);
      }
      ctx.restore();
      break;
    }

    case "deep_glow": {
      const r = baseUnit * (clip.radius ?? 0.45) * scale;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const g1 = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
      g1.addColorStop(0, rgba(primary, 0.52 * intensity * alphaEnv));
      g1.addColorStop(0.5, rgba(secondary, 0.24 * intensity * alphaEnv));
      g1.addColorStop(1, rgba(secondary, 0));
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      if (!litePreview) {
        const sc = getScratchCanvas(width, height);
        if (sc) {
          sc.ctx.filter = "blur(14px) brightness(1.35)";
          sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
          ctx.globalAlpha = 0.28 * Math.min(1.4, intensity) * alphaEnv;
          ctx.drawImage(sc.canvas, 0, 0, width, height);
        }
      }
      ctx.restore();
      break;
    }

    case "long_shadow": {
      const fontSize = Math.round(baseUnit * 0.1 * scale);
      const len = Math.round((litePreview ? 18 : 34) * intensity);
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      ctx.save();
      ctx.font = `900 ${fontSize}px "Lalezar", "Vazirmatn", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = len; i >= 1; i--) {
        ctx.fillStyle = rgba(secondary, 0.09 + (1 - i / len) * 0.16);
        ctx.fillText(textLabel, cx + dx * i * 1.4, cy + dy * i * 1.4);
      }
      ctx.fillStyle = rgba(primary, alphaEnv);
      ctx.fillText(textLabel, cx, cy);
      ctx.restore();
      break;
    }

    case "motion_blur_pro": {
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        const taps = litePreview ? 5 : 9;
        const dist = 16 * intensity;
        ctx.save();
        for (let i = 1; i <= taps; i++) {
          const offset = (i / taps - 0.5) * dist * 2;
          ctx.globalAlpha = (1 / taps) * 0.72 * alphaEnv;
          ctx.drawImage(sc.canvas, Math.cos(rad) * offset, Math.sin(rad) * offset, width, height);
        }
        ctx.restore();
      }
      break;
    }

    case "chromatic_aberration": {
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        const shift = (4 + Math.sin(t * 4) * 2) * intensity * scale;
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.28 * Math.min(1.4, intensity) * alphaEnv;
        ctx.drawImage(sc.canvas, Math.cos(rad) * shift, Math.sin(rad) * shift, width, height);
        ctx.fillStyle = rgba(primary, 0.12 * intensity);
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(sc.canvas, -Math.cos(rad) * shift, -Math.sin(rad) * shift, width, height);
        ctx.fillStyle = rgba(secondary, 0.12 * intensity);
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      break;
    }

    case "gaussian_blur": {
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        const blurPx = Math.max(2, Math.round((litePreview ? 5 : 10) * intensity));
        ctx.save();
        ctx.filter = `blur(${blurPx}px)`;
        ctx.globalAlpha = Math.min(1, 0.72 * intensity * alphaEnv);
        ctx.drawImage(sc.canvas, 0, 0, width, height);
        ctx.restore();
      }
      break;
    }

    case "roughen_edges": {
      ctx.save();
      const border = Math.max(12, baseUnit * 0.055 * intensity);
      ctx.strokeStyle = rgba(primary, 0.92 * alphaEnv);
      ctx.lineWidth = border;
      ctx.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * width;
        const j = (seededRand(i + Math.floor(t * 4)) - 0.5) * border * 0.7;
        if (i === 0) ctx.moveTo(x, j);
        else ctx.lineTo(x, j);
      }
      for (let i = 0; i <= steps; i++) {
        const y = (i / steps) * height;
        const j = (seededRand(i + 40 + Math.floor(t * 4)) - 0.5) * border * 0.7;
        ctx.lineTo(width + j, y);
      }
      for (let i = steps; i >= 0; i--) {
        const x = (i / steps) * width;
        const j = (seededRand(i + 80 + Math.floor(t * 4)) - 0.5) * border * 0.7;
        ctx.lineTo(x, height + j);
      }
      for (let i = steps; i >= 0; i--) {
        const y = (i / steps) * height;
        const j = (seededRand(i + 120 + Math.floor(t * 4)) - 0.5) * border * 0.7;
        ctx.lineTo(j, y);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = rgba(secondary, 0.45 * alphaEnv);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case "fractal_noise": {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const puffs = litePreview ? 12 : 24;
      for (let i = 0; i < puffs; i++) {
        const nx = ((seededRand(i * 3.1) + t * 0.04 * (i % 2 === 0 ? 1 : -1)) % 1 + 1) % 1 * width;
        const ny = ((seededRand(i * 7.3) + t * 0.025) % 1 + 1) % 1 * height;
        const nr = baseUnit * (0.14 + seededRand(i * 5.7) * 0.24) * scale;
        const g = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
        g.addColorStop(0, rgba(primary, 0.16 * intensity * alphaEnv));
        g.addColorStop(1, rgba(secondary, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case "radial_blur": {
      const sc = getScratchCanvas(width, height);
      if (sc) {
        sc.ctx.drawImage(ctx.canvas, 0, 0, width, height);
        const layers = litePreview ? 4 : 7;
        ctx.save();
        for (let i = 1; i <= layers; i++) {
          const z = 1 + i * 0.024 * intensity;
          ctx.globalAlpha = (1 / layers) * 0.65 * alphaEnv;
          ctx.drawImage(
            sc.canvas,
            cx - cx * z,
            cy - cy * z,
            width * z,
            height * z
          );
        }
        ctx.restore();
      }
      break;
    }

    case "eye_trace": {
      const r = baseUnit * (clip.radius ?? 0.24) * scale;
      ctx.save();
      // Spotlight mask dimming peripheral area so viewer's eye locks on focal point
      const spot = ctx.createRadialGradient(cx, cy, r * 0.65, cx, cy, Math.max(width, height) * 0.72);
      spot.addColorStop(0, "rgba(0,0,0,0)");
      spot.addColorStop(0.45, rgba(secondary, 0.35 * Math.min(1.4, intensity) * alphaEnv));
      spot.addColorStop(1, rgba(secondary, 0.76 * Math.min(1.2, intensity) * alphaEnv));
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, width, height);

      // Subtle animated guide ring
      const pulse = 1 + Math.sin(t * 4) * 0.05;
      ctx.strokeStyle = rgba(primary, 0.88 * alphaEnv);
      ctx.lineWidth = Math.max(2, baseUnit * 0.005);
      ctx.shadowColor = primary;
      ctx.shadowBlur = 12 * intensity;
      ctx.beginPath();
      ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Leading arrow line from lower center toward focus point
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -t * 36;
      ctx.beginPath();
      ctx.moveTo(width * 0.5, height * 0.92);
      ctx.quadraticCurveTo((width * 0.5 + cx) * 0.5, height * 0.72, cx, cy + r * 1.05);
      ctx.stroke();
      ctx.restore();
      break;
    }
  }

  ctx.restore();
}
