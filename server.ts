import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import {
  mapFriendlyAiError,
  safeParseJsonObject,
  sanitizeHookRetentionResponse,
  sanitizeShortsList,
} from "./src/utils/aiResponse.ts";
import {
  MOTION_GRAPHICS_STYLES,
  sanitizeMotionGraphicsPlan,
  type MotionGraphicsStyleId,
} from "./src/utils/motionGraphicsPlanner.ts";
import {
  STUDIO_FAST_CANDIDATES,
  STUDIO_REASONING_CANDIDATES,
  createInteractionWithFallback,
  registerTadvinBinRoutes,
} from "./server/tadvinbinRoutes.ts";
import {
  buildOfflineContentScenario,
  getTechniqueById,
  parseScriptToMotionScenes,
} from "./src/utils/contentStudio.ts";
import type { SfxId, TransitionId } from "./src/types/editor.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const distDir = path.resolve(__dirname, "dist");
const isDevScript =
  process.env.npm_lifecycle_event === "dev" ||
  process.env.NODE_ENV === "development";
const isProduction =
  !isDevScript &&
  (process.env.NODE_ENV === "production" ||
    fs.existsSync(path.join(distDir, "index.html")));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const AVAILABLE_FILTERS = [
  "none",
  "cinematic",
  "vibrant",
  "vintage",
  "noir",
  "warm",
  "cool",
  "dreamy",
  "contrast",
];

const AVAILABLE_EFFECTS = [
  "none",
  "zoom_in",
  "zoom_out",
  "punch_in",
  "cinematic_zoom",
  "velocity_zoom",
  "whip_pan",
  "motion_blur",
  "shake",
  "glitch",
  "rgb_split",
  "flash",
  "light_leaks",
  "smoke",
  "lightning",
  "explosion",
  "particles",
  "cartoon_meme",
  "vignette",
  "letterbox",
  "blur_pulse",
];

const AVAILABLE_TRANSITIONS = [
  "cut",
  "fade",
  "zoom",
  "flash",
  "wipe_left",
  "wipe_right",
  "whip_left",
  "whip_right",
  "light_leak",
  "glitch",
  "page_curl",
  "circular_reveal",
  "radial_wipe",
  "zoom_blur",
  "split_screen",
  "morph",
  "smooth_warp",
  "film_burn",
  "liquid",
  "perspective",
  "blur_cross",
  "zoom_punch",
  "rgb_warp",
  "flip_page",
  "flash_cut",
  "slide_up",
  "slide_down",
  "cinematic_dip",
  "slash_reveal",
  "dreamy_halo",
  "raindrops_tr",
  "ink_bloom",
  "diamond_zoom",
  "retro_flicker",
  "black_flash",
  "vintage_film_tr",
  "shake_tr",
  "snow_morph",
  "damaged_tape",
  "horizontal_open",
  "bokeh_fade",
  "camera_focus",
  "sunset_glow",
  "smoke_unveil",
  "neon_sweep",
  "vertical_close",
  "tv_on",
  "eclipse_expand",
  "vertical_blur",
  "scan_flash",
  "fire_line",
  "square_shrink",
];

const AVAILABLE_SFX = [
  "whoosh",
  "boom",
  "bass_drop",
  "cinematic_impact",
  "dramatic_hit",
  "riser",
  "pop",
  "badumtss",
  "funny_boing",
  "record_scratch",
  "sad_trombone",
  "levelup",
  "glitch_sfx",
  "suspense",
  "shutter",
  "beep",
  "applause",
  "crowd_cheer",
  "typewriter",
  "rewind",
  "laugh_track",
  "gasp_shock",
  "mario_lose_retro",
  "whistle_ref",
  "goal_horn",
  "sad_fail_buzz",
  "bonk_hit",
  "punch_hit",
  "vinyl_stop",
  "airhorn",
  "camera_zoom",
  "coin_pickup",
  "victory_fanfare",
  "countdown_beep",
  "heartbeat",
  "censor_multi",
  "evil_laugh_synth",
  "whoosh_deep",
  "natural_applause",
  "footsteps_gravel",
  "door_knock",
  "page_flip",
  "camera_shutter_pro",
  "wind_gust",
  // 15 real uploaded MP3 SFX
  "mp3_wow",
  "mp3_wasted",
  "mp3_suspence",
  "mp3_stomp_logo",
  "mp3_sneaky",
  "mp3_scream",
  "mp3_sad_violin",
  "mp3_sad_piano",
  "mp3_run",
  "mp3_party_time",
  "mp3_investigation",
  "mp3_fun_play",
  "mp3_fun_thinking",
  "mp3_fail",
  "mp3_crickets",
  // Animals, cars, typing, game over, talking, weather, fireworks, cash
  "animal_cat_meow",
  "animal_dog_bark",
  "animal_duck_quack",
  "animal_bird_chirp",
  "car_horn",
  "car_engine_rev",
  "car_tire_screech",
  "typing_mechanical",
  "typing_phone_tap",
  "typing_fast_burst",
  "gameover_classic",
  "gameover_powerdown",
  "gameover_buzzer",
  "voice_mumble_talk",
  "voice_huh_question",
  "voice_radio_chatter",
  "weather_rain_loop",
  "weather_thunder",
  "fx_firework_pop",
  "sfx_cash_register",
];

const AVAILABLE_MEMES = [
  "shocked_cat",
  "cool_dog",
  "mind_blown",
  "popcorn_raccoon",
  "side_eye_dog",
  "crying_laugh",
  "evil_genius",
  "chill_chaos",
  "wait_what",
  "to_be_continued",
  "pashmam",
  "verified",
  "rip_card",
  "lets_go",
  "oh_no",
  "like_sub",
  "che_shod",
  "khodaya_shokr",
  "sokoot",
  "bakht",
  "bacheha_in",
  "alaki",
  "khalas",
  "be_khoda",
  "en_emotional_damage",
  "en_bruh",
  "en_wasted",
  "en_no_cap",
  "en_skill_issue",
  "en_sus",
  "en_gg",
  "en_directed_by",
  "stk_fire",
  "stk_100",
  "stk_trophy",
  "stk_skull",
  "stk_crown",
  "stk_alarm",
  "stk_clown",
  "stk_heart",
  "stk_money",
  "stk_star",
  "sh_fa_stop",
  "sh_fa_plot_twist",
  "sh_fa_secret",
  "sh_fa_legend",
  "sh_fa_mistake",
  "sh_en_hold_up",
  "sh_en_wait_what",
  "sh_en_boom_fact",
  "sh_en_real_talk",
  "sh_en_ratio",
];

const AVAILABLE_TEXT_STYLES = [
  "bold_pop",
  "subtitle",
  "lower_third",
  "meme_top",
  "cinematic_title",
  "callout",
  "neon_glow",
  "comic_burst",
  "handwritten_tag",
  "breaking_news",
];

const AVAILABLE_CATEGORIES = [
  "goal",
  "chance",
  "lineup",
  "table",
  "reaction",
  "intro",
  "rules",
  "countdown",
  "climax",
  "fail",
  "laugh",
  "buy",
  "dialogue",
  "other",
];

const AVAILABLE_RAMP_PRESETS = [
  "none",
  "montage",
  "hero_slow",
  "bullet_time",
  "flash_in",
  "flash_out",
  "jump_cut",
];

const AVAILABLE_CHANNEL_MODES = [
  "general",
  "football",
  "boardgame",
  "eating",
  "jokes",
  "shopping",
  "dubbing",
  "vlog",
  "reaction",
  "podcast",
  "tech",
  "horror",
  "cooking",
];

const CHANNEL_MODE_HINTS: Record<string, string> = {
  general:
    "حالت عمومی / رندوم بدون مدل خاص کانال (به‌ویژه ویدیوهای کوتاه زیر ۵ دقیقه مثل ریلز، شورتز و کلیپ‌های متنوع). هیچ قالب ثابتی را تحمیل نکن؛ بر اساس متن دستور و محتوای ویدیو بهترین ریتم، کات، موشن‌گرافیک، ترنزیشن، زوم و صداگذاری را هوشمندانه انتخاب کن.",
  football:
    "سبک فوتبالی/PES و چالش «نجات منچستر / شیاطین سرخ» با دو دوربین گیم‌پلی + فیس‌کم دونفره. گل‌ها و فرصت‌های حساس را پررنگ کن، روی گل‌ها رمپ hero_slow بگذار، ترکیب و جدول را کوتاه و gameplay_full بگذار.",
  boardgame:
    "سبک بازی رومیزی (Board Games) دونفره/گروهی با تمرکز روی بلوف، کل‌کل، خیانت، سوتی‌ها و برد نهایی. توضیح قوانین را کوتاه یا montage کن و روی خیانت‌ها pip_zoom یا facecam_full با رمپ hero_slow بگذار.",
  eating:
    "سبک چالش «کی سریع‌تر می‌خوره؟» با شمارش معکوس، رقابت تایم‌لپس (رمپ montage یا flash_in)، لحظات گیر کردن و واکنش طنز (hero_slow) و اعلام پرانرژی برنده.",
  jokes:
    "سبک چالش «جوک‌های چرت و پرتی و نخندیدن» با تأکید روی تایمینگ کمدی، سکوت معذب‌کننده (فیلتر noir + رمپ bullet_time)، افکت badumtss/rewind و انفجار خنده دونفره.",
  shopping:
    "سبک چالش «بهترین خرید با کمترین هزینه» با بودجه‌بندی، گشت‌وگذار سریع (رمپ flash_in یا montage)، مقایسه قیمت و فاکتورها با lower_third و معرفی برنده اقتصادی.",
  dubbing:
    "سبک دوبله خنده‌دار فیلم‌های کوتاه با فیلتر سینمایی، کادر letterbox، دیالوگ‌های کمدی، افکت صوتی boom/shutter، رمپ hero_slow روی اوج دیالوگ و پشت‌صحنه خنده در انتها.",
  vlog:
    "سبک ولاگ روزمره با ریتم روان، کات طبیعی، کوتاه کردن رفت‌وآمدهای تکراری با رمپ montage و نگه داشتن لحظات صمیمی و داستانی.",
  reaction:
    "سبک ری‌اکشن و کامنتری با تأکید روی واکنش چهره (pip_zoom/facecam_full)، فریز-فریم، بازپخش کوتاه و میم‌های بجا.",
  podcast:
    "سبک پادکست و گفتگو با تمرکز روی جملات طلایی، حذف تپق و مکث، کات‌های تمیز بدون اغراق در افکت و زیرنویس خوانا.",
  tech:
    "سبک تکنولوژی و بررسی با ادیت مینیمال، شروع سریع با نتیجه تست، تیترهای مشخصات lower_third و جمع‌بندی صریح.",
  horror:
    "سبک رازآلود و ترسناک با رنگ تیره، تعلیق حساب‌شده، مکث هدفمند قبل از پیچش داستان و پرهیز از میم‌های بی‌ربط.",
  cooking:
    "سبک آشپزی و تست غذا با نمایش نتیجه در ابتدا، تایم‌لپس منظم مراحل و واکنش واقعی هنگام تست طعم.",
};

const AVAILABLE_CAM_MODES = [
  "pip",
  "pip_zoom",
  "facecam_full",
  "gameplay_full",
];

const AVAILABLE_AEVFX = [
  "liquid_glass",
  "light_sweep",
  "ground_shadow_3d",
  "camera_perspective_3d",
  "motion_tracking_hud",
  "text_extrusion_3d",
  "hologram",
  "portal",
  "energy",
  "particles_pro",
  "liquid_distortion",
  "clone_echo",
  "parallax_3d",
  "object_attachment",
  "cinematic_reveal",
  "deep_glow",
  "long_shadow",
  "motion_blur_pro",
  "chromatic_aberration",
  "turbulent_displace",
  "displacement_map",
  "cc_light_sweep",
  "gaussian_blur",
  "roughen_edges",
  "echo_trail",
  "fractal_noise",
  "radial_blur",
  "eye_trace",
];

const AI_DIRECTOR_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    detectedMoments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          time: { type: "number" },
          label: { type: "string" },
          mood: { type: "string" },
        },
        required: ["time", "label", "mood"],
      },
    },
    conflicts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          reason: { type: "string" },
          existingItem: { type: "string" },
          proposedAction: { type: "string" },
          question: { type: "string" },
        },
        required: ["id", "reason", "existingItem", "proposedAction", "question"],
      },
    },
    variants: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          description: { type: "string" },
          styleTag: { type: "string" },
          musicMood: { type: "string" },
          reasoning: { type: "string" },
          segments: {
            type: "array",
            items: {
              type: "object",
              properties: {
                start: { type: "number" },
                end: { type: "number" },
                keep: { type: "boolean" },
                label: { type: "string" },
                category: { type: "string" },
                camMode: { type: "string" },
                speed: { type: "number" },
                speedRampPreset: { type: "string" },
                filter: { type: "string" },
                effect: { type: "string" },
                transition: { type: "string" },
                zoomLevel: { type: "number" },
              },
              required: ["start", "end", "keep", "label"],
            },
          },
          aevfxClips: {
            type: "array",
            items: {
              type: "object",
              properties: {
                kind: { type: "string" },
                label: { type: "string" },
                start: { type: "number" },
                end: { type: "number" },
                intensity: { type: "number" },
                speed: { type: "number" },
                color: { type: "string" },
                angle: { type: "number" },
                attachToTrack: { type: "boolean" },
                text: { type: "string" },
              },
              required: ["kind", "start", "end"],
            },
          },
          sfxEvents: {
            type: "array",
            items: {
              type: "object",
              properties: {
                time: { type: "number" },
                sfxId: { type: "string" },
                volume: { type: "number" },
                label: { type: "string" },
              },
              required: ["time", "sfxId", "label"],
            },
          },
          memeEvents: {
            type: "array",
            items: {
              type: "object",
              properties: {
                start: { type: "number" },
                end: { type: "number" },
                memeId: { type: "string" },
                caption: { type: "string" },
                x: { type: "number" },
                y: { type: "number" },
                scale: { type: "number" },
                animation: { type: "string" },
                attachToTrack: { type: "boolean" },
              },
              required: ["start", "end", "memeId"],
            },
          },
          textOverlays: {
            type: "array",
            items: {
              type: "object",
              properties: {
                start: { type: "number" },
                end: { type: "number" },
                text: { type: "string" },
                style: { type: "string" },
                x: { type: "number" },
                y: { type: "number" },
                scale: { type: "number" },
                attachToTrack: { type: "boolean" },
                aevfxStyle: { type: "string" },
              },
              required: ["start", "end", "text"],
            },
          },
        },
        required: ["id", "title", "description", "styleTag", "reasoning", "segments"],
      },
    },
  },
  required: ["summary", "conflicts", "variants"],
};

const EDIT_PLAN_SCHEMA = {
  type: "object",
  properties: {
    summary: {
      type: "string",
      description:
        "خلاصه کوتاه و واضح فارسی از تمام تغییراتی که روی ویدیو اعمال شد (حذف‌ها، نگه‌داشته‌ها، رمپ سرعت، مدت نهایی و افکت‌ها).",
    },
    segments: {
      type: "array",
      description:
        "لیست کامل و بدون هم‌پوشانی سگمنت‌های ویدیو که کل بازه از 0 تا duration را دقیق پوشش می‌دهند.",
      items: {
        type: "object",
        properties: {
          start: { type: "number" },
          end: { type: "number" },
          keep: {
            type: "boolean",
            description: "true برای نگه‌داشتن و false برای حذف کردن این بازه.",
          },
          label: { type: "string" },
          category: { type: "string", enum: AVAILABLE_CATEGORIES },
          camMode: { type: "string", enum: AVAILABLE_CAM_MODES },
          speed: { type: "number" },
          speedRampPreset: { type: "string", enum: AVAILABLE_RAMP_PRESETS },
          filter: { type: "string", enum: AVAILABLE_FILTERS },
          effect: { type: "string", enum: AVAILABLE_EFFECTS },
          transition: { type: "string", enum: AVAILABLE_TRANSITIONS },
          zoomLevel: { type: "number" },
        },
        required: [
          "start",
          "end",
          "keep",
          "label",
          "category",
          "camMode",
          "speed",
          "speedRampPreset",
          "filter",
          "effect",
          "transition",
          "zoomLevel",
        ],
      },
    },
    sfxEvents: {
      type: "array",
      items: {
        type: "object",
        properties: {
          time: { type: "number" },
          sfxId: { type: "string", enum: AVAILABLE_SFX },
          volume: { type: "number" },
          label: { type: "string" },
        },
        required: ["time", "sfxId", "volume", "label"],
      },
    },
    memeEvents: {
      type: "array",
      items: {
        type: "object",
        properties: {
          start: { type: "number" },
          end: { type: "number" },
          memeId: { type: "string", enum: AVAILABLE_MEMES },
          caption: { type: "string" },
          x: { type: "number" },
          y: { type: "number" },
          scale: { type: "number" },
          animation: {
            type: "string",
            enum: ["pop", "bounce", "shake", "slide", "fade"],
          },
        },
        required: [
          "start",
          "end",
          "memeId",
          "caption",
          "x",
          "y",
          "scale",
          "animation",
        ],
      },
    },
    textOverlays: {
      type: "array",
      items: {
        type: "object",
        properties: {
          start: { type: "number" },
          end: { type: "number" },
          text: { type: "string" },
          style: { type: "string", enum: AVAILABLE_TEXT_STYLES },
          x: { type: "number" },
          y: { type: "number" },
          scale: { type: "number" },
        },
        required: ["start", "end", "text", "style", "x", "y", "scale"],
      },
    },
    imageSuggestions: {
      type: "array",
      description:
        "حداکثر ۲ پیشنهاد عکس طنز یا توضیحی برای نمایش در لحظات حساس ویدیو؛ این عکس‌ها ساخته نمی‌شوند تا کاربر خودش اجازه بدهد.",
      items: {
        type: "object",
        properties: {
          time: { type: "number" },
          duration: { type: "number" },
          title: { type: "string" },
          caption: { type: "string" },
          reason: { type: "string" },
          visualPrompt: { type: "string" },
          includeHosts: { type: "boolean" },
        },
        required: ["time", "duration", "title", "caption", "reason", "visualPrompt", "includeHosts"],
      },
    },
  },
  required: ["summary", "segments", "sfxEvents", "memeEvents", "textOverlays"],
};

interface SegmentInput {
  start: number;
  end: number;
  keep: boolean;
  label?: string;
}

interface KeyframeInput {
  time: number;
  dataUrl: string;
}

function buildServerRampPoints(preset: string) {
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
    default:
      return null;
  }
}

function buildSpeedRampObject(presetRaw: unknown) {
  const preset = AVAILABLE_RAMP_PRESETS.includes(String(presetRaw))
    ? String(presetRaw)
    : "none";
  if (preset === "none") return undefined;
  const points = buildServerRampPoints(preset);
  if (!points) return undefined;
  return {
    enabled: true,
    preset,
    startSpeed: points[0].speed,
    endSpeed: points[points.length - 1].speed,
    curve: "smooth",
    points,
  };
}

function validateSafeDataUrl(raw: unknown): { mimeType: string; data: string } | null {
  if (typeof raw !== "string") return null;
  const match = raw.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const base64Clean = match[2].replace(/\s+/g, "");
  if (base64Clean.length > 6_000_000) return null; // ~4.5 MB cap per ref image
  return { mimeType: match[1], data: base64Clean };
}

function normalizeSegments(raw: unknown[], duration: number) {
  const safeDuration = Math.max(0.5, Number(duration) || 24);
  const items = Array.isArray(raw) ? raw : [];

  const cleaned = items
    .map((item) => {
      const s = item as Record<string, unknown>;
      const start = Math.max(0, Math.min(safeDuration, Number(s.start) || 0));
      const end = Math.max(start, Math.min(safeDuration, Number(s.end) || 0));
      if (end - start < 0.15) return null;
      const speedVal = Number(s.speed);
      const speed =
        Number.isFinite(speedVal) && speedVal >= 0.4 && speedVal <= 3
          ? Number(speedVal.toFixed(2))
          : 1;
      const zoomVal = Number(s.zoomLevel);
      const zoomLevel =
        Number.isFinite(zoomVal) && zoomVal >= 1 && zoomVal <= 2.2
          ? Number(zoomVal.toFixed(2))
          : 1;
      const speedRamp = buildSpeedRampObject(s.speedRampPreset);
      return {
        start: Number(start.toFixed(2)),
        end: Number(end.toFixed(2)),
        keep: typeof s.keep === "boolean" ? s.keep : true,
        label:
          typeof s.label === "string" && s.label.trim()
            ? s.label.trim().slice(0, 48)
            : "بخش ویدیو",
        category: AVAILABLE_CATEGORIES.includes(String(s.category))
          ? String(s.category)
          : "other",
        camMode: AVAILABLE_CAM_MODES.includes(String(s.camMode))
          ? String(s.camMode)
          : "pip",
        speed,
        ...(speedRamp ? { speedRamp } : {}),
        filter: AVAILABLE_FILTERS.includes(String(s.filter))
          ? String(s.filter)
          : "none",
        effect: AVAILABLE_EFFECTS.includes(String(s.effect))
          ? String(s.effect)
          : "none",
        transition: AVAILABLE_TRANSITIONS.includes(String(s.transition))
          ? String(s.transition)
          : "cut",
        zoomLevel,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.start - b.start);

  if (cleaned.length === 0) {
    return [
      {
        start: 0,
        end: Number(safeDuration.toFixed(2)),
        keep: true,
        label: "کل ویدیو",
        category: "other",
        camMode: "pip",
        speed: 1,
        filter: "none",
        effect: "none",
        transition: "cut",
        zoomLevel: 1,
      },
    ];
  }

  // Ensure continuous non-overlapping coverage from 0 to duration
  const normalized: typeof cleaned = [];
  let cursor = 0;

  for (const seg of cleaned) {
    if (seg.start > cursor + 0.15) {
      normalized.push({
        start: Number(cursor.toFixed(2)),
        end: Number(seg.start.toFixed(2)),
        keep: false,
        label: "بخش حذف‌شده میانی",
        category: "other",
        camMode: "pip",
        speed: 1,
        filter: "none",
        effect: "none",
        transition: "cut",
        zoomLevel: 1,
      });
    }
    const clampedStart = Math.max(cursor, seg.start);
    if (seg.end > clampedStart + 0.15) {
      normalized.push({
        ...seg,
        start: Number(clampedStart.toFixed(2)),
        end: Number(seg.end.toFixed(2)),
      });
      cursor = seg.end;
    }
  }

  if (cursor < safeDuration - 0.15) {
    normalized.push({
      start: Number(cursor.toFixed(2)),
      end: Number(safeDuration.toFixed(2)),
      keep: true,
      label: "پایان ویدیو",
      category: "other",
      camMode: "pip",
      speed: 1,
      filter: "none",
      effect: "none",
      transition: "cut",
      zoomLevel: 1,
    });
  }

  // Make sure at least one segment is kept
  if (normalized.every((s) => !s.keep)) {
    normalized[0].keep = true;
  }

  return normalized;
}

const ALLOWED_MEMES_SET = new Set(AVAILABLE_MEMES);
const ALLOWED_SFX_SET = new Set(AVAILABLE_SFX);
const AI_PRIMARY_MODEL = "gemini-helium";

function isRetryableAiError(error: unknown): boolean {
  const errObj = error as { status?: number; code?: string; message?: string };
  const status = typeof errObj?.status === "number" ? errObj.status : 0;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = String(errObj?.message || "");
  return /ECONNRESET|ETIMEDOUT|fetch failed|timeout|timed out|overloaded|unavailable|socket hang up/i.test(msg);
}

async function callGeminiWithRetry<T>(
  label: string,
  fn: () => Promise<T>,
  opts: { timeoutMs?: number; maxRetries?: number } = {}
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 75_000;
  const maxRetries = opts.maxRetries ?? 1;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        fn(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            const timeoutErr = new Error("timeout") as Error & { status?: number };
            timeoutErr.status = 504;
            reject(timeoutErr);
          }, timeoutMs);
        }),
      ]);
      if (timer) clearTimeout(timer);
      return result;
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastError = err;
      const shouldRetry = attempt < maxRetries && isRetryableAiError(err);
      console.warn(`[AI:${label}] attempt ${attempt + 1}/${maxRetries + 1} failed`, {
        retry: shouldRetry,
        message: err instanceof Error ? err.message : String(err),
      });
      if (!shouldRetry) break;
      const backoffMs = 700 * Math.pow(2, attempt) + Math.floor(Math.random() * 350);
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
  throw lastError;
}

async function createServer() {
  const app = express();
  app.disable("x-powered-by");

  // Zero-dependency gzip compression for text/JS/CSS/JSON/SVG responses (>1 KB)
  app.use((req, res, next) => {
    const accept = String(req.headers["accept-encoding"] || "");
    if (!/\bgzip\b/i.test(accept) || req.method === "HEAD") {
      next();
      return;
    }
    const origSend = res.send.bind(res);
    res.send = (body: unknown) => {
      if (
        res.headersSent ||
        res.getHeader("Content-Encoding") ||
        (typeof body !== "string" && !Buffer.isBuffer(body))
      ) {
        return origSend(body);
      }
      const rawBuf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
      const contentType = String(res.getHeader("Content-Type") || "");
      const isCompressible =
        rawBuf.length >= 1024 &&
        /text\/|javascript|json|svg|xml|manifest/i.test(contentType || (typeof body === "string" ? "text/plain" : ""));
      if (!isCompressible) {
        return origSend(body);
      }
      try {
        const gz = zlib.gzipSync(rawBuf, { level: 5 });
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Length", String(gz.length));
        return origSend(gz);
      } catch {
        return origSend(body);
      }
    };
    next();
  });

  app.use(express.json({ limit: "20mb" }));

  // Bounded in-memory AI response cache (8 min TTL, max 64 entries) for instant repeat generations
  const aiFastCache = new Map<string, { expiresAt: number; payload: unknown }>();
  const getCachedAi = (key: string): unknown | null => {
    const hit = aiFastCache.get(key);
    if (!hit) return null;
    if (Date.now() > hit.expiresAt) {
      aiFastCache.delete(key);
      return null;
    }
    return hit.payload;
  };
  const setCachedAi = (key: string, payload: unknown, ttlMs = 8 * 60_000) => {
    if (aiFastCache.size >= 64) {
      const oldestKey = aiFastCache.keys().next().value;
      if (oldestKey) aiFastCache.delete(oldestKey);
    }
    aiFastCache.set(key, { expiresAt: Date.now() + ttlMs, payload });
  };

  const sendAiHealth = (_req: express.Request, res: express.Response) => {
    const key = process.env.GEMINI_API_KEY;
    const keyConfigured = Boolean(key && key !== "MY_GEMINI_API_KEY");
    res.json({
      ok: keyConfigured,
      model: AI_PRIMARY_MODEL,
      fallbackModels: ["gemini-helium", "gemini-3.5-flash-lite"],
      keyConfigured,
      resilience: {
        retryEnabled: true,
        modelFallbackEnabled: true,
        sanitizationEnabled: true,
        jsonRepairEnabled: true,
      },
      endpoints: [
        "/api/ai-edit",
        "/api/ai-director",
        "/api/ai-subtitles",
        "/api/suggest-images",
        "/api/generate-image",
        "/api/ai-shorts",
        "/api/ai-motion-graphics",
        "/api/ai-content-studio",
        "/api/ai-hook-retention",
        "/api/youtube/metadata",
        "/api/youtube/analyze",
        "/api/video/upload-raw",
        "/api/youtube/ask",
        "/api/analysis/blueprint",
        "/api/analysis/prompts",
        "/api/analysis/compare",
        "/api/dissect/youtube",
        "/api/dissect/upload-raw",
      ],
      checkedAt: Date.now(),
    });
  };
  app.get("/api/ai-health", sendAiHealth);
  app.get("/api/health", sendAiHealth);

  // Register integrated Tadvin-bin analysis, blueprint, prompt-pack, compare & dissection routes
  registerTadvinBinRoutes(app, ai);

  app.post("/api/ai-edit", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        res.status(500).json({
          error:
            "کلید API هوش مصنوعی تنظیم نشده است. لطفاً کلید GEMINI_API_KEY را در تنظیمات پروژه (Settings > Secrets) بررسی کنید.",
        });
        return;
      }

      const {
        prompt,
        duration,
        segments,
        keyframes,
        styleHint,
        videoTitle,
        targetMinutes,
        keepPriorities,
        channelMode,
      } = req.body as {
        prompt?: string;
        duration?: number;
        segments?: SegmentInput[];
        keyframes?: KeyframeInput[];
        styleHint?: string;
        videoTitle?: string;
        targetMinutes?: number;
        keepPriorities?: string;
        channelMode?: string;
      };

      const activeChannelMode = AVAILABLE_CHANNEL_MODES.includes(String(channelMode))
        ? String(channelMode)
        : "general";
      const channelHint =
        CHANNEL_MODE_HINTS[activeChannelMode] || CHANNEL_MODE_HINTS.general;

      // No artificial tight truncation on user instructions so long Tadvin-bin / multi-step prompts run intact
      const userPrompt = (prompt || "").trim().slice(0, 40000);
      const videoDuration = Math.max(1, Number(duration) || 60);
      const isLongVideo = videoDuration >= 600; // >= 10 min
      const hasExplicitTarget =
        typeof targetMinutes === "number" && Number.isFinite(targetMinutes) && targetMinutes > 0;
      const safeTargetMinutes = hasExplicitTarget
        ? Math.max(0.5, Math.min(50, Math.round(targetMinutes * 2) / 2))
        : null;
      const isShortTarget = (safeTargetMinutes !== null && safeTargetMinutes <= 5) || videoDuration <= 300;
      const targetSec =
        safeTargetMinutes !== null
          ? Math.min(videoDuration, safeTargetMinutes * 60)
          : isLongVideo
          ? Math.min(videoDuration, 900)
          : videoDuration;

      if (!userPrompt) {
        res.status(400).json({
          error: "لطفاً دستور تدوین خود را بنویسید.",
        });
        return;
      }

      const fmtClock = (sec: number) => {
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = Math.floor(sec % 60);
        return h > 0
          ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
          : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      };

      const currentSegmentsText = Array.isArray(segments)
        ? segments
            .map(
              (s, i) =>
                `#${i + 1}: از ${fmtClock(Number(s.start))} (${Number(s.start).toFixed(0)}s) تا ${fmtClock(Number(s.end))} (${Number(s.end).toFixed(0)}s) | وضعیت فعلی: ${s.keep ? "نگه‌داشته" : "حذف‌شده"} | برچسب: ${s.label || "صحنه"}`
            )
            .join("\n")
        : `کل ویدیو از 0s تا ${videoDuration.toFixed(1)}s`;

      const targetLabel =
        safeTargetMinutes !== null
          ? safeTargetMinutes < 1
            ? `${Math.round(safeTargetMinutes * 60)} ثانیه`
            : `${safeTargetMinutes} دقیقه`
          : `${Math.max(0.5, Math.round((targetSec / 60) * 10) / 10)} دقیقه`;

      const systemInstruction = `تو یک تدوینگر و موشن‌دیزاینر ارشد یوتیوب، اینستاگرام ریلز و شورتز برای تولیدکنندگان محتوای فارسی هستی.
حالت فعال کانال: ${channelHint}
${isShortTarget ? "توجه ویژه: این یک ویدیوی کوتاه/رندوم زیر ۵ دقیقه است! ریتم را بسیار تند و جذاب نگه دار، قلاب ۳ ثانیه اول بساز، سکوت‌ها را ببُر و از موشن‌گرافیک، تیتر کوتاه و ترنزیشن‌های مدرن بدون شلوغ‌کاری اضافه استفاده کن." : ""}
وظیفه تو این است که بر اساس دستور، حس و زمان‌های فارسی کاربر، یک نقشه تدوین دقیق، پرانرژی، غیرمخرب و بدون محدودیت مصنوعی در جزئیات (Edit Decision List) بسازی.
قوانین حیاتی:
1. هدف مدت زمان و حفظ داستان ویدیو:
   - خروجی نهایی حدود ${targetLabel} (${Math.round(targetSec)} ثانیه) باشد، اما هیچ اتفاق مهم، اوج هیجان، شوخی، باخت یا واکنش خنده‌دار صرفاً برای رسیدن به عدد دقیق حذف نشود!
   - قسمت‌های تکراری، سکوت‌های طولانی و لحظات خسته‌کننده را keep: false بگذار تا در لیست «حذف‌شده‌ها» قابل بازگردانی باشد.
   - تمام بازه 0 تا ${videoDuration.toFixed(2)} ثانیه بدون هم‌پوشانی پوشش داده شود.
   - اگر کاربر هیچ سبک خاصی نخواسته (حالت general / رندوم)، خودت بر اساس فریم‌ها و توضیح کاربر بهترین سبک ادیت، ریتم، رنگ و صدا را طراحی کن.
2. چیدمان هوشمند دو دوربین (camMode):
   - "pip": حالت استاندارد (تصویر اصلی تمام‌صفحه + تصویر کوچک فیس‌کم دونفره در گوشه پایین).
   - "pip_zoom": در لحظات حساس، بلوف، موقعیت خطرناک و شوخی‌های خنده‌دار که می‌خواهیم واکنش چهره بزرگ‌تر دیده شود.
   - "facecam_full": برای مقدمه، ری‌اکشن‌های انفجاری خنده، جوک‌ها و لحظات پرحرارت.
   - "gameplay_full": روی صفحه ترکیب تیم، جدول لیگ، فاکتور یا صحنه فیلم کوتاه که نباید گوشه تصویر زیر فیس‌کم پنهان شود.
3. تغییر سرعت تدریجی (speedRampPreset):
   - "none": سرعت ثابت.
   - "hero_slow": سریع تا قبل اوج و اسلوموشن روی لحظه حساس (گل، خیانت، دیالوگ مهم).
   - "montage": سریع ← آرام ← سریع برای چیدن مهره‌ها، غذا خوردن یا خرید.
   - "bullet_time": اسلوموشن عمیق وسط صحنه برای سکوت بعد جوک یا سوتی بزرگ.
   - "flash_in": شروع آرام و اوج پرسرعت.
   - "flash_out": شتاب اولیه و فرود نرم.
   - "jump_cut": موج ریتمیک برای طنز.
4. پیشنهاد عکس با اجازه کاربر (imageSuggestions):
   - می‌توانی ۱ تا ۲ ایده عکس جالب و طنز (توضیحی یا کارتونی/میم‌مانند) در imageSuggestions پیشنهاد بدهی تا موضوع ویدیو را بهتر توضیح دهد (مثلاً پوستر بامزه با شما و رفیقتون، نمودار خنده‌دار، مقایسه قیمت، واکنش اغراق‌آمیز).
   - این عکس‌ها خودکار ساخته نمی‌شوند و قبل از ساخت از کاربر اجازه گرفته می‌شود. فیلد visualPrompt را به انگلیسی واضح و خلاقانه بنویس و includeHosts را true بگذار اگر عکس با چهره میزبان و دوستش جذاب‌تر می‌شود.
5. شناسه‌های مجاز:
   - category: ${AVAILABLE_CATEGORIES.join(", ")}
   - camMode: ${AVAILABLE_CAM_MODES.join(", ")}
   - speedRampPreset: ${AVAILABLE_RAMP_PRESETS.join(", ")}
   - filter: ${AVAILABLE_FILTERS.join(", ")}
   - effect: ${AVAILABLE_EFFECTS.join(", ")}
   - transition: ${AVAILABLE_TRANSITIONS.join(", ")}
   - sfxId: ${AVAILABLE_SFX.join(", ")}
   - memeId: ${AVAILABLE_MEMES.join(", ")}
   - style متن: ${AVAILABLE_TEXT_STYLES.join(", ")}
   - فونت‌های فارسی محلی (TTF) قابل پیشنهاد: Vazirmatn, Lalezar, Sahel, Samim, Shabnam, Parastoo, Tanha, Baloo Bhaijaan 2, Changa, Mada, Markazi Text, Readex Pro, Amiri, Noto Nastaliq Urdu, Vazir Code.
   - راهنمای تحلیل هوشمند ترنزیشن و صدا:
     * برای لحظه‌های باخت و سوتی از mp3_wasted، mp3_fail، mp3_sad_violin، mp3_crickets، gameover_classic، gameover_buzzer استفاده کن.
     * برای شوک، وحشت و تعقیب از mp3_scream، mp3_run، mp3_suspence، mp3_investigation، weather_thunder استفاده کن.
     * برای طنز و شیطنت از mp3_wow، mp3_sneaky، mp3_fun_play، mp3_fun_thinking، animal_duck_quack، voice_huh_question استفاده کن.
     * برای جشن و پیروزی از mp3_party_time، fx_firework_pop، sfx_cash_register، victory_fanfare استفاده کن.
     * برای صحنه‌های ماشین/سرعت از car_engine_rev، car_horn، car_tire_screech و برای متن/کد از typing_mechanical، typing_fast_burst استفاده کن.
     * ترنزیشن‌های جدید (slash_reveal، dreamy_halo، raindrops_tr، ink_bloom، diamond_zoom، retro_flicker، black_flash، vintage_film_tr، shake_tr، snow_morph، damaged_tape، horizontal_open، bokeh_fade، camera_focus، sunset_glow، smoke_unveil، neon_sweep، vertical_close، tv_on، eclipse_expand، vertical_blur، scan_flash، fire_line، square_shrink) را متناسب با حس صحنه انتخاب کن.
6. درک هوشمند زبان محاوره‌ای و پرامپت‌های «تدوین‌بین»:
   - دستورات خودمانی و عامیانه فارسی (مثل «این تیکه رو خفن و سینمایی کن»، «کات تند بزن»، «وسطاش بارون و ویولن غمگین بنداز»، «جاهای خسته‌کننده رو ببُر»، «یه زوم شوک روی چهره‌م بزن») را دقیقاً به تنظیمات فنی تایم‌لاین تبدیل کن.
   - اگر کاربر پرامپت یا نقشه تدوین خروجی «تدوین‌بین» را ارسال کرده، بندها، تایم‌کدها، ریتم، صداگذاری و اصلاحات آن را گام‌به‌گام روی segments، sfxEvents، texts و memes پیاده کن.
7. در summary به فارسی توضیح بده چطور ویدیو و دو دوربین را چیدی، چرا این ترنزیشن‌ها و افکت‌های صوتی را انتخاب کردی، کجا رمپ سرعت گذاشتی، چه جاهایی حذف شدند و مدت نهایی چقدر است.`;

      const textBlock = [
        `حالت کانال: ${activeChannelMode}`,
        `نام ویدیو: ${videoTitle || "ویدیوی کاربر"}`,
        `مدت کل ویدیو: ${fmtClock(videoDuration)} (${videoDuration.toFixed(1)} ثانیه)`,
        hasExplicitTarget || isLongVideo || isShortTarget
          ? `مدت هدف خروجی: حدود ${targetLabel} (${Math.round(targetSec)} ثانیه)`
          : "",
        keepPriorities ? `اولویت‌های نگه‌داشتن کاربر: ${keepPriorities}` : "",
        styleHint ? `سبک پیشنهادی: ${styleHint}` : "",
        `وضعیت فعلی سگمنت‌های تایم‌لاین:\n${currentSegmentsText}`,
        `دستور کاربر:\n${userPrompt}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const contentBlocks: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
      > = [];

      if (Array.isArray(keyframes) && keyframes.length > 0) {
        const limited = keyframes.slice(0, 12);
        for (const kf of limited) {
          const safeImg = validateSafeDataUrl(kf?.dataUrl);
          if (safeImg) {
            contentBlocks.push({
              type: "image",
              mime_type: safeImg.mimeType,
              data: safeImg.data,
            });
            contentBlocks.push({
              type: "text",
              text: `[فریم ویدیو در ثانیه ${Number(kf.time || 0).toFixed(1)}]`,
            });
          }
        }
      }

      contentBlocks.push({ type: "text", text: textBlock });

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "ai-edit",
        candidates: STUDIO_REASONING_CANDIDATES,
        system_instruction: systemInstruction,
        input: contentBlocks,
        timeoutMs: 95_000,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: EDIT_PLAN_SCHEMA,
        },
      });

      const parsed = safeParseJsonObject(interaction.output_text);
      if (!parsed) {
        res.status(502).json({
          error: "پاسخ معتبری از دستیار تدوین دریافت نشد. دوباره تلاش کنید.",
        });
        return;
      }

      const normalizedSegments = normalizeSegments(
        parsed.segments as unknown[],
        videoDuration
      );

      const sfxEvents = (Array.isArray(parsed.sfxEvents) ? parsed.sfxEvents : [])
        .map((item, idx) => {
          const e = item as Record<string, unknown>;
          const sfxId = AVAILABLE_SFX.includes(String(e.sfxId))
            ? String(e.sfxId)
            : "whoosh";
          return {
            id: `ai-sfx-${Date.now()}-${idx}`,
            time: Number(
              Math.max(0, Math.min(videoDuration - 0.1, Number(e.time) || 0)).toFixed(2)
            ),
            sfxId,
            volume: Math.max(0.15, Math.min(1, Number(e.volume) || 0.75)),
            label:
              typeof e.label === "string" && e.label.trim()
                ? e.label.trim().slice(0, 32)
                : sfxId,
          };
        })
        .slice(0, 100);

      const memeEvents = (
        Array.isArray(parsed.memeEvents) ? parsed.memeEvents : []
      )
        .map((item, idx) => {
          const m = item as Record<string, unknown>;
          const start = Math.max(
            0,
            Math.min(videoDuration - 0.3, Number(m.start) || 0)
          );
          const end = Math.max(
            start + 0.6,
            Math.min(videoDuration, Number(m.end) || start + 2.2)
          );
          const memeId = AVAILABLE_MEMES.includes(String(m.memeId))
            ? String(m.memeId)
            : "shocked_cat";
          const allowedAnim = ["pop", "bounce", "shake", "slide", "fade"];
          return {
            id: `ai-meme-${Date.now()}-${idx}`,
            start: Number(start.toFixed(2)),
            end: Number(end.toFixed(2)),
            memeId,
            caption:
              typeof m.caption === "string" ? m.caption.trim().slice(0, 80) : "",
            x: Math.max(0.12, Math.min(0.88, Number(m.x) || 0.5)),
            y: Math.max(0.15, Math.min(0.85, Number(m.y) || 0.5)),
            scale: Math.max(0.5, Math.min(1.6, Number(m.scale) || 0.95)),
            animation: allowedAnim.includes(String(m.animation))
              ? String(m.animation)
              : "pop",
          };
        })
        .slice(0, 60);

      const textOverlays = (
        Array.isArray(parsed.textOverlays) ? parsed.textOverlays : []
      )
        .map((item, idx) => {
          const t = item as Record<string, unknown>;
          const start = Math.max(
            0,
            Math.min(videoDuration - 0.3, Number(t.start) || 0)
          );
          const end = Math.max(
            start + 0.6,
            Math.min(videoDuration, Number(t.end) || start + 2.4)
          );
          const text = typeof t.text === "string" ? t.text.trim().slice(0, 120) : "";
          if (!text) return null;
          return {
            id: `ai-txt-${Date.now()}-${idx}`,
            start: Number(start.toFixed(2)),
            end: Number(end.toFixed(2)),
            text,
            style: AVAILABLE_TEXT_STYLES.includes(String(t.style))
              ? String(t.style)
              : "bold_pop",
            x: Math.max(0.15, Math.min(0.85, Number(t.x) || 0.5)),
            y: Math.max(0.12, Math.min(0.9, Number(t.y) || 0.8)),
            scale: Math.max(0.65, Math.min(1.8, Number(t.scale) || 1)),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 100);

      const imageSuggestions = (
        Array.isArray(parsed.imageSuggestions) ? parsed.imageSuggestions : []
      )
        .map((item, idx) => {
          const img = item as Record<string, unknown>;
          const title = typeof img.title === "string" ? img.title.trim().slice(0, 80) : "";
          const visualPrompt =
            typeof img.visualPrompt === "string"
              ? img.visualPrompt.trim().slice(0, 800)
              : "";
          if (!title || !visualPrompt) return null;
          return {
            id: `img-sug-${Date.now()}-${idx}`,
            time: Number(
              Math.max(0, Math.min(videoDuration - 0.5, Number(img.time) || 0)).toFixed(2)
            ),
            duration: Number(
              Math.max(1.5, Math.min(8, Number(img.duration) || 3)).toFixed(1)
            ),
            title,
            caption:
              typeof img.caption === "string" ? img.caption.trim().slice(0, 80) : title,
            reason:
              typeof img.reason === "string"
                ? img.reason.trim().slice(0, 200)
                : "برای توضیح بهتر و بامزه‌تر کردن این لحظه",
            visualPrompt,
            includeHosts: typeof img.includeHosts === "boolean" ? img.includeHosts : true,
            status: "pending",
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 10);

      res.json({
        summary:
          typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : "نقشه تدوین جدید با موفقیت اعمال شد.",
        segments: normalizedSegments,
        sfxEvents,
        memeEvents,
        textOverlays,
        imageSuggestions,
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در ارتباط با سرویس هوش مصنوعی.";
      const friendly = mapFriendlyAiError(status, msg, "دستیار تدوین");
      console.error("[/api/ai-edit error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: friendly,
      });
    }
  });

  app.post("/api/ai-director", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        res.status(500).json({
          error:
            "کلید API هوش مصنوعی تنظیم نشده است. لطفاً کلید GEMINI_API_KEY را در تنظیمات پروژه (Settings > Secrets) قرار دهید تا کارگردان هوشمند فعال شود.",
        });
        return;
      }

      const {
        prompt,
        duration,
        segments,
        keyframes,
        channelMode,
        videoTitle,
        aiHistory,
        existingSummary,
        activeAevfx,
      } = req.body as {
        prompt?: string;
        duration?: number;
        segments?: (SegmentInput & { protected?: boolean; filter?: string; effect?: string })[];
        keyframes?: KeyframeInput[];
        channelMode?: string;
        videoTitle?: string;
        aiHistory?: Array<{ prompt?: string; summary?: string }>;
        existingSummary?: string;
        activeAevfx?: Array<{ kind?: string; label?: string; start?: number; end?: number }>;
      };

      const userPrompt = (prompt || "").trim().slice(0, 8000);
      if (!userPrompt) {
        res.status(400).json({ error: "لطفاً دستور کارگردانی خود را بنویسید." });
        return;
      }

      const videoDuration = Math.max(1, Number(duration) || 60);
      const activeChannelMode = AVAILABLE_CHANNEL_MODES.includes(String(channelMode))
        ? String(channelMode)
        : "football";
      const channelHint =
        CHANNEL_MODE_HINTS[activeChannelMode] || CHANNEL_MODE_HINTS.football;

      const protectedRanges = Array.isArray(segments)
        ? segments
            .filter((s) => Boolean(s.protected))
            .map((s) => ({
              start: Number(s.start) || 0,
              end: Number(s.end) || 0,
              label: s.label || "صحنه قفل‌شده",
            }))
        : [];

      const historyText = Array.isArray(aiHistory) && aiHistory.length > 0
        ? aiHistory
            .slice(-6)
            .map((h, i) => `مرحله ${i + 1}: «${h.prompt || ""}» ← ${h.summary || ""}`)
            .join("\n")
        : "اولین تعامل کاربر در این پروژه";

      const currentSegmentsText = Array.isArray(segments)
        ? segments
            .map(
              (s, i) =>
                `#${i + 1}: ${Number(s.start).toFixed(1)}s تا ${Number(s.end).toFixed(1)}s | ${s.keep ? "فعال" : "حذف‌شده"}${s.protected ? " [قفل‌شده]" : ""} | ${s.label || "صحنه"} | فیلتر:${s.filter || "none"} | افکت:${s.effect || "none"}`
            )
            .join("\n")
        : `کل ویدیو: 0s تا ${videoDuration.toFixed(1)}s`;

      const currentVfxText = Array.isArray(activeAevfx) && activeAevfx.length > 0
        ? activeAevfx
            .map((v) => `${v.kind} (${Number(v.start).toFixed(1)}s-${Number(v.end).toFixed(1)}s)`)
            .join("، ")
        : "هیچ جلوه AE فعالی وجود ندارد.";

      const systemInstruction = `تو «کارگردان هوشمند تدوینگر» هستی — یک تدوینگر حرفه‌ای با سبک Adobe After Effects و یوتیوب فارسی که با همکاری مستقیم کاربر تصمیم می‌گیرد (نه تغییر کورکورانه و مخرب).
حالت کانال: ${channelHint}

اصول الزامی کارگردان:
1. حتماً بین ۲ تا ۳ نسخه خلاقانه متفاوت (variants) ارائه بده:
   - نسخه ۱: پرانرژی و یوتیوبی (کات تند، زوم، SFX و میم متعادل)
   - نسخه ۲: سینمایی و سه‌بعدی (جلوه‌های AE مثل light_sweep، deep_glow، parallax_3d، camera_perspective_3d، text_extrusion_3d، eye_trace و رمپ hero_slow)
   - نسخه ۳: طنز و میم‌محور یا خلاقانه متناسب با دستور کاربر (میم‌ها، استیکرها، افکت‌های انرژی/هولوگرام/پورتال و ریتم بازیگوش)
2. تشخیص تعارض (conflicts): اگر دستور جدید کاربر با سگمنت‌های قفل‌شده ([قفل‌شده])، افکت‌های فعلی یا مراحل قبلی تاریخچه تعارض دارد یا باعث حذف بخش بزرگی از ویدیو می‌شود، حتماً یک هشدار واضح در conflicts ثبت کن و سؤال تاییدی بپرس! اگر تعارضی نیست آرایه خالی [] بگذار.
3. لحظات مهم (detectedMoments): نقاط اوج، گل، خنده یا تغییر ریتم را با ثانیه و مود ثبت کن.
4. حفظ کامل سگمنت‌های قفل‌شده: هرگز بخش‌های [قفل‌شده] را keep: false نکن.
5. جلوه‌های AE مجاز (aevfxClips.kind):
   ${AVAILABLE_AEVFX.join(", ")}
6. سایر شناسه‌های مجاز:
   - filter: ${AVAILABLE_FILTERS.join(", ")}
   - effect: ${AVAILABLE_EFFECTS.join(", ")}
   - transition: ${AVAILABLE_TRANSITIONS.join(", ")}
   - sfxId: ${AVAILABLE_SFX.join(", ")}
   - animatedOverlays.kind (با intensity و speed قابل تنظیم): confetti, rain_fall, snow_fall, crying_tears, wind_gust_fx, fireworks_spark, falling_leaves, bubble_float, star_twinkle, smoke_plume, lightning_bolt, explosion_burst, magic_particles, speed_lines
   - memeId: ${AVAILABLE_MEMES.join(", ")}, fb_golazo, fb_var, gm_clutch, rx_jawdrop, rx_plot_twist, ch_win_streak
   - style متن: ${AVAILABLE_TEXT_STYLES.join(", ")}, text_3d, gradient_pop, glass_card, metallic_chrome, embossed, animated_bg
   - فونت‌های فارسی محلی (TTF): Vazirmatn, Lalezar, Sahel, Samim, Shabnam, Parastoo, Tanha, Baloo Bhaijaan 2, Changa, Mada, Markazi Text, Readex Pro, Amiri, Noto Nastaliq Urdu, Vazir Code
   - text.aevfxStyle: none, liquid_glass, light_sweep, ground_shadow_3d, camera_perspective_3d, text_extrusion_3d, long_shadow, deep_glow, cinematic_reveal, hologram, roughen_edges
7. اگر کاربر خواست متن یا استیکر به حرکت متصل شود، attachToTrack: true بگذار. صحنه و حس ویدیو را تحلیل کن و بهترین ترکیب ترنزیشن، افکت صوتی واقعی (MP3 یا سنتزشده مثل حیوانات/ماشین/تایپ/گیم اور/صحبت)، پوشش جوی (باران/برف/اشک/باد/فشفشه/برگ/کاغذ رنگی با intensity و speed) و فونت فارسی مناسب را پیشنهاد بده.
8. اگر دستور کاربر از «تدوین‌بین» (کالبدشکافی یا نقشه تدوین) آمده یا به زبان محاوره‌ای فارسی نوشته شده، قصد واقعی کاربر را دقیق بفهم و بدون حذف بی‌دلیل بخش‌های مهم، نسخه‌های اجرایی و دقیق بساز.`;

      const textBlock = [
        `عنوان پروژه: ${videoTitle || "ویدیوی کاربر"}`,
        `مدت کل: ${videoDuration.toFixed(1)} ثانیه`,
        existingSummary ? `خلاصه وضعیت فعلی: ${existingSummary}` : "",
        `تاریخچه تعاملات قبلی:\n${historyText}`,
        `سگمنت‌های فعلی:\n${currentSegmentsText}`,
        `جلوه‌های AE فعلی:\n${currentVfxText}`,
        `دستور جدید کاربر:\n${userPrompt}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const contentBlocks: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
      > = [];

      if (Array.isArray(keyframes) && keyframes.length > 0) {
        for (const kf of keyframes.slice(0, 4)) {
          const safeImg = validateSafeDataUrl(kf?.dataUrl);
          if (safeImg) {
            contentBlocks.push({
              type: "image",
              mime_type: safeImg.mimeType,
              data: safeImg.data,
            });
            contentBlocks.push({
              type: "text",
              text: `[فریم ویدیو در ثانیه ${Number(kf.time || 0).toFixed(1)}]`,
            });
          }
        }
      }
      contentBlocks.push({ type: "text", text: textBlock });

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "ai-director",
        candidates: STUDIO_REASONING_CANDIDATES,
        system_instruction: systemInstruction,
        input: contentBlocks,
        timeoutMs: 95_000,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: AI_DIRECTOR_SCHEMA,
        },
      });

      const parsed = safeParseJsonObject(interaction.output_text);
      if (!parsed) {
        res.status(502).json({
          error: "پاسخ معتبری از کارگردان هوشمند دریافت نشد. دوباره تلاش کنید.",
        });
        return;
      }

      const safeTextStyles = [
        ...AVAILABLE_TEXT_STYLES,
        "text_3d",
        "gradient_pop",
        "outlined_shadow",
        "glass_card",
        "metallic_chrome",
        "embossed",
        "animated_bg",
      ];
      const safeAeTextStyles = [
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
      ];

      const rawVariants = Array.isArray(parsed.variants) ? parsed.variants.slice(0, 3) : [];
      const variants = rawVariants.map((vItem, vi) => {
        const v = vItem as Record<string, unknown>;
        const segs = normalizeSegments(v.segments as unknown[], videoDuration).map((seg) => {
          const isProtected = protectedRanges.some(
            (pr) => Math.max(seg.start, pr.start) < Math.min(seg.end, pr.end)
          );
          return isProtected ? { ...seg, keep: true, protected: true } : seg;
        });

        const aevfxClips = (Array.isArray(v.aevfxClips) ? v.aevfxClips : [])
          .map((item, idx) => {
            const c = item as Record<string, unknown>;
            const kind = AVAILABLE_AEVFX.includes(String(c.kind)) ? String(c.kind) : "deep_glow";
            const start = Math.max(0, Math.min(videoDuration - 0.3, Number(c.start) || 0));
            const end = Math.max(start + 0.6, Math.min(videoDuration, Number(c.end) || start + 2.5));
            return {
              id: `dir-vfx-${Date.now()}-${vi}-${idx}`,
              kind,
              label: typeof c.label === "string" && c.label.trim() ? c.label.trim().slice(0, 40) : kind,
              start: Number(start.toFixed(2)),
              end: Number(end.toFixed(2)),
              enabled: true,
              intensity: Math.max(0.2, Math.min(1.8, Number(c.intensity) || 1)),
              speed: Math.max(0.3, Math.min(2.5, Number(c.speed) || 1)),
              color: typeof c.color === "string" && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : "#38bdf8",
              angle: Number.isFinite(Number(c.angle)) ? Math.max(-180, Math.min(180, Number(c.angle))) : 25,
              x: 0.5,
              y: 0.5,
              scale: 1,
              attachToTrack: Boolean(c.attachToTrack),
              text: typeof c.text === "string" ? c.text.trim().slice(0, 40) : undefined,
              keyframes: [],
            };
          })
          .slice(0, 12);

        const sfxEvents = (Array.isArray(v.sfxEvents) ? v.sfxEvents : [])
          .map((item, idx) => {
            const e = item as Record<string, unknown>;
            const sfxId = typeof e.sfxId === "string" && e.sfxId.trim() ? e.sfxId.trim() : "whoosh";
            return {
              id: `dir-sfx-${Date.now()}-${vi}-${idx}`,
              time: Number(Math.max(0, Math.min(videoDuration - 0.1, Number(e.time) || 0)).toFixed(2)),
              sfxId,
              volume: Math.max(0.2, Math.min(1, Number(e.volume) || 0.78)),
              label: typeof e.label === "string" && e.label.trim() ? e.label.trim().slice(0, 32) : sfxId,
            };
          })
          .slice(0, 18);

        const memeEvents = (Array.isArray(v.memeEvents) ? v.memeEvents : [])
          .map((item, idx) => {
            const m = item as Record<string, unknown>;
            const start = Math.max(0, Math.min(videoDuration - 0.3, Number(m.start) || 0));
            const end = Math.max(start + 0.6, Math.min(videoDuration, Number(m.end) || start + 2.2));
            return {
              id: `dir-meme-${Date.now()}-${vi}-${idx}`,
              start: Number(start.toFixed(2)),
              end: Number(end.toFixed(2)),
              memeId: typeof m.memeId === "string" && m.memeId.trim() ? m.memeId.trim() : "shocked_cat",
              caption: typeof m.caption === "string" ? m.caption.trim().slice(0, 60) : "",
              x: Math.max(0.12, Math.min(0.88, Number(m.x) || 0.5)),
              y: Math.max(0.15, Math.min(0.85, Number(m.y) || 0.5)),
              scale: Math.max(0.5, Math.min(1.5, Number(m.scale) || 0.92)),
              animation: "pop",
              attachToTrack: Boolean(m.attachToTrack),
            };
          })
          .slice(0, 12);

        const textOverlays = (Array.isArray(v.textOverlays) ? v.textOverlays : [])
          .map((item, idx) => {
            const t = item as Record<string, unknown>;
            const text = typeof t.text === "string" ? t.text.trim().slice(0, 90) : "";
            if (!text) return null;
            const start = Math.max(0, Math.min(videoDuration - 0.3, Number(t.start) || 0));
            const end = Math.max(start + 0.6, Math.min(videoDuration, Number(t.end) || start + 2.4));
            return {
              id: `dir-txt-${Date.now()}-${vi}-${idx}`,
              start: Number(start.toFixed(2)),
              end: Number(end.toFixed(2)),
              text,
              style: safeTextStyles.includes(String(t.style)) ? String(t.style) : "bold_pop",
              x: Math.max(0.15, Math.min(0.85, Number(t.x) || 0.5)),
              y: Math.max(0.12, Math.min(0.9, Number(t.y) || 0.78)),
              scale: Math.max(0.65, Math.min(1.6, Number(t.scale) || 1)),
              attachToTrack: Boolean(t.attachToTrack),
              aevfxStyle: safeAeTextStyles.includes(String(t.aevfxStyle)) ? String(t.aevfxStyle) : "none",
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null)
          .slice(0, 14);

        return {
          id: typeof v.id === "string" && v.id.trim() ? v.id.trim() : `variant_${vi + 1}`,
          title: typeof v.title === "string" && v.title.trim() ? v.title.trim() : `نسخه پیشنهادی ${vi + 1}`,
          description: typeof v.description === "string" ? v.description.trim() : "",
          styleTag: typeof v.styleTag === "string" ? v.styleTag.trim() : "پیشنهاد هوشمند",
          musicMood: typeof v.musicMood === "string" ? v.musicMood.trim() : undefined,
          reasoning: typeof v.reasoning === "string" ? v.reasoning.trim() : "",
          segments: segs,
          aevfxClips,
          sfxEvents,
          memeEvents,
          textOverlays,
        };
      });

      const conflicts = (Array.isArray(parsed.conflicts) ? parsed.conflicts : [])
        .map((cItem, idx) => {
          const c = cItem as Record<string, unknown>;
          return {
            id: typeof c.id === "string" && c.id.trim() ? c.id.trim() : `conflict_${idx + 1}`,
            reason: typeof c.reason === "string" ? c.reason.trim() : "تغییر پیشنهادی ممکن است با تنظیم فعلی تداخل داشته باشد.",
            existingItem: typeof c.existingItem === "string" ? c.existingItem.trim() : "تنظیم فعلی",
            proposedAction: typeof c.proposedAction === "string" ? c.proposedAction.trim() : "بازنویسی بخش",
            question: typeof c.question === "string" ? c.question.trim() : "آیا مایلید این تغییر اعمال شود؟",
          };
        })
        .slice(0, 6);

      const detectedMoments = (Array.isArray(parsed.detectedMoments) ? parsed.detectedMoments : [])
        .map((mItem) => {
          const m = mItem as Record<string, unknown>;
          return {
            time: Number(Math.max(0, Math.min(videoDuration, Number(m.time) || 0)).toFixed(1)),
            label: typeof m.label === "string" ? m.label.trim().slice(0, 60) : "لحظه کلیدی",
            mood: typeof m.mood === "string" ? m.mood.trim().slice(0, 30) : "پرانرژی",
          };
        })
        .slice(0, 12);

      res.json({
        prompt: userPrompt,
        summary:
          typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : "پیشنهادهای کارگردان هوشمند آماده بررسی هستند.",
        detectedMoments,
        conflicts,
        variants,
        createdAt: Date.now(),
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در ارتباط با سرویس هوش مصنوعی.";
      const friendly = mapFriendlyAiError(status, msg, "کارگردان هوشمند");
      console.error("[/api/ai-director error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: friendly });
    }
  });

  app.post("/api/ai-subtitles", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        res.status(500).json({
          error:
            "کلید API هوش مصنوعی تنظیم نشده است. لطفاً کلید GEMINI_API_KEY را در Settings > Secrets بررسی کنید.",
        });
        return;
      }

      const { audioBase64, mimeType, duration, style, topicHint } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        duration?: number;
        style?: string;
        topicHint?: string;
      };

      const videoDuration = Math.max(2, Number(duration) || 24);
      const captionStyle = AVAILABLE_TEXT_STYLES.includes(String(style))
        ? String(style)
        : "subtitle";

      let transcriptText = "";

      if (audioBase64 && mimeType) {
        const transInteraction = await callGeminiWithRetry("ai-transcribe", () =>
          audioAi.interactions.create({
            model: "gemini-3.5-transcribe",
            input: [
              {
                type: "audio",
                data: audioBase64,
                mime_type: mimeType,
              },
              {
                type: "text",
                text: "این فایل صوتی را دقیق و کامل به زبان فارسی رونویسی کن. فقط متن گفته‌شده را برگردان.",
              },
            ],
            store: false,
          })
        );
        transcriptText = transInteraction.output_text?.trim() || "";
      }

      if (!transcriptText && !topicHint?.trim()) {
        res.status(400).json({
          error:
            "صدای قابل تشخیص در ویدیو پیدا نشد یا متنی وارد نشده است. می‌توانید یک فایل ویدیویی باصدا آپلود کنید یا موضوع ویدیو را برای ساخت زیرنویس بنویسید.",
        });
        return;
      }

      const subSchema = {
        type: "object",
        properties: {
          subtitles: {
            type: "array",
            items: {
              type: "object",
              properties: {
                start: { type: "number" },
                end: { type: "number" },
                text: { type: "string" },
                style: { type: "string", enum: AVAILABLE_TEXT_STYLES },
              },
              required: ["start", "end", "text", "style"],
            },
          },
          transcript: { type: "string" },
        },
        required: ["subtitles", "transcript"],
      };

      const subPrompt = transcriptText
        ? `این متن گفتار یک ویدیوی یوتیوبی است (مدت کل: ${videoDuration.toFixed(1)} ثانیه).
آن را به زیرنویس‌های کوتاه، خوانا، دقیق و پرانرژی فارسی (حداکثر ۶ تا ۸ کلمه در هر زیرنویس) تقسیم کن و زمان‌بندی منطقی بین 0 تا ${videoDuration.toFixed(1)} ثانیه بده.
استایل پیشنهادی: ${captionStyle}.
متن گفتار:\n${transcriptText}`
        : `برای یک ویدیوی یوتیوبی چالشی و سرگرم‌کننده با موضوع زیر (مدت کل: ${videoDuration.toFixed(1)} ثانیه)، زیرنویس‌های جذاب، پرانرژی و کوتاه فارسی (هر کدام ۳ تا ۶ کلمه) در کل بازه زمانی بچین.
استایل پیشنهادی: ${captionStyle}.
موضوع:\n${topicHint?.trim()}`;

      const { interaction: subInteraction } = await createInteractionWithFallback(ai, {
        label: "ai-subtitles",
        candidates: STUDIO_FAST_CANDIDATES,
        system_instruction:
          "تو متخصص زیرنویس فارسی یوتیوب برای کانال‌های چالشی و سرگرمی هستی. فقط خروجی JSON معتبر برگردان.",
        input: subPrompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: subSchema,
        },
      });

      const parsed = safeParseJsonObject(subInteraction.output_text) as {
        subtitles?: Array<{
          start: number;
          end: number;
          text: string;
          style?: string;
        }>;
        transcript?: string;
      } | null;
      if (!parsed) {
        res.status(502).json({
          error: "پاسخ معتبری برای زیرنویس دریافت نشد.",
        });
        return;
      }

      const overlays = (Array.isArray(parsed.subtitles) ? parsed.subtitles : [])
        .map((item, idx) => {
          const start = Math.max(
            0,
            Math.min(videoDuration - 0.3, Number(item.start) || 0)
          );
          const end = Math.max(
            start + 0.5,
            Math.min(videoDuration, Number(item.end) || start + 2)
          );
          const text = String(item.text || "").trim().slice(0, 95);
          if (!text) return null;
          const st = AVAILABLE_TEXT_STYLES.includes(String(item.style))
            ? String(item.style)
            : captionStyle;
          return {
            id: `aisub-${Date.now()}-${idx}`,
            start: Number(start.toFixed(2)),
            end: Number(end.toFixed(2)),
            text,
            style: st,
            x: 0.5,
            y: st === "bold_pop" ? 0.78 : 0.86,
            scale: st === "bold_pop" ? 1.05 : 1,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 48);

      res.json({
        transcript: transcriptText || parsed.transcript || "",
        subtitles: overlays,
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در تولید زیرنویس فارسی.";
      console.error("[/api/ai-subtitles error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: `خطا در ساخت زیرنویس هوشمند: ${msg}`,
      });
    }
  });

  // Step 1 of permission-first AI image flow: propose ideas WITHOUT generating images
  app.post("/api/suggest-images", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        res.status(500).json({
          error:
            "کلید API هوش مصنوعی تنظیم نشده است. لطفاً کلید GEMINI_API_KEY را در Settings > Secrets بررسی کنید.",
        });
        return;
      }

      const {
        channelMode,
        videoTitle,
        segmentLabel,
        currentTime,
        duration,
        topicNote,
        hasHostPhotos,
      } = req.body as {
        channelMode?: string;
        videoTitle?: string;
        segmentLabel?: string;
        currentTime?: number;
        duration?: number;
        topicNote?: string;
        hasHostPhotos?: boolean;
      };

      const activeChannelMode = AVAILABLE_CHANNEL_MODES.includes(String(channelMode))
        ? String(channelMode)
        : "football";
      const channelHint =
        CHANNEL_MODE_HINTS[activeChannelMode] || CHANNEL_MODE_HINTS.football;
      const safeDuration = Math.max(1, Number(duration) || 60);
      const safeTime = Math.max(0, Math.min(safeDuration - 0.5, Number(currentTime) || 0));
      const cleanNote = typeof topicNote === "string" ? topicNote.trim().slice(0, 400) : "";

      const suggestSchema = {
        type: "object",
        properties: {
          suggestions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                time: { type: "number" },
                duration: { type: "number" },
                title: { type: "string" },
                caption: { type: "string" },
                reason: { type: "string" },
                visualPrompt: { type: "string" },
                includeHosts: { type: "boolean" },
              },
              required: [
                "time",
                "duration",
                "title",
                "caption",
                "reason",
                "visualPrompt",
                "includeHosts",
              ],
            },
          },
        },
        required: ["suggestions"],
      };

      const promptText = [
        `حالت کانال یوتیوب: ${activeChannelMode} (${channelHint})`,
        `نام ویدیو: ${(videoTitle || "ویدیوی یوتیوب").slice(0, 120)}`,
        `بخش فعلی روی تایم‌لاین: ${(segmentLabel || "صحنه اصلی").slice(0, 80)} در ثانیه ${safeTime.toFixed(1)} از ${safeDuration.toFixed(1)}`,
        hasHostPhotos
          ? "کاربر عکس خودش و/یا رفیقش را آپلود کرده است و می‌توانید در پیشنهاد از ترکیب چهره آن‌ها در صحنه طنز/توضیحی استفاده کنید."
          : "کاربر هنوز عکس مرجع خودش را آپلود نکرده، اما می‌تواند قبل از تأیید آپلود کند.",
        cleanNote ? `درخواست یا موضوع کاربر: ${cleanNote}` : "",
        "دقیقاً ۲ پیشنهاد عکس خلاقانه، خنده‌دار و توضیحی (نه لوگو و نه متن ریز) برای توضیح بهتر این موضوع بده. title, caption, reason به فارسی خودمانی و جذاب باشند و visualPrompt به انگلیسی دقیق برای مدل تصویرساز باشد.",
      ]
        .filter(Boolean)
        .join("\n");

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "suggest-images",
        candidates: STUDIO_FAST_CANDIDATES,
        system_instruction:
          "تو کارگردان هنری یک کانال طنز و چالش یوتیوب هستی. هیچ عکسی نمی‌سازی؛ فقط پیشنهاد عکس‌های بامزه و توضیحی می‌دهی تا کاربر خودش اول اجازه دهد.",
        input: promptText,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: suggestSchema,
        },
      });

      const parsed = safeParseJsonObject(interaction.output_text) as {
        suggestions?: Array<Record<string, unknown>>;
      } | null;
      if (!parsed) {
        res.status(502).json({ error: "پیشنهاد تصویری دریافت نشد." });
        return;
      }
      const suggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
        .map((img, idx) => {
          const title = typeof img.title === "string" ? img.title.trim().slice(0, 60) : "";
          const visualPrompt =
            typeof img.visualPrompt === "string"
              ? img.visualPrompt.trim().slice(0, 500)
              : "";
          if (!title || !visualPrompt) return null;
          return {
            id: `img-sug-${Date.now()}-${idx}`,
            time: Number(
              Math.max(0, Math.min(safeDuration - 0.5, Number(img.time) || safeTime)).toFixed(2)
            ),
            duration: Number(
              Math.max(1.5, Math.min(6, Number(img.duration) || 3)).toFixed(1)
            ),
            title,
            caption:
              typeof img.caption === "string" ? img.caption.trim().slice(0, 50) : title,
            reason:
              typeof img.reason === "string"
                ? img.reason.trim().slice(0, 140)
                : "برای توضیح بهتر و بامزه‌تر کردن این لحظه",
            visualPrompt,
            includeHosts: typeof img.includeHosts === "boolean" ? img.includeHosts : Boolean(hasHostPhotos),
            status: "pending",
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 3);

      res.json({ suggestions });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در پیشنهاد عکس هوشمند.";
      console.error("[/api/suggest-images error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: `خطا در دریافت پیشنهاد عکس: ${msg}`,
      });
    }
  });

  // Step 2 of permission-first AI image flow: generate ONLY after explicit user approval
  app.post("/api/generate-image", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        res.status(500).json({
          error:
            "کلید API هوش مصنوعی تنظیم نشده است. لطفاً کلید GEMINI_API_KEY را در Settings > Secrets بررسی کنید.",
        });
        return;
      }

      const { approved, visualPrompt, referenceImages } = req.body as {
        approved?: boolean;
        visualPrompt?: string;
        referenceImages?: Array<{ label?: string; role?: string; dataUrl?: string }>;
      };

      if (approved !== true) {
        res.status(400).json({
          error: "برای ساخت تصویر، ابتدا باید اجازه شما ثبت شود.",
        });
        return;
      }

      const prompt = typeof visualPrompt === "string" ? visualPrompt.trim().slice(0, 800) : "";
      if (!prompt) {
        res.status(400).json({ error: "توضیح تصویر (پرامپت) خالی است." });
        return;
      }

      const contentBlocks: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
      > = [];

      let validRefCount = 0;
      if (Array.isArray(referenceImages)) {
        for (const ref of referenceImages.slice(0, 3)) {
          const parsedImg = validateSafeDataUrl(ref?.dataUrl);
          if (parsedImg) {
            contentBlocks.push({
              type: "image",
              mime_type: parsedImg.mimeType,
              data: parsedImg.data,
            });
            validRefCount += 1;
          }
        }
      }

      const fullPrompt =
        validRefCount > 0
          ? `Using the uploaded reference person photo(s) faithfully for likeness, create a funny, expressive, crisp YouTube reaction sticker/illustration that clearly explains the scene. Clean composition, vibrant lighting, no tiny unreadable text. Scene: ${prompt}`
          : `Create a funny, expressive, crisp YouTube reaction illustration/sticker that clearly explains the scene. Clean composition, vibrant studio lighting, no tiny unreadable text. Scene: ${prompt}`;

      contentBlocks.push({ type: "text", text: fullPrompt });

      const interaction = await callGeminiWithRetry(
        "generate-image",
        () =>
          ai.interactions.create({
            model: "gemini-3.1-flash-lite-image",
            input: contentBlocks,
            response_format: {
              type: "image",
              aspect_ratio: "1:1",
            },
            store: false,
          }),
        { timeoutMs: 90_000, maxRetries: 1 }
      );

      const outImg = interaction.output_image;
      if (!outImg?.data) {
        res.status(502).json({
          error: "تصویری از سرویس تولید نشد. لطفاً دوباره امتحان کنید.",
        });
        return;
      }

      const mimeType =
        outImg.mime_type === "image/jpeg" ||
        outImg.mime_type === "image/png" ||
        outImg.mime_type === "image/webp"
          ? outImg.mime_type
          : "image/png";

      res.json({
        imageUrl: `data:${mimeType};base64,${outImg.data}`,
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در ساخت تصویر.";
      let friendly = `خطا در ساخت تصویر: ${msg}`;
      if (status === 429) {
        friendly =
          "سهمیه ساخت تصویر هوش مصنوعی تکمیل شده یا نیاز به کلید با پلن پولی در بخش Settings > Secrets دارد.";
      } else if (status === 403 || (status === 400 && /API_KEY/i.test(msg))) {
        friendly =
          "کلید API دسترسی ساخت تصویر ندارد. لطفاً کلید دارای مجوز را در Settings > Secrets بررسی کنید.";
      }
      console.error("[/api/generate-image error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: friendly,
      });
    }
  });

  // ============================================================
  // Part 2: AI Shorts Maker Endpoint
  // ============================================================
  app.post("/api/ai-shorts", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "کلید GEMINI_API_KEY روی سرور تنظیم نشده است. لطفاً از بخش Settings > Secrets مقدار آن را اضافه کنید.",
        });
        return;
      }

      const body = req.body || {};
      const duration = Math.max(5, Math.min(43200, Number(body.duration) || 60));
      const channelMode = AVAILABLE_CHANNEL_MODES.includes(body.channelMode)
        ? String(body.channelMode)
        : "football";
      const channelHint = CHANNEL_MODE_HINTS[channelMode] || "";
      const count = Math.max(2, Math.min(6, Math.round(Number(body.count) || 4)));
      const minDur = Math.max(8, Math.min(45, Number(body.minDurationSec) || 15));
      const maxDur = Math.max(minDur + 5, Math.min(90, Number(body.maxDurationSec) || 55));
      const topic =
        typeof body.topic === "string" ? body.topic.trim().slice(0, 200) : "";
      const description =
        typeof body.description === "string" ? body.description.trim().slice(0, 2000) : "";
      const customPrompt =
        typeof body.customPrompt === "string" ? body.customPrompt.trim().slice(0, 1200) : "";
      const preferredHook =
        typeof body.preferredHook === "string" ? body.preferredHook.trim().slice(0, 200) : "";
      const segmentsSummary = Array.isArray(body.segments)
        ? body.segments.slice(0, 40).map((s: Record<string, unknown>) => ({
            start: Number(s?.start) || 0,
            end: Number(s?.end) || 0,
            label: String(s?.label || "").slice(0, 80),
            category: String(s?.category || "other").slice(0, 30),
            keep: Boolean(s?.keep),
          }))
        : [];
      const subtitlesSummary = Array.isArray(body.subtitles)
        ? body.subtitles.slice(0, 40).map((t: Record<string, unknown>) => ({
            start: Number(t?.start) || 0,
            end: Number(t?.end) || 0,
            text: String(t?.text || "").slice(0, 120),
          }))
        : [];

      const contentBlocks: Array<Record<string, unknown>> = [];
      if (Array.isArray(body.keyframes)) {
        for (const kf of body.keyframes.slice(0, 6)) {
          const parsed = validateSafeDataUrl(kf?.dataUrl);
          if (parsed) {
            contentBlocks.push({
              type: "image",
              mime_type: parsed.mimeType,
              data: parsed.data,
            });
          }
        }
      }

      const instruction = `تو تدوینگر حرفه‌ای YouTube Shorts و Reels برای کانال‌های فارسی هستی.
سبک کانال: ${channelMode} — ${channelHint}
مدت کل ویدیو: ${duration.toFixed(1)} ثانیه
تعداد شورتز درخواستی: ${count} ایده متفاوت (خنده‌دار، هیجانی، بهترین واکنش، پیچش غیرمنتظره، دیالوگ طلایی)
بازه مدت هر شورت: بین ${minDur} تا ${maxDur} ثانیه
${topic ? `موضوع اصلی ویدیو: «${topic}»` : ""}
${description ? `توضیحات کاربر درباره محتوا و حال‌وهوا:\n${description}` : ""}
${preferredHook ? `قلاب منتخب کاربر از استودیوی Hook & Retention (در شورت اول/مرتبط لحاظ کن): «${preferredHook}»` : ""}
${customPrompt ? `دستور تکمیلی کاربر: ${customPrompt}` : ""}

ساختار فعلی پلان‌های تایم‌لاین:
${JSON.stringify(segmentsSummary)}

زیرنویس‌ها/متن‌های موجود:
${JSON.stringify(subtitlesSummary)}

قوانین مهم:
- خروجی کاملاً فارسی، طبیعی، انسانی و واقعی بر اساس موضوع و محتوای موجود باشد؛ از وعده‌های کلیک‌بیت دروغین پرهیز کن.
- همه بازه‌های start و end حتماً بین 0 و ${duration.toFixed(1)} باشند.
- از میم‌های جدید و وایرال شورتز (sh_fa_stop, sh_fa_plot_twist, sh_fa_secret, sh_fa_legend, sh_fa_mistake, sh_en_hold_up, sh_en_wait_what, sh_en_boom_fact, sh_en_real_talk, sh_en_ratio) در کنار میم‌های محبوب دیگر به شکل هوشمند استفاده کن (۲ تا ۴ میم در هر شورت).
- برای هر شورت از ترنزیشن‌های مدرن (zoom_punch, whip_left, whip_right, neon_sweep, flash_cut, glitch, bokeh_fade, fire_line, blur_cross, rgb_warp) در آرایه transitions استفاده کن.
- برای هر caption استایل کامل بده: style (bold_pop/neon_glow/gradient_pop/glass_card/text_3d/comic_burst/breaking_news)، customColor (hex ۶ رقمی پرکنتراست متناسب با حال‌وهوا)، fontFamily (Lalezar/Vazirmatn/Sahel/Changa/Baloo Bhaijaan 2/Readex Pro)، scale (0.9 تا 1.45)، animIn (elastic_pop/whip_zoom/glitch_flash/bounce/pop/word_by_word) و animOut (fade).
- فقط از memeId های مجاز (${AVAILABLE_MEMES.join(", ")}) و sfxId های مجاز (${AVAILABLE_SFX.join(", ")}) استفاده کن.
- estimatedScore یک امتیاز تخمینی منطقی بین 55 تا 95 باشد.`;

      contentBlocks.push({ type: "text", text: instruction });

      const shortsSystem = `تو تدوینگر حرفه‌ای YouTube Shorts برای کانال‌های فارسی هستی.
فقط یک شیء JSON معتبر برگردان (بدون توضیح اضافی یا markdown) با این ساختار دقیق:
{
  "summary": "خلاصه کوتاه فارسی",
  "shorts": [
    {
      "id": "s1",
      "title": "عنوان جذاب و واقعی فارسی",
      "hookLine": "جمله قلاب ۳ ثانیه اول",
      "style": "funny|exciting|reaction|twist|dialogue|fast_viral",
      "reason": "چرا این بخش پتانسیل شورتز دارد",
      "start": 0,
      "end": 15,
      "cropFocusX": 0.5,
      "cropFocusY": 0.45,
      "musicMood": "پرانرژی / طنز / دراماتیک",
      "estimatedScore": 78,
      "cuts": [{"start":0,"end":15,"label":"برش","speed":1,"effect":"punch_in","zoomLevel":1.08,"freezeFrame":false,"cameraMode":"normal"}],
      "captions": [{"timeOffset":0,"duration":2.6,"text":"متن کوتاه","style":"bold_pop","customColor":"#FBBF24","fontFamily":"Lalezar","scale":1.2,"animIn":"elastic_pop","animOut":"fade"}],
      "memes": [{"timeOffset":4,"duration":1.8,"memeId":"sh_fa_stop","caption":"این تیکه مهمه!"}],
      "sfx": [{"timeOffset":0.2,"sfxId":"whoosh","label":"ووش ورود"}],
      "transitions": [{"timeOffset":5,"transition":"zoom_punch","label":"زوم پانچ"}]
    }
  ]
}`;

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "ai-shorts",
        candidates: STUDIO_FAST_CANDIDATES,
        system_instruction: shortsSystem,
        input: contentBlocks,
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
      });

      const parsed = safeParseJsonObject(interaction.output_text);
      if (!parsed) {
        res.status(502).json({ error: "پاسخ معتبری از هوش مصنوعی شورتز دریافت نشد." });
        return;
      }

      const sanitizedShorts = sanitizeShortsList(
        parsed.shorts,
        duration,
        minDur,
        maxDur,
        ALLOWED_MEMES_SET,
        ALLOWED_SFX_SET
      );

      res.json({
        summary:
          typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 300)
            : "پیشنهاد شورتز آماده شد.",
        shorts: sanitizedShorts,
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در تحلیل هوش مصنوعی شورتز.";
      console.error("[/api/ai-shorts error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: mapFriendlyAiError(status, msg, "شورتز ساز"),
      });
    }
  });

  // ============================================================
  // Part 3: AI Hook & Retention Studio Endpoint
  // ============================================================
  app.post("/api/ai-hook-retention", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "کلید GEMINI_API_KEY روی سرور تنظیم نشده است. لطفاً از بخش Settings > Secrets مقدار آن را اضافه کنید.",
        });
        return;
      }

      const body = req.body || {};
      const duration = Math.max(5, Math.min(43200, Number(body.duration) || 60));
      const videoFormat = body.videoFormat === "short" ? "short" : "long";
      const channelMode = AVAILABLE_CHANNEL_MODES.includes(body.channelMode)
        ? String(body.channelMode)
        : "football";
      const channelHint = CHANNEL_MODE_HINTS[channelMode] || "";
      const projectTitle = typeof body.projectTitle === "string" ? body.projectTitle.slice(0, 140) : "";
      const customGoal = typeof body.customGoal === "string" ? body.customGoal.slice(0, 500) : "";
      const realAnalytics =
        body.realAnalytics && typeof body.realAnalytics === "object" ? body.realAnalytics : null;

      const segmentsSummary = Array.isArray(body.segments)
        ? body.segments.slice(0, 40).map((s: Record<string, unknown>) => ({
            start: Number(s?.start) || 0,
            end: Number(s?.end) || 0,
            label: String(s?.label || "").slice(0, 80),
            category: String(s?.category || "other").slice(0, 30),
            keep: Boolean(s?.keep),
            effect: String(s?.effect || "none").slice(0, 30),
          }))
        : [];

      const subtitlesSummary = Array.isArray(body.subtitles)
        ? body.subtitles.slice(0, 40).map((t: Record<string, unknown>) => ({
            start: Number(t?.start) || 0,
            end: Number(t?.end) || 0,
            text: String(t?.text || "").slice(0, 120),
          }))
        : [];

      const contentBlocks: Array<Record<string, unknown>> = [];
      if (Array.isArray(body.keyframes)) {
        for (const kf of body.keyframes.slice(0, 6)) {
          const parsed = validateSafeDataUrl(kf?.dataUrl);
          if (parsed) {
            contentBlocks.push({
              type: "image",
              mime_type: parsed.mimeType,
              data: parsed.data,
            });
          }
        }
      }

      const instruction = `تو مشاور حرفه‌ای جذب و نگه‌داشت مخاطب (Hook & Retention) برای کانال‌های یوتیوب فارسی هستی.
عنوان پروژه: ${projectTitle || "ویدیوی یوتیوب"}
نوع ویدیو: ${videoFormat === "short" ? "YouTube Shorts (کوتاه و عمودی)" : "ویدیوی بلند یوتیوب"}
سبک کانال: ${channelMode} — ${channelHint}
مدت کل: ${duration.toFixed(1)} ثانیه
${customGoal ? `هدف یا دغدغه کاربر: ${customGoal}` : ""}
${realAnalytics ? `داده واقعی YouTube Analytics ارسالی کاربر: ${JSON.stringify(realAnalytics)}` : "داده واقعی YouTube Analytics ارسال نشده؛ تحلیل باید شفافاً به عنوان تخمین محتوایی ارائه شود."}

پلان‌های تایم‌لاین:
${JSON.stringify(segmentsSummary)}

زیرنویس‌ها/متن‌ها:
${JSON.stringify(subtitlesSummary)}

وظایف دقیق:
1. ۴ تا ۶ گزینه قلاب (Hook) کاملاً طبیعی و فارسی در دسته‌های مختلف (comedy, challenge, football_gaming, curiosity, dramatic, direct_value) که دقیقاً به محتوای واقعی ویدیو وصل باشند و هیچ وعده دروغ یا کلیشه‌ای ندهند.
2. ۲ تا ۳ پلن اینترو خودکار (introPlans) با سبک‌های متفاوت (comedy, energetic, cinematic, mysterious, gaming_football, fast_viral) بدون لو دادن پایان (non-spoiler) و هر کدام حداکثر ۳ ضرب‌آهنگ (beats) کوتاه.
3. ۲ تا ۴ نقطه ریسک افت مخاطب (dropPoints) با زمان دقیق، دلیل واقعی و پیشنهاد کاربردی (cut/zoom/meme/sfx/pace/caption/suspense).
4. ۲ تا ۴ جمله پل نگه‌دارنده مخاطب (bridges) که در میانه ویدیو کنجکاوی ایجاد کنند و به لحظه بعدی (paysOffAt) وصل شوند.
5. گزارش کیفیت (criteria با ۴ تا ۵ معیار و overallEstimatedScore و actionableFixes کوتاه) — صادقانه و تخمینی.`;

      contentBlocks.push({ type: "text", text: instruction });

      const hookSystem = `تو مشاور حرفه‌ای Hook & Retention یوتیوب فارسی هستی.
فقط یک شیء JSON معتبر برگردان (بدون توضیح اضافی یا markdown) با این ساختار دقیق:
{
  "summary": "خلاصه تحلیلی صادقانه",
  "overallEstimatedScore": 74,
  "criteria": [{"id":"hook","label":"قدرت قلاب","score":75,"note":"توضیح کوتاه"}],
  "hooks": [{"id":"h1","category":"comedy|challenge|football_gaming|curiosity|dramatic|direct_value","text":"متن قلاب","onScreenText":"تیتر روی تصویر","groundedReason":"ارتباط واقعی با ویدیو","sourceTime":0,"teaserDuration":4,"recommendedStyle":"comedy|energetic|cinematic|mysterious|gaming_football|fast_viral","noSpoilerSafe":true}],
  "introPlans": [{"hookId":"h1","hookText":"متن قلاب","style":"energetic","totalDuration":8,"musicMood":"حالت موسیقی","onScreenHook":"متن روی صفحه","beats":[{"start":0,"end":3,"label":"ضرب‌آهنگ","effect":"zoom","speedRampPreset":"none","sfxId":"whoosh"}]}],
  "dropPoints": [{"id":"d1","time":15,"endTime":25,"severity":"low|medium|high","reason":"علت افت","fixType":"cut|zoom|meme|sfx|pace|caption|suspense","suggestion":"پیشنهاد عملی","suggestedText":"","suggestedMemeId":"","suggestedSfxId":""}],
  "bridges": [{"id":"b1","time":20,"text":"جمله پل","paysOffAt":45,"reason":"علت"}],
  "actionableFixes": ["پیشنهاد عملی کوتاه"]
}`;

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "ai-hook-retention",
        candidates: STUDIO_FAST_CANDIDATES,
        system_instruction: hookSystem,
        input: contentBlocks,
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
      });

      const parsed = safeParseJsonObject(interaction.output_text);
      if (!parsed) {
        res.status(502).json({ error: "پاسخ معتبری از تحلیل‌گر جذب مخاطب دریافت نشد." });
        return;
      }

      const sanitized = sanitizeHookRetentionResponse(parsed, duration);
      res.json({
        isEstimated: true,
        ...sanitized,
        realAnalytics: realAnalytics || undefined,
        createdAt: Date.now(),
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در تحلیل Hook & Retention.";
      console.error("[/api/ai-hook-retention error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: mapFriendlyAiError(status, msg, "تحلیل جذب مخاطب"),
      });
    }
  });

  // ============================================================
  // Part 4: AI Motion Graphics Studio Endpoint (Shorts-grade kinetic edits)
  // ============================================================
  const ALLOWED_MOTION_OVERLAYS_SET = new Set([
    "rec_badge",
    "confetti",
    "speed_lines",
    "light_leak",
    "floating_hearts",
    "pulse_ring",
    "matrix_rain",
    "smoke_plume",
    "lightning_bolt",
    "explosion_burst",
    "magic_particles",
    "cartoon_burst",
    "arrow_pointer",
    "highlight_circle",
    "highlight_box",
    "comic_shock_lines",
    "rain_fall",
    "snow_fall",
    "crying_tears",
    "wind_gust_fx",
    "fireworks_spark",
    "falling_leaves",
    "bubble_float",
    "star_twinkle",
  ]);
  const ALLOWED_EXTENDED_TEXT_STYLES_SET = new Set([
    ...AVAILABLE_TEXT_STYLES,
    "text_3d",
    "gradient_pop",
    "outlined_shadow",
    "glass_card",
    "metallic_chrome",
    "embossed",
    "animated_bg",
  ]);
  const ALLOWED_FX_EFFECTS_SET = new Set(AVAILABLE_EFFECTS.filter((e) => e !== "none"));
  const ALLOWED_FILTERS_SET = new Set(AVAILABLE_FILTERS);
  const ALLOWED_TRANSITIONS_SET = new Set(AVAILABLE_TRANSITIONS.filter((t) => t !== "cut"));

  app.post("/api/ai-motion-graphics", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            "کلید GEMINI_API_KEY روی سرور تنظیم نشده است. لطفاً از بخش Settings > Secrets مقدار آن را اضافه کنید.",
        });
        return;
      }

      const body = req.body || {};
      const videoDuration = Math.max(2, Math.min(43200, Number(body.duration) || 60));
      const styleId = (
        typeof body.styleId === "string" &&
        MOTION_GRAPHICS_STYLES.some((s) => s.id === body.styleId)
          ? body.styleId
          : "random_auto"
      ) as MotionGraphicsStyleId;
      const styleConfig =
        MOTION_GRAPHICS_STYLES.find((s) => s.id === styleId) || MOTION_GRAPHICS_STYLES[0];
      const intensity = Math.max(0.35, Math.min(1.5, Number(body.intensity) || 1));
      const includeAtmosphere = body.includeAtmosphere !== false;
      const includeTransitions = body.includeTransitions !== false;
      const includeSfx = body.includeSfx !== false;
      const channelMode = AVAILABLE_CHANNEL_MODES.includes(String(body.channelMode))
        ? String(body.channelMode)
        : "general";
      const channelHint = CHANNEL_MODE_HINTS[channelMode] || CHANNEL_MODE_HINTS.general;
      const mgTopic =
        typeof body.topic === "string" ? body.topic.trim().slice(0, 220) : "";
      const mgDescription =
        typeof body.description === "string" ? body.description.trim().slice(0, 4000) : "";
      const viralStyleName =
        typeof body.viralStyleName === "string" ? body.viralStyleName.trim().slice(0, 120) : "";
      const userPrompt =
        typeof body.prompt === "string" && body.prompt.trim()
          ? body.prompt.trim().slice(0, 12000)
          : styleConfig.defaultPrompt;

      const segmentsSummary = Array.isArray(body.segments)
        ? body.segments.slice(0, 60).map((s: Record<string, unknown>) => ({
            start: Number(s?.start) || 0,
            end: Number(s?.end) || 0,
            label: String(s?.label || "").slice(0, 80),
            category: String(s?.category || "other").slice(0, 30),
            keep: Boolean(s?.keep),
          }))
        : [];

      const contentBlocks: Array<Record<string, unknown>> = [];
      if (Array.isArray(body.keyframes)) {
        for (const kf of body.keyframes.slice(0, 8)) {
          const parsed = validateSafeDataUrl(kf?.dataUrl);
          if (parsed) {
            contentBlocks.push({
              type: "image",
              mime_type: parsed.mimeType,
              data: parsed.data,
            });
          }
        }
      }

      const instruction = `تو کارگردان موشن‌گرافیک و تدوینگر حرفه‌ای شورتز، ریلز و یوتیوب فارسی هستی.
سبک موشن‌گرافیک: ${styleConfig.label} — ${styleConfig.shortDesc}
${viralStyleName ? `سبک بصری وایرال منتخب: ${viralStyleName}` : ""}
${mgTopic ? `موضوع اصلی ویدیو: «${mgTopic}»` : ""}
${mgDescription ? `توضیحات و سناریوی کاربر:\n${mgDescription}` : ""}
سبک محتوا: ${channelHint}
مدت کل ویدیو: ${videoDuration.toFixed(1)} ثانیه (حداقل ${Math.max(4, Math.min(18, Math.round(videoDuration / 8)))} لحظه گرافیکی جذاب بچین تا ویدیو زنده، پویا و مثل شورت ویدیوهای وایرال باشد)
شدت افکت‌ها: ${Math.round(intensity * 100)}%
ترنزیشن لایه‌ای: ${includeTransitions ? "بله" : "خیر (آرایه transitionClips خالی باشد)"}
پوشش جوی/موشن (confetti, speed_lines, light_leak, rain_fall, snow_fall, fireworks_spark...): ${includeAtmosphere ? "بله" : "خیر (آرایه animatedOverlays خالی باشد)"}
صداگذاری هماهنگ (SFX): ${includeSfx ? "بله" : "خیر (آرایه sfxEvents خالی باشد)"}

پلان‌های تایم‌لاین:
${JSON.stringify(segmentsSummary)}

دستور کاربر:
${userPrompt}

قوانین دقیق:
- تمام تایم‌ها بین 0 و ${videoDuration.toFixed(1)} باشند.
- متن‌ها باید دقیقاً مرتبط با موضوع و توضیحات کاربر، کوتاه، فارسی، پرانرژی و خوانا باشند (۲ تا ۶ کلمه).
- برای هر textOverlay از animIn خلاقانه مثل elastic_pop، whip_zoom، glitch_flash، typewriter، word_by_word، combo_epic، flip_3d، stamp_drop و فونت فارسی مناسب (Lalezar، Vazirmatn، Sahel، Changa، Baloo Bhaijaan 2، Amiri، Readex Pro) استفاده کن.
- فقط از شناسه‌های مجاز استفاده کن:
  * text style: ${Array.from(ALLOWED_EXTENDED_TEXT_STYLES_SET).join(", ")}
  * fx effect: ${Array.from(ALLOWED_FX_EFFECTS_SET).join(", ")}
  * filter: ${AVAILABLE_FILTERS.join(", ")}
  * transition: ${Array.from(ALLOWED_TRANSITIONS_SET).join(", ")}
  * animatedOverlays kind: ${Array.from(ALLOWED_MOTION_OVERLAYS_SET).join(", ")}
  * sfxId: ${AVAILABLE_SFX.join(", ")}`;

      contentBlocks.push({ type: "text", text: instruction });

      const motionSystem = `فقط یک شیء JSON معتبر برگردان (بدون هیچ متن اضافه یا markdown) با این ساختار:
{
  "summary": "خلاصه کوتاه و خودمونی فارسی از موشن‌گرافیک‌های طراحی‌شده",
  "textOverlays": [{"start":0,"end":2.4,"text":"تیتر جذاب","style":"bold_pop","x":0.5,"y":0.22,"scale":1.15,"customColor":"#FBBF24","fontFamily":"Lalezar","animIn":"elastic_pop","animOut":"fade","aevfxStyle":"deep_glow"}],
  "fxClips": [{"start":0,"end":1.8,"effect":"punch_in","filter":"warm","label":"زوم ضربه‌ای","intensity":0.9}],
  "transitionClips": [{"start":2.8,"end":3.4,"transition":"zoom_punch","label":"زوم پانچ"}],
  "animatedOverlays": [{"start":0,"end":3.2,"kind":"speed_lines","label":"خطوط سرعت","opacity":0.7,"intensity":0.9,"speed":1.2}],
  "sfxEvents": [{"time":0.1,"sfxId":"whoosh","volume":0.75,"label":"ووش ورود","durationScale":1}]
}`;

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "ai-motion-graphics",
        candidates: STUDIO_FAST_CANDIDATES,
        system_instruction: motionSystem,
        input: contentBlocks,
        timeoutMs: 65_000,
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
      });

      const parsed = safeParseJsonObject(interaction.output_text);
      if (!parsed) {
        res.status(502).json({
          error: "پاسخ معتبری از استودیوی موشن‌گرافیک دریافت نشد. دوباره تلاش کنید.",
        });
        return;
      }

      const plan = sanitizeMotionGraphicsPlan(parsed, {
        duration: videoDuration,
        styleId,
        intensity,
        includeAtmosphere,
        includeTransitions,
        includeSfx,
        allowedTextStyles: ALLOWED_EXTENDED_TEXT_STYLES_SET,
        allowedEffects: ALLOWED_FX_EFFECTS_SET,
        allowedFilters: ALLOWED_FILTERS_SET,
        allowedTransitions: ALLOWED_TRANSITIONS_SET,
        allowedOverlays: ALLOWED_MOTION_OVERLAYS_SET,
        allowedSfx: ALLOWED_SFX_SET,
      });

      res.json(plan);
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در ساخت موشن‌گرافیک هوشمند.";
      console.error("[/api/ai-motion-graphics error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: mapFriendlyAiError(status, msg, "استودیوی موشن‌گرافیک"),
      });
    }
  });

  app.post("/api/ai-content-studio", async (req, res) => {
    try {
      const body = req.body || {};
      const techniqueId = String(body.techniqueId || "reels_top5").slice(0, 64);
      const technique = getTechniqueById(techniqueId);
      const topic = typeof body.topic === "string" ? body.topic.trim().slice(0, 180) : "";
      const description =
        typeof body.description === "string" ? body.description.trim().slice(0, 3000) : "";
      const productName =
        typeof body.productName === "string" ? body.productName.trim().slice(0, 120) : "";
      const brandName =
        typeof body.brandName === "string" ? body.brandName.trim().slice(0, 80) : "";
      const audience =
        typeof body.audience === "string" ? body.audience.trim().slice(0, 160) : "";
      const language = body.language === "en" ? "en" : "fa";
      const creativity = Math.max(0.2, Math.min(1, Number(body.creativity) || 0.7));
      const bulkCount = Math.max(1, Math.min(3, Math.round(Number(body.bulkCount) || 1)));
      const durationSec = Math.max(12, Math.min(120, Math.round(Number(body.durationSec) || 30)));

      if (!topic && !productName && !description) {
        res.status(400).json({
          error: "لطفاً موضوع، نام محصول یا توضیحات دلخواه را وارد کنید.",
        });
        return;
      }

      const contentCacheKey = JSON.stringify([
        "cs",
        techniqueId,
        topic,
        description.slice(0, 300),
        productName,
        brandName,
        audience,
        language,
        creativity,
        bulkCount,
        durationSec,
      ]);
      const cachedScenario = getCachedAi(contentCacheKey);
      if (cachedScenario) {
        res.json(cachedScenario);
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.json(
          buildOfflineContentScenario({
            techniqueId,
            topic,
            description,
            productName,
            brandName,
            audience,
            language,
            creativity,
            bulkCount,
            durationSec,
          })
        );
        return;
      }

      const langLabel = language === "en" ? "English" : "فارسی محاوره‌ای روان و حرفه‌ای";
      const userPrompt = `تو متخصص ارشد تولید محتوای وایرال، سناریونویسی ریلز و کمپین‌های وارم‌آپ هستی.
تکنیک انتخابی: ${technique.title} (${technique.shortCode})
هدف تکنیک: ${technique.desc}
راهنمای ساختاری: ${technique.promptHint}
موضوع: ${topic || productName || "نامشخص"}
${productName ? `نام محصول/خدمت: ${productName}` : ""}
${brandName ? `نام برند/پیج: ${brandName}` : ""}
${audience ? `مخاطب هدف: ${audience}` : ""}
${description ? `توضیحات دلخواه کاربر:\n${description}` : ""}
زبان خروجی: ${langLabel}
میزان خلاقیت: ${Math.round(creativity * 100)}%
تعداد سناریو: ${bulkCount}
مدت ویدیو برای ۶ سکانس موشن‌گرافیک: ${durationSec} ثانیه

یک سناریوی بسیار جذاب، کاربردی، بدون شعار و آماده ضبط/اجرا بساز. هم متن کامل قابل‌ویرایش در items تولید کن و هم دقیقا ۶ سکانس کوتاه و کوبنده در scenes بساز تا مستقیم روی پیش‌نمایش انیمیشن وایرال استودیو نمایش داده شود.`;

      const systemInstruction = `فقط یک شیء JSON معتبر بدون markdown برگردان:
{
  "summary": "خلاصه ۱ جمله‌ای",
  "items": [
    {
      "title": "عنوان جذاب",
      "body": "متن سناریو خط‌به‌خط با قلاب، بدنه و دیالوگ",
      "cta": "دعوت به اقدام"
    }
  ],
  "scenes": [
    {
      "kicker": "تیتر مقدماتی کوتاه بالای تصویر",
      "headline": "تیتر اصلی کوبنده حداکثر ۵ کلمه",
      "caption": "توضیح کوتاه پایین کادر",
      "durationSec": 5,
      "calloutNumber": "1",
      "sfxId": "whoosh",
      "transition": "zoom_punch"
    }
  ]
}`;

      const { interaction } = await createInteractionWithFallback(ai, {
        label: "ai-content-studio",
        candidates: STUDIO_FAST_CANDIDATES,
        system_instruction: systemInstruction,
        input: [{ type: "text", text: userPrompt }],
        timeoutMs: 60_000,
        response_format: {
          type: "text",
          mime_type: "application/json",
        },
      });

      const parsed = safeParseJsonObject(interaction.output_text);
      if (!parsed) {
        throw new Error("پاسخ معتبری از مدل دریافت نشد.");
      }

      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const items = rawItems
        .slice(0, bulkCount)
        .map((it: unknown, idx: number) => {
          const obj = (it || {}) as Record<string, unknown>;
          return {
            title: String(obj.title || `${technique.shortCode} #${idx + 1}`).slice(0, 120),
            body: String(obj.body || "").slice(0, 6000),
            cta: String(obj.cta || "").slice(0, 320),
          };
        })
        .filter((it) => it.body.trim().length > 0);

      const formattedScript =
        items.length > 0
          ? items
              .map((it) => `=== ${it.title} ===\n\n${it.body}\n\nCTA: ${it.cta}`)
              .join("\n\n--------------------------------\n\n")
          : String(parsed.formattedScript || "");

      const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
      const perScene = Number((durationSec / 6).toFixed(1));
      const cleanScenes =
        rawScenes.length >= 4
          ? rawScenes.slice(0, 8).map((s: unknown, idx: number) => {
              const obj = (s || {}) as Record<string, unknown>;
              const sfxRaw = String(obj.sfxId || "pop");
              const trRaw = String(obj.transition || "zoom_punch");
              return {
                id: `sc-${idx + 1}`,
                kicker: String(obj.kicker || `بخش ${idx + 1}`).slice(0, 60),
                headline: String(obj.headline || topic || `تیتر ${idx + 1}`).slice(0, 60),
                caption: String(obj.caption || "").slice(0, 110),
                durationSec: Math.max(1.5, Math.min(20, Number(obj.durationSec) || perScene)),
                calloutNumber: obj.calloutNumber ? String(obj.calloutNumber).slice(0, 8) : String(idx + 1),
                sfxId: (AVAILABLE_SFX.includes(sfxRaw) ? sfxRaw : "pop") as SfxId,
                transition: (AVAILABLE_TRANSITIONS.includes(trRaw)
                  ? trRaw
                  : "zoom_punch") as TransitionId,
              };
            })
          : parseScriptToMotionScenes(formattedScript, {
              topic,
              productName,
              technique,
              durationSec,
            });

      const scenarioResponse = {
        summary: String(
          parsed.summary ||
            `${items.length || 1} سناریو با تکنیک ${technique.shortCode} آماده شد.`
        ).slice(0, 260),
        formattedScript,
        items:
          items.length > 0
            ? items
            : [
                {
                  title: `${technique.shortCode} — ${topic || productName}`,
                  body: formattedScript,
                  cta: "",
                },
              ],
        scenes: cleanScenes,
        source: "cloud",
      };
      setCachedAi(contentCacheKey, scenarioResponse);
      res.json(scenarioResponse);
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const msg = errObj?.message || "خطا در تولید سناریو.";
      console.error("[/api/ai-content-studio error]", status, msg);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: mapFriendlyAiError(status, msg, "استودیوی سناریو و محتوا"),
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath).toLowerCase();
          const normPath = filePath.replace(/\\/g, "/");
          if (base.endsWith(".webmanifest")) {
            res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache");
          } else if (base === "sw.js" || base === "registersw.js") {
            res.setHeader("Content-Type", "application/javascript; charset=utf-8");
            res.setHeader("Service-Worker-Allowed", "/");
            res.setHeader("Cache-Control", "no-cache");
          } else if (base.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (
            normPath.includes("/assets/") &&
            !normPath.includes("/aistudio/") &&
            /\.(?:js|css|woff2?)$/i.test(base)
          ) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );
    app.get("/api/*", (_req, res) => {
      res.status(404).json({ error: "آدرس API مورد نظر یافت نشد." });
    });
    app.get("*", (req, res) => {
      if (
        /\.(?:js|mjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|mp3|wav|m4a|mp4|webm|webmanifest|json|map)$/i.test(
          req.path
        )
      ) {
        res.status(404).send("Not found");
        return;
      }
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build not found");
      }
    });
  }

  // Global Express JSON error middleware so unexpected errors never crash or return raw HTML stack traces
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error("[Express Error]", req.method, req.path, err);
      if (res.headersSent) return;
      res.status(500).json({
        error: "خطای داخلی موقت در سرور رخ داد. لطفاً دوباره تلاش کنید.",
      });
    }
  );

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Tadvingar studio server listening on http://localhost:${PORT}`);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("[Process unhandledRejection]", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[Process uncaughtException]", err);
});

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
