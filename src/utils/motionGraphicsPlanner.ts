import type {
  AnimatedOverlayClip,
  AnimatedOverlayKind,
  EffectId,
  FilterId,
  FxLayerClip,
  OverlayAnimationId,
  SfxEvent,
  SfxId,
  TextOverlay,
  TextStyleId,
  TransitionClip,
  TransitionId,
} from "../types/editor";
import { DEFAULT_TRACK_IDS } from "./multitrackOps.ts";

export type MotionGraphicsStyleId =
  | "random_auto"
  | "viral_kinetic"
  | "gaming_pulse"
  | "cinematic_minimal"
  | "news_lower_third"
  | "neon_pop";

export interface MotionGraphicsStylePreset {
  id: MotionGraphicsStyleId;
  label: string;
  shortDesc: string;
  accentHex: string;
  defaultPrompt: string;
}

export const MOTION_GRAPHICS_STYLES: MotionGraphicsStylePreset[] = [
  {
    id: "random_auto",
    label: "هوشمند / رندوم",
    shortDesc: "ترکیب خودکار بهترین موشن‌گرافیک، تیتر و ترنزیشن بر اساس محتوا",
    accentHex: "#F59E0B",
    defaultPrompt:
      "این ویدیو رو با موشن‌گرافیک خفن و متنوع مثل شورت ویدیوی وایرال ادیت بزن: تیترهای کینتیک فارسی، زوم و لرزش‌های بجا، ترنزیشن مدرن و افکت‌های صوتی هماهنگ.",
  },
  {
    id: "viral_kinetic",
    label: "کینتیک وایرال (شورتز)",
    shortDesc: "تیترهای درشت پرشی، زوم سریع، خطوط شوک و ریتم تند",
    accentHex: "#FB923C",
    defaultPrompt:
      "تیترهای کوتاه کینتیک فارسی با ورود elastic_pop/whip_zoom، زوم ضربه‌ای punch_in روی لحظات کلیدی، خطوط سرعت و افکت صوتی whoosh/pop بگذار.",
  },
  {
    id: "gaming_pulse",
    label: "گیمینگ و انرژی بالا",
    shortDesc: "نئون، گلیچ، RGB، صاعقه، ضربه باس و انیمیشن‌های پرانرژی",
    accentHex: "#34D399",
    defaultPrompt:
      "حس گیمینگ و هایلایت خفن بساز: افکت‌های rgb_split و glitch، ترنزیشن zoom_punch و neon_sweep، پوشش‌های lightning_bolt/speed_lines و صدای bass_drop.",
  },
  {
    id: "cinematic_minimal",
    label: "سینمایی و تمیز",
    shortDesc: "تایتل‌های شیک، نشت نور نرم، کادر تمیز و ترنزیشن‌های روان",
    accentHex: "#FDE68A",
    defaultPrompt:
      "تایتل‌های مینیمال سینمایی با فونت Sahel/Amiri، نور گرم light_leak، زوم آرام cinematic_zoom و ترنزیشن‌های نرم bokeh_fade/cinematic_dip بساز.",
  },
  {
    id: "news_lower_third",
    label: "کارت توضیح و خبری",
    shortDesc: "کارت‌های پایین صفحه، باکس‌های شیشه‌ای و تیترهای خوانا",
    accentHex: "#60A5FA",
    defaultPrompt:
      "کارت‌های lower_third و glass_card مرتب برای معرفی نکات کلیدی، برچسب breaking_news در شروع و تایپ تدریجی typewriter برای توضیحات بگذار.",
  },
  {
    id: "neon_pop",
    label: "نئون و پاپ مدرن",
    shortDesc: "درخشش رنگی، کاغذ رنگی، فشفشه و تایپوگرافی مدرن",
    accentHex: "#F472B6",
    defaultPrompt:
      "افکت‌های شاد و نئونی با neon_glow و gradient_pop، فشفشه یا کاغذ رنگی سبک روی اوج ویدیو و ترنزیشن‌های چشم‌گیر fire_line/eclipse_expand بساز.",
  },
];

export interface MotionGraphicsPlan {
  summary: string;
  styleUsed: MotionGraphicsStyleId;
  textOverlays: TextOverlay[];
  fxClips: FxLayerClip[];
  transitionClips: TransitionClip[];
  animatedOverlays: AnimatedOverlayClip[];
  sfxEvents: SfxEvent[];
}

export interface MotionGraphicsSanitizeOptions {
  duration: number;
  styleId?: MotionGraphicsStyleId;
  intensity?: number; // 0.3..1.5
  includeAtmosphere?: boolean;
  includeTransitions?: boolean;
  includeSfx?: boolean;
  allowedTextStyles: Set<string>;
  allowedEffects: Set<string>;
  allowedFilters: Set<string>;
  allowedTransitions: Set<string>;
  allowedOverlays: Set<string>;
  allowedSfx: Set<string>;
  allowedAnimations?: Set<string>;
  idPrefix?: string;
}

const DEFAULT_ALLOWED_ANIMS = new Set<string>([
  "none",
  "pop",
  "bounce",
  "shake",
  "spin",
  "scale_zoom",
  "slide_up",
  "slide_left",
  "slide_right",
  "slide_down",
  "slide",
  "fade",
  "rotate_3d",
  "typewriter",
  "word_by_word",
  "combo_epic",
  "blur_slide",
  "elastic_pop",
  "whip_zoom",
  "glitch_flash",
  "flip_3d",
  "vapor_fade",
  "wave_float",
  "stamp_drop",
]);

const DEFAULT_FONT_MAP = new Map<string, string>([
  ["Lalezar", '"Lalezar", "Vazirmatn", sans-serif'],
  ["Vazirmatn", '"Vazirmatn", sans-serif'],
  ["Sahel", '"Sahel", "Vazirmatn", sans-serif'],
  ["Samim", '"Samim", "Vazirmatn", sans-serif'],
  ["Shabnam", '"Shabnam", "Vazirmatn", sans-serif'],
  ["Changa", '"Changa", "Vazirmatn", sans-serif'],
  ["Baloo Bhaijaan 2", '"Baloo Bhaijaan 2", "Lalezar", sans-serif'],
  ["Markazi Text", '"Markazi Text", "Amiri", serif'],
  ["Readex Pro", '"Readex Pro", "Vazirmatn", sans-serif'],
  ["Amiri", '"Amiri", serif'],
  ["Vazir Code", '"Vazir Code", "JetBrains Mono", monospace'],
]);

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Pure sanitizer for AI-generated Motion Graphics plans.
 * Ensures every overlay, FX clip, transition, animated layer, and SFX event
 * has valid IDs, clamped non-negative timeline bounds, and scaled intensity.
 */
export function sanitizeMotionGraphicsPlan(
  raw: Record<string, unknown> | null | undefined,
  options: MotionGraphicsSanitizeOptions
): MotionGraphicsPlan {
  const safeDuration = Math.max(1, Number(options.duration) || 60);
  const intensityScale = clampNum(options.intensity, 0.35, 1.5, 1);
  const prefix = options.idPrefix || `mg-${Date.now()}`;
  const animSet = options.allowedAnimations || DEFAULT_ALLOWED_ANIMS;

  const styleUsed: MotionGraphicsStyleId = MOTION_GRAPHICS_STYLES.some(
    (s) => s.id === options.styleId
  )
    ? (options.styleId as MotionGraphicsStyleId)
    : "random_auto";

  const textOverlays: TextOverlay[] = (
    Array.isArray(raw?.textOverlays) ? raw!.textOverlays : []
  )
    .map((item, idx): TextOverlay | null => {
      const t = item as Record<string, unknown>;
      const text = typeof t?.text === "string" ? t.text.trim().slice(0, 100) : "";
      if (!text) return null;
      const start = clampNum(t.start, 0, Math.max(0, safeDuration - 0.4), 0);
      const end = clampNum(
        t.end,
        Math.min(safeDuration, start + 0.6),
        safeDuration,
        Math.min(safeDuration, start + 2.4)
      );
      const styleRaw = String(t.style || "bold_pop");
      const style: TextStyleId = options.allowedTextStyles.has(styleRaw)
        ? (styleRaw as TextStyleId)
        : "bold_pop";
      const animInRaw = String(t.animIn || "elastic_pop");
      const animOutRaw = String(t.animOut || "fade");
      const fontKey = typeof t.fontFamily === "string" ? t.fontFamily.trim() : "";
      const resolvedFont =
        DEFAULT_FONT_MAP.get(fontKey) ||
        (fontKey.includes("sans-serif") || fontKey.includes("serif")
          ? fontKey
          : undefined);
      const safeColor =
        typeof t.customColor === "string" && /^#[0-9a-fA-F]{6}$/.test(t.customColor.trim())
          ? t.customColor.trim()
          : undefined;

      return {
        id: `${prefix}-txt-${idx}`,
        trackId: DEFAULT_TRACK_IDS.text,
        start: Number(start.toFixed(2)),
        end: Number(Math.max(start + 0.4, end).toFixed(2)),
        text,
        style,
        x: Number(clampNum(t.x, 0.14, 0.86, 0.5).toFixed(2)),
        y: Number(clampNum(t.y, 0.12, 0.88, idx % 2 === 0 ? 0.2 : 0.78).toFixed(2)),
        scale: Number(clampNum(t.scale, 0.65, 1.85, 1.08).toFixed(2)),
        customColor: safeColor,
        fontFamily: resolvedFont,
        animIn: (animSet.has(animInRaw) ? animInRaw : "pop") as OverlayAnimationId,
        animOut: (animSet.has(animOutRaw) ? animOutRaw : "fade") as OverlayAnimationId,
        animDuration: Number(clampNum(t.animDuration, 0.15, 0.9, 0.35).toFixed(2)),
        animIntensity: Number(
          clampNum((Number(t.animIntensity) || 1) * intensityScale, 0.4, 1.8, 1.0).toFixed(2)
        ),
        aevfxStyle:
          typeof t.aevfxStyle === "string" &&
          [
            "none",
            "liquid_glass",
            "light_sweep",
            "ground_shadow_3d",
            "camera_perspective_3d",
            "text_extrusion_3d",
            "long_shadow",
            "deep_glow",
            "cinematic_reveal",
            "hologram",
            "roughen_edges",
          ].includes(t.aevfxStyle)
            ? (t.aevfxStyle as TextOverlay["aevfxStyle"])
            : undefined,
      };
    })
    .filter((x): x is TextOverlay => x !== null);

  const fxClips: FxLayerClip[] = (
    Array.isArray(raw?.fxClips) ? raw!.fxClips : []
  )
    .map((item, idx): FxLayerClip | null => {
      const f = item as Record<string, unknown>;
      const effRaw = String(f?.effect || "");
      if (!effRaw || effRaw === "none" || !options.allowedEffects.has(effRaw)) {
        return null;
      }
      const start = clampNum(f.start, 0, Math.max(0, safeDuration - 0.4), 0);
      const end = clampNum(
        f.end,
        Math.min(safeDuration, start + 0.5),
        safeDuration,
        Math.min(safeDuration, start + 2.2)
      );
      const filterRaw = typeof f.filter === "string" ? f.filter : "";
      const filter: FilterId | undefined =
        filterRaw && filterRaw !== "none" && options.allowedFilters.has(filterRaw)
          ? (filterRaw as FilterId)
          : undefined;
      return {
        id: `${prefix}-fx-${idx}`,
        trackId: DEFAULT_TRACK_IDS.fx,
        effect: effRaw as EffectId,
        filter,
        label:
          typeof f.label === "string" && f.label.trim()
            ? f.label.trim().slice(0, 32)
            : effRaw,
        start: Number(start.toFixed(2)),
        end: Number(Math.max(start + 0.4, end).toFixed(2)),
        intensity: Number(
          clampNum((Number(f.intensity) || 0.85) * intensityScale, 0.25, 1.5, 0.85).toFixed(2)
        ),
      };
    })
    .filter((x): x is FxLayerClip => x !== null);

  const transitionClips: TransitionClip[] =
    options.includeTransitions === false
      ? []
      : (Array.isArray(raw?.transitionClips) ? raw!.transitionClips : [])
          .map((item, idx): TransitionClip | null => {
            const tr = item as Record<string, unknown>;
            const trRaw = String(tr?.transition || "");
            if (!trRaw || trRaw === "cut" || !options.allowedTransitions.has(trRaw)) {
              return null;
            }
            const start = clampNum(tr.start, 0, Math.max(0, safeDuration - 0.3), 0);
            const end = clampNum(
              tr.end,
              Math.min(safeDuration, start + 0.25),
              safeDuration,
              Math.min(safeDuration, start + 0.65)
            );
            return {
              id: `${prefix}-tr-${idx}`,
              trackId: DEFAULT_TRACK_IDS.transition,
              transition: trRaw as TransitionId,
              label:
                typeof tr.label === "string" && tr.label.trim()
                  ? tr.label.trim().slice(0, 32)
                  : trRaw,
              start: Number(start.toFixed(2)),
              end: Number(Math.max(start + 0.25, end).toFixed(2)),
            };
          })
          .filter((x): x is TransitionClip => x !== null);

  const animatedOverlays: AnimatedOverlayClip[] =
    options.includeAtmosphere === false
      ? []
      : (Array.isArray(raw?.animatedOverlays) ? raw!.animatedOverlays : [])
          .map((item, idx): AnimatedOverlayClip | null => {
            const ov = item as Record<string, unknown>;
            const kindRaw = String(ov?.kind || "");
            if (!kindRaw || !options.allowedOverlays.has(kindRaw)) {
              return null;
            }
            const start = clampNum(ov.start, 0, Math.max(0, safeDuration - 0.5), 0);
            const end = clampNum(
              ov.end,
              Math.min(safeDuration, start + 0.8),
              safeDuration,
              Math.min(safeDuration, start + 3.5)
            );
            return {
              id: `${prefix}-ov-${idx}`,
              trackId: DEFAULT_TRACK_IDS.overlay,
              kind: kindRaw as AnimatedOverlayKind,
              label:
                typeof ov.label === "string" && ov.label.trim()
                  ? ov.label.trim().slice(0, 32)
                  : kindRaw,
              start: Number(start.toFixed(2)),
              end: Number(Math.max(start + 0.5, end).toFixed(2)),
              opacity: Number(clampNum(ov.opacity, 0.2, 1, 0.82).toFixed(2)),
              intensity: Number(
                clampNum((Number(ov.intensity) || 0.9) * intensityScale, 0.25, 1.5, 0.9).toFixed(2)
              ),
              speed: Number(clampNum(ov.speed, 0.3, 2.5, 1).toFixed(2)),
            };
          })
          .filter((x): x is AnimatedOverlayClip => x !== null);

  const sfxEvents: SfxEvent[] =
    options.includeSfx === false
      ? []
      : (Array.isArray(raw?.sfxEvents) ? raw!.sfxEvents : [])
          .map((item, idx): SfxEvent | null => {
            const s = item as Record<string, unknown>;
            const sfxRaw = String(s?.sfxId || "");
            if (!sfxRaw || !options.allowedSfx.has(sfxRaw)) {
              return null;
            }
            return {
              id: `${prefix}-sfx-${idx}`,
              trackId: DEFAULT_TRACK_IDS.sfx,
              time: Number(clampNum(s.time, 0, Math.max(0, safeDuration - 0.1), 0).toFixed(2)),
              sfxId: sfxRaw as SfxId,
              volume: Number(
                clampNum((Number(s.volume) || 0.72) * Math.min(1.15, intensityScale), 0.15, 1, 0.72).toFixed(2)
              ),
              label:
                typeof s.label === "string" && s.label.trim()
                  ? s.label.trim().slice(0, 32)
                  : sfxRaw,
              durationScale: Number(clampNum(s.durationScale, 0.5, 2, 1).toFixed(2)),
            };
          })
          .filter((x): x is SfxEvent => x !== null);

  return {
    summary:
      typeof raw?.summary === "string" && raw.summary.trim()
        ? raw.summary.trim().slice(0, 500)
        : "پکیج موشن‌گرافیک با موفقیت طراحی شد.",
    styleUsed,
    textOverlays,
    fxClips,
    transitionClips,
    animatedOverlays,
    sfxEvents,
  };
}

/**
 * Merges a motion graphics plan into existing timeline layers without wiping user work
 * when mode === "append", or replaces only motion layers when mode === "replace".
 */
export function mergeMotionGraphicsIntoState<
  T extends {
    textOverlays: TextOverlay[];
    fxClips?: FxLayerClip[];
    transitionClips?: TransitionClip[];
    animatedOverlays?: AnimatedOverlayClip[];
    sfxEvents: SfxEvent[];
  },
>(prev: T, plan: MotionGraphicsPlan, mode: "append" | "replace" = "append"): T {
  if (mode === "replace") {
    return {
      ...prev,
      textOverlays: plan.textOverlays,
      fxClips: plan.fxClips,
      transitionClips: plan.transitionClips,
      animatedOverlays: plan.animatedOverlays,
      sfxEvents: plan.sfxEvents,
    };
  }
  return {
    ...prev,
    textOverlays: [...prev.textOverlays, ...plan.textOverlays],
    fxClips: [...(prev.fxClips || []), ...plan.fxClips],
    transitionClips: [...(prev.transitionClips || []), ...plan.transitionClips],
    animatedOverlays: [...(prev.animatedOverlays || []), ...plan.animatedOverlays],
    sfxEvents: [...prev.sfxEvents, ...plan.sfxEvents],
  };
}
