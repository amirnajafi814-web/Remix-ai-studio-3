// On-device, zero-cost, unlimited Persian editing assistant engine.
// Runs locally in the browser with ZERO internet calls and ZERO API quotas.
// Used seamlessly whenever the device is offline, a cloud request times out,
// or Gemini rate limits/keys block cloud requests.

import type {
  AiDirectorPlan,
  AiEditVariant,
  AnimatedOverlayClip,
  AspectRatio,
  ChannelModeId,
  EffectId,
  FilterId,
  FxLayerClip,
  MemeEvent,
  SfxEvent,
  ShortsCandidate,
  TextOverlay,
  TextStyleId,
  TransitionClip,
  TransitionId,
  VideoSegment,
} from "../types/editor";
import type {
  MotionGraphicsPlan,
  MotionGraphicsStyleId,
} from "./motionGraphicsPlanner.ts";
import { DEFAULT_TRACK_IDS } from "./multitrackOps.ts";
import { createSpeedRampFromPreset } from "./speedRamp.ts";

export interface OfflineCoachSuggestion {
  id: string;
  title: string;
  reason: string;
  prompt: string;
}

export function isOfflineOrQuotaError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /Failed to fetch|NetworkError|Load failed|ارتباط با سرور|قطع شد|timeout|timed out|زمان پاسخ|سهمیه|RESOURCE_EXHAUSTED|quota|429|API_KEY|کلید API|دسترسی به API|503|شلوغ است|502|504/i.test(
    msg
  );
}

function uid(prefix: string, idx: number): string {
  return `${prefix}-${Date.now()}-${idx}`;
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function parseOfflineCommandIntent(prompt: string): {
  speed?: number;
  filter?: FilterId;
  effect?: EffectId;
  transition?: TransitionId;
  wantZoom: boolean;
  wantSubtitles: boolean;
  wantMeme: boolean;
  wantSfx: boolean;
  wantTrimShort: boolean;
  wantRemoveIntroOutro: boolean;
  wantCalm: boolean;
  wantEnergetic: boolean;
  wantComedy: boolean;
  wantHook: boolean;
  wantSpeedRamp: boolean;
  wantClearOverlays: boolean;
  quotedText: string | null;
} {
  const p = prompt.trim().toLowerCase();

  let speed: number | undefined;
  const speedMatch = p.match(/(\d+(?:[.,]\d+)?)\s*x|سرعت\s*(\d+(?:[.,]\d+)?)/);
  if (speedMatch) {
    const val = Number((speedMatch[1] || speedMatch[2] || "").replace(",", "."));
    if (Number.isFinite(val) && val >= 0.3 && val <= 3) speed = round2(val);
  } else if (/اسلوموشن|آهسته|کندتر|اسلو/.test(p)) {
    speed = 0.6;
  } else if (/خیلی تند|سریع‌تر|سریعتر|تند کن|فست|تایم\s*لپس/.test(p)) {
    speed = 1.35;
  }

  let filter: FilterId | undefined;
  if (/سیاه\s*و?\s*سفید|نوار|نوستالژی.*تیره|noir/.test(p)) filter = "noir";
  else if (/سینمایی|فیلمی|cinematic/.test(p)) filter = "cinematic";
  else if (/گرم|آفتابی|طلایی|warm/.test(p)) filter = "warm";
  else if (/سرد|آبی|cool/.test(p)) filter = "cool";
  else if (/قدیمی|وینتیج|نوستالژی|vintage/.test(p)) filter = "vintage";
  else if (/رویایی|نرم|dreamy/.test(p)) filter = "dreamy";
  else if (/شاد|پررنگ|زنده|vibrant/.test(p)) filter = "vibrant";
  else if (/کنتراست|تیز|contrast/.test(p)) filter = "contrast";

  let effect: EffectId | undefined;
  if (/گلیچ|glitch/.test(p)) effect = "glitch";
  else if (/لرزش|شیک|shake/.test(p)) effect = "shake";
  else if (/فلش|flash/.test(p)) effect = "flash";
  else if (/پانچ|ضربه/.test(p)) effect = "punch_in";
  else if (/زوم\s*آوت|عقب/.test(p)) effect = "zoom_out";
  else if (/زوم|zoom|نزدیک/.test(p)) effect = "cinematic_zoom";
  else if (/نور|light/.test(p)) effect = "light_leaks";
  else if (/وینیت|حاشیه/.test(p)) effect = "vignette";

  let transition: TransitionId | undefined;
  if (/محو|فید|نرم|fade/.test(p)) transition = "fade";
  else if (/بوکه|bokeh/.test(p)) transition = "bokeh_fade";
  else if (/فلش.*ترنز|فلاش/.test(p)) transition = "flash_cut";
  else if (/زوم\s*پانچ|کوبنده/.test(p)) transition = "zoom_punch";
  else if (/گلیچ/.test(p)) transition = "glitch";
  else if (/جامپ\s*کات|کات\s*تند|کات|سریع/.test(p)) transition = "cut";
  else if (/ترنزیشن|جابه/.test(p)) transition = "smooth_warp";

  const quotedMatch = prompt.match(/[«"]([^»"]{2,60})[»"]/);
  const quotedText = quotedMatch ? quotedMatch[1].trim() : null;

  const wantComedy = /کمدی|میم|طنز|خنده|شوخی|فان|سوتی|پانچ/.test(p);
  const wantEnergetic =
    /پرانرژی|هیجانی|وایرال|خفن|حرفه‌ای|حرفه ای|تند|ادیت\s*بزن|تدوین\s*کن|اتومات|کامل|یوتیوب|ریلز|شورت/.test(p);

  return {
    speed,
    filter,
    effect,
    transition,
    wantZoom: /زوم|zoom|پانچ|نزدیک|شوک|واکنش/.test(p) || wantComedy || wantEnergetic,
    wantSubtitles: /زیرنویس|تیتر|متن|نوشته|کپشن|عنوان/.test(p) || Boolean(quotedText) || wantEnergetic,
    wantMeme: /میم|فان|خنده|طنز|شوخی|کمدی|سوتی/.test(p),
    wantSfx: /افکت\s*صدا|صدا|ووش|بوم|sfx|موزیک|هیجان|با\s*دام|ویولن/.test(p) || wantComedy || wantEnergetic,
    wantTrimShort: /کوتاه|خلاصه|شورت|ریلز|برش|کات|پاک|حذف|تند|وایرال|ادیت|تدوین/.test(p),
    wantRemoveIntroOutro: /اول.*حذف|آخر.*حذف|سکوت|اضافی|خلاصه|کوتاه|تکراری|خسته|ببر|ببُر/.test(p),
    wantCalm: /آرام|ساده|تمیز|مینیمال|طبیعت|ولاگ|پادکست/.test(p) && !wantComedy,
    wantEnergetic,
    wantComedy,
    wantHook: /قلاب|هوک|۳ ثانیه|شروع/.test(p) || wantEnergetic,
    wantSpeedRamp: /رمپ|سرعت|اسلو|تایم\s*لپس|مونتاژ/.test(p) || wantEnergetic || wantComedy,
    wantClearOverlays: /بدون میم|حذف میم|پاک کردن میم|بدون متن/.test(p),
    quotedText,
  };
}

export function runOfflineAiEdit(params: {
  prompt: string;
  duration: number;
  channelMode: ChannelModeId;
  segments: VideoSegment[];
  existingSfx?: SfxEvent[];
  existingMemes?: MemeEvent[];
  existingTexts?: TextOverlay[];
  isQuotaFallback?: boolean;
}): {
  summary: string;
  segments: VideoSegment[];
  sfxEvents: SfxEvent[];
  memeEvents: MemeEvent[];
  textOverlays: TextOverlay[];
} {
  const safeDur = Math.max(5, params.duration || 60);
  const intent = parseOfflineCommandIntent(params.prompt);
  const isComedyMode =
    intent.wantComedy || String(params.channelMode) === "comedy" || params.channelMode === "jokes";
  const isQuiet =
    intent.wantCalm ||
    ((params.channelMode === "podcast" || params.channelMode === "horror") && !isComedyMode);

  let baseSegments = params.segments.length
    ? params.segments.map((s) => ({ ...s }))
    : [
        {
          id: uid("off-seg", 0),
          start: 0,
          end: safeDur,
          keep: true,
          label: "بخش اصلی",
          category: "intro" as const,
          speed: 1,
          filter: "none" as const,
          effect: "none" as const,
          transition: "cut" as const,
          zoomLevel: 1,
          order: 0,
          protected: false,
        },
      ];

  // Phase 6: ALWAYS perform real multi-beat cutting on long unlocked segments (not only when length === 1!)
  let addedCutsCount = 0;
  if (intent.wantTrimShort || intent.wantEnergetic || isComedyMode) {
    const splitOut: VideoSegment[] = [];
    const targetSlice = isComedyMode ? 6.5 : intent.wantEnergetic ? 7.5 : 9;
    const minSplittable = 11;

    baseSegments.forEach((seg) => {
      const segDur = seg.end - seg.start;
      if (seg.protected || segDur < minSplittable) {
        splitOut.push(seg);
        return;
      }
      const pieces = Math.min(6, Math.max(2, Math.round(segDur / targetSlice)));
      const step = segDur / pieces;
      for (let i = 0; i < pieces; i++) {
        const pieceStart = round2(seg.start + i * step);
        const pieceEnd = i === pieces - 1 ? round2(seg.end) : round2(seg.start + (i + 1) * step);
        const isHook = splitOut.length === 0 && i === 0;
        const isMidPeak = i === Math.floor(pieces / 2);
        const label = isHook
          ? "قلاب شروع"
          : isComedyMode && isMidPeak
          ? "پانچ‌لاین / واکنش"
          : isMidPeak
          ? `${seg.label || "بخش"} · اوج`
          : `${seg.label || "بخش"} · برش ${i + 1}`;
        splitOut.push({
          ...seg,
          id: uid("off-cut", splitOut.length),
          start: pieceStart,
          end: pieceEnd,
          label,
          category: isHook
            ? "intro"
            : isMidPeak
            ? isComedyMode
              ? "laugh"
              : "climax"
            : i === pieces - 1
            ? "other"
            : seg.category,
          order: splitOut.length,
        });
      }
      addedCutsCount += pieces - 1;
    });
    baseSegments = splitOut;
  }

  let removedCount = 0;
  let rampCount = 0;
  const actions: string[] = [];
  const nextSegments = baseSegments.map((seg, idx) => {
    if (seg.protected) return seg;
    const next: VideoSegment = { ...seg, order: idx };
    const isEven = idx % 2 === 0;
    const isPeak = idx === Math.floor(baseSegments.length / 2) || seg.category === "climax" || seg.category === "laugh";

    // Speed & dynamic speed ramps
    if (intent.speed !== undefined) {
      next.speed = intent.speed;
    } else if (intent.wantEnergetic && !isQuiet) {
      next.speed = isPeak && isComedyMode ? 0.85 : isEven ? 1.08 : 1.15;
    }
    if (intent.wantSpeedRamp && !isQuiet) {
      if (isComedyMode && isPeak) {
        next.speedRamp = createSpeedRampFromPreset("bullet_time");
        rampCount++;
      } else if (idx === 0) {
        next.speedRamp = createSpeedRampFromPreset("flash_in");
        rampCount++;
      } else if (isPeak) {
        next.speedRamp = createSpeedRampFromPreset("hero_slow");
        rampCount++;
      } else if (idx % 3 === 1) {
        next.speedRamp = createSpeedRampFromPreset("montage");
        rampCount++;
      }
    }

    // Dynamic camera mode switches
    if (!isQuiet && baseSegments.length >= 3) {
      if (idx === 0 && intent.wantHook) next.camMode = "facecam_full";
      else if (isPeak) next.camMode = "pip_zoom";
      else next.camMode = isEven ? "pip" : "gameplay_full";
    }

    // Color & filter variety
    if (intent.filter) {
      next.filter = intent.filter;
    } else if (isComedyMode && isPeak) {
      next.filter = "noir";
    } else if (isQuiet && next.filter === "none") {
      next.filter = params.channelMode === "horror" ? "noir" : "warm";
    } else if (intent.wantEnergetic && next.filter === "none") {
      next.filter = isEven ? "vibrant" : "cinematic";
    }

    // Zoom & motion effects
    if (intent.effect) {
      next.effect = intent.effect;
      if (intent.wantZoom) next.zoomLevel = Math.max(1.16, next.zoomLevel || 1);
    } else if (intent.wantZoom && (isEven || isPeak)) {
      next.effect = isPeak ? "punch_in" : "cinematic_zoom";
      next.zoomLevel = isPeak ? 1.24 : 1.14;
    } else if (isComedyMode && isPeak) {
      next.effect = "shake";
      next.zoomLevel = 1.22;
    }

    // Transitions
    if (intent.transition) {
      next.transition = idx === 0 ? "cut" : intent.transition;
    } else if (idx > 0) {
      next.transition = isQuiet
        ? "fade"
        : isComedyMode
        ? isEven
          ? "cut"
          : "zoom_punch"
        : intent.wantEnergetic
        ? isEven
          ? "flash_cut"
          : "zoom_punch"
        : "bokeh_fade";
    }

    // Non-destructive dead-air/filler cuts when trimming/summarizing
    const shouldTrimSlice =
      (intent.wantRemoveIntroOutro || intent.wantTrimShort) &&
      baseSegments.length >= 5 &&
      !isPeak &&
      idx !== 0 &&
      (idx === baseSegments.length - 1 || (baseSegments.length >= 8 && idx % 4 === 3));
    if (shouldTrimSlice) {
      next.keep = false;
      removedCount++;
    }
    return next;
  });

  if (addedCutsCount > 0) actions.push(`${addedCutsCount} برش جدید روی تایم‌لاین`);
  if (removedCount > 0) actions.push(`${removedCount} پلان کم‌انرژی حذف غیرمخرب (قابل بازگردانی)`);
  if (rampCount > 0) actions.push(`${rampCount} رمپ سرعت`);
  if (intent.speed !== undefined) actions.push(`سرعت روی ${intent.speed}x`);
  if (intent.filter) actions.push(`فیلتر «${intent.filter}»`);
  else if (isComedyMode) actions.push("رنگ پرانرژی + noir روی لحظه اوج");
  else if (isQuiet) actions.push("رنگ گرم و آرام");
  else if (intent.wantEnergetic) actions.push("رنگ زنده و ریتم سریع");
  if (intent.wantZoom || intent.effect) actions.push("پانچ‌زوم و افکت حرکتی");

  const keptSegments = nextSegments.filter((s) => s.keep);

  // Synced SFX events across cuts & climax
  const sfxEvents: SfxEvent[] = [...(params.existingSfx || [])];
  let addedSfx = 0;
  if (intent.wantSfx && !intent.wantClearOverlays) {
    const targetCuts = keptSegments.slice(0, 10);
    targetCuts.forEach((seg, idx) => {
      if (sfxEvents.length >= 16) return;
      const isPeak = seg.category === "climax" || seg.category === "laugh";
      if (idx === 0) {
        sfxEvents.push({
          id: uid("off-sfx", idx),
          time: round2(clamp(seg.start + 0.05, 0, safeDur - 0.1)),
          sfxId: isComedyMode ? "mp3_wow" : "whoosh",
          volume: isQuiet ? 0.45 : 0.72,
          label: isComedyMode ? "واو شروع طنز" : "ووش قلاب شروع",
          trackId: DEFAULT_TRACK_IDS.sfx,
        });
        addedSfx++;
      } else if (isPeak) {
        sfxEvents.push({
          id: uid("off-sfx", idx),
          time: round2(clamp(seg.start + 0.15, 0, safeDur - 0.1)),
          sfxId: isComedyMode ? "badumtss" : "boom",
          volume: 0.78,
          label: isComedyMode ? "با دام تس پانچ‌لاین" : "بوم اوج لحظه",
          trackId: DEFAULT_TRACK_IDS.sfx,
        });
        addedSfx++;
      } else if (idx % 2 === 1) {
        sfxEvents.push({
          id: uid("off-sfx", idx),
          time: round2(clamp(seg.start, 0, safeDur - 0.1)),
          sfxId: idx % 4 === 1 ? "whoosh" : "pop",
          volume: isQuiet ? 0.4 : 0.62,
          label: idx % 4 === 1 ? "ووش برش" : "پاپ ترنزیشن",
          trackId: DEFAULT_TRACK_IDS.sfx,
        });
        addedSfx++;
      }
    });
    if (addedSfx > 0) actions.push(`${addedSfx} افکت صوتی هماهنگ`);
  }

  // Meme events for comedy/meme/viral commands
  const memeEvents: MemeEvent[] = intent.wantClearOverlays ? [] : [...(params.existingMemes || [])];
  let addedMemes = 0;
  if ((intent.wantMeme || isComedyMode) && !intent.wantClearOverlays && !isQuiet) {
    const candidates = keptSegments.slice(1);
    const memePool: Array<{ memeId: MemeEvent["memeId"]; caption: string }> = isComedyMode
      ? [
          { memeId: "shocked_cat", caption: "پشمام! 😂" },
          { memeId: "wait_what", caption: "این دیگه چی بود؟" },
          { memeId: "mind_blown", caption: "منفجر شدم!" },
        ]
      : [
          { memeId: "cool_dog", caption: "عالی!" },
          { memeId: "mind_blown", caption: "چه لحظه‌ای!" },
        ];
    const maxMemes = isComedyMode ? 3 : 2;
    for (let i = 0; i < Math.min(maxMemes, candidates.length); i++) {
      const seg = candidates[Math.min(candidates.length - 1, Math.floor(((i + 0.5) * candidates.length) / maxMemes))];
      const start = round2(clamp(seg.start + 0.5, 0, Math.max(0, safeDur - 2.6)));
      const pick = memePool[i % memePool.length];
      memeEvents.push({
        id: uid("off-meme", i),
        start,
        end: round2(Math.min(safeDur, start + 2.4)),
        memeId: pick.memeId,
        caption: pick.caption,
        x: i % 2 === 0 ? 0.78 : 0.22,
        y: 0.26,
        scale: 0.9,
        animation: isComedyMode ? "bounce" : "pop",
        trackId: DEFAULT_TRACK_IDS.image,
      });
      addedMemes++;
    }
    if (addedMemes > 0) actions.push(`${addedMemes} میم واکنشی`);
  }

  // Persian text overlays: hook + mid callout + outro CTA
  const textOverlays: TextOverlay[] = intent.wantClearOverlays ? [] : [...(params.existingTexts || [])];
  let addedTexts = 0;
  if (intent.wantSubtitles && !intent.wantClearOverlays) {
    const first = keptSegments[0] || nextSegments[0];
    const mid = keptSegments[Math.floor(keptSegments.length / 2)] || first;
    const last = keptSegments[keptSegments.length - 1] || first;

    const addTxt = (
      idx: number,
      seg: VideoSegment,
      text: string,
      style: TextStyleId,
      y: number,
      maxLen = 3.2
    ) => {
      const start = round2(clamp(seg.start + 0.2, 0, Math.max(0, safeDur - 1.6)));
      textOverlays.push({
        id: uid("off-txt", idx),
        start,
        end: round2(Math.min(safeDur, start + Math.min(maxLen, Math.max(1.5, seg.end - seg.start - 0.2)))),
        text,
        style,
        x: 0.5,
        y,
        scale: 1,
        animIn: isQuiet ? "fade" : "elastic_pop",
        animOut: "fade",
        trackId: DEFAULT_TRACK_IDS.text,
      });
      addedTexts++;
    };

    addTxt(
      0,
      first,
      intent.quotedText ||
        (isComedyMode ? "آماده‌اید برای این سوتی؟ 😂" : isQuiet ? "شروع یک لحظه زیبا" : "تا آخرش ببین! 🔥"),
      isQuiet ? "subtitle" : "bold_pop",
      isQuiet ? 0.82 : 0.2
    );
    if (mid.id !== first.id) {
      addTxt(
        1,
        mid,
        isComedyMode ? "اینجاش بهترین تیکه‌ست! 💀" : "نقطه اوج ویدیو!",
        isComedyMode ? "meme_top" : "comic_burst",
        0.78,
        2.8
      );
    }
    if (last.id !== first.id && last.id !== mid.id) {
      addTxt(2, last, "لایک و سابسکرایب یادت نره ❤️", "lower_third", 0.84, 3);
    }
    if (addedTexts > 0) actions.push(`${addedTexts} تیتر/زیرنویس فارسی`);
  }

  const prefix = params.isQuotaFallback
    ? "سهمیه سرویس ابری موقتاً پر بود — با موتور هوشمند محلی انجام شد: "
    : "تدوین با موتور هوشمند محلی انجام شد: ";

  return {
    summary:
      actions.length > 0
        ? `${prefix}${actions.join(" · ")}.`
        : `${prefix}تنظیمات نور، ریتم، برش و ترنزیشن روی کل تایم‌لاین اعمال شد.`,
    segments: nextSegments,
    sfxEvents,
    memeEvents,
    textOverlays,
  };
}

export function buildOfflineAiDirectorPlan(params: {
  prompt: string;
  duration: number;
  channelMode: ChannelModeId;
  segments: VideoSegment[];
}): AiDirectorPlan {
  const safeDur = Math.max(5, params.duration || 60);
  const base = params.segments.length
    ? params.segments
    : [
        {
          id: uid("dir-base", 0),
          start: 0,
          end: safeDur,
          keep: true,
          label: "بخش اصلی",
          category: "intro" as const,
          speed: 1,
          filter: "none" as const,
          effect: "none" as const,
          transition: "cut" as const,
          zoomLevel: 1,
          order: 0,
          protected: false,
        },
      ];

  const makeVariant = (
    id: string,
    title: string,
    styleTag: string,
    description: string,
    reasoning: string,
    musicMood: string,
    filter: FilterId,
    effect: EffectId,
    transition: TransitionId,
    speed: number,
    caption: string,
    textStyle: TextStyleId,
    addSfx: boolean
  ): AiEditVariant => {
    const segs: VideoSegment[] = base.map((s, idx) =>
      s.protected
        ? { ...s }
        : {
            ...s,
            filter,
            effect: idx % 2 === 0 ? effect : "none",
            transition: idx === 0 ? "cut" : transition,
            speed,
            zoomLevel: effect === "punch_in" ? 1.14 : effect === "cinematic_zoom" ? 1.08 : 1,
          }
    );
    const sfxEvents: SfxEvent[] = addSfx
      ? segs.slice(1, 5).map((s, i) => ({
          id: uid(`dir-sfx-${id}`, i),
          time: round2(clamp(s.start, 0, safeDur - 0.1)),
          sfxId: i % 2 === 0 ? "whoosh" : "pop",
          volume: 0.55,
          label: i % 2 === 0 ? "ووش" : "پاپ",
          trackId: DEFAULT_TRACK_IDS.sfx,
        }))
      : [];
    const textOverlays: TextOverlay[] = [
      {
        id: uid(`dir-txt-${id}`, 0),
        start: 0.4,
        end: round2(Math.min(safeDur, 3.6)),
        text: caption,
        style: textStyle,
        x: 0.5,
        y: textStyle === "subtitle" ? 0.82 : 0.24,
        scale: 1,
        animIn: textStyle === "subtitle" ? "fade" : "elastic_pop",
        animOut: "fade",
        trackId: DEFAULT_TRACK_IDS.text,
      },
    ];
    return {
      id,
      title,
      description,
      styleTag,
      musicMood,
      reasoning,
      segments: segs,
      sfxEvents,
      memeEvents: [],
      textOverlays,
    };
  };

  return {
    prompt: params.prompt,
    summary:
      "۳ نسخه پیشنهادی با موتور هوشمند محلی (آفلاین · رایگان و نامحدود) آماده شد؛ هر کدام را که دوست داری انتخاب کن.",
    conflicts: [],
    createdAt: Date.now(),
    variants: [
      makeVariant(
        "offline_clean",
        "نسخه ۱: آرام و سینمایی",
        "سینمایی",
        "رنگ گرم طبیعی، زوم ملایم و ترنزیشن محو تمیز — مناسب ویدیوی روزمره و طبیعت.",
        "حفظ حس واقعی تصویر بدون شلوغی اضافی.",
        "آرام و دلنشین",
        "warm",
        "cinematic_zoom",
        "fade",
        1,
        "یک لحظه آرام و ماندگار",
        "subtitle",
        false
      ),
      makeVariant(
        "offline_energetic",
        "نسخه ۲: پرانرژی و ریتم‌دار",
        "پرانرژی",
        "رنگ زنده، زوم ضربه‌ای، سرعت کمی بالاتر و افکت صوتی هماهنگ.",
        "افزایش جذابیت در ثانیه‌های اول و جلوگیری از افت ریتم.",
        "شاد و پرتحرک",
        "vibrant",
        "punch_in",
        "zoom_punch",
        1.1,
        "اینجا رو از دست نده!",
        "bold_pop",
        true
      ),
      makeVariant(
        "offline_short",
        "نسخه ۳: آماده ریلز و شورتز",
        "شورتز",
        "کنتراست شفاف، برش سریع، تیتر درشت خوانا و ریتم فشرده موبایل.",
        "بهینه برای دیده‌شدن سریع روی صفحه گوشی.",
        "مدرن و سریع",
        "contrast",
        "zoom_in",
        "flash_cut",
        1.18,
        "نکته مهم ویدیو!",
        "neon_glow",
        true
      ),
    ],
  };
}

export function buildOfflineShortsCandidates(params: {
  duration: number;
  count: number;
  minDur: number;
  maxDur: number;
  segments: VideoSegment[];
  topic?: string;
  description?: string;
}): ShortsCandidate[] {
  const safeDur = Math.max(5, params.duration || 60);
  const targetCount = clamp(Math.round(params.count || 3), 1, 6);
  const kept = params.segments.filter((s) => s.keep);
  const pool = kept.length > 0 ? kept : params.segments;
  const clipLen = clamp(Math.min(params.maxDur || 25, Math.max(params.minDur || 8, safeDur / targetCount)), 4, safeDur);
  const topicText = params.topic?.trim();

  const labels = [
    { title: "شروع سریع و قلاب شوک", hook: topicText ? `${topicText} — این اشتباه رو نکن!` : "این لحظه رو حتماً تا آخر ببین!", style: "fast_viral" as const },
    { title: "بخش اوج و واکنش", hook: topicText ? `راز اصلی ${topicText}!` : "بهترین بخش ویدیو دقیقاً اینجاست", style: "exciting" as const },
    { title: "مقایسه و نکته طلایی", hook: topicText ? `حقیقت پشت ${topicText}` : "این جزئیات رو نباید از دست داد", style: "twist" as const },
    { title: "لحظه خنده‌دار و میم", hook: "انتظار همچین اتفاقی رو نداشتم!", style: "funny" as const },
    { title: "دیالوگ طلایی کوتاه", hook: "یه جمله که همه‌چی رو عوض کرد", style: "dialogue" as const },
    { title: "جمع‌بندی وایرال", hook: "خلاصه کل ماجرا در چند ثانیه", style: "reaction" as const },
  ];

  const memePairs: Array<[ShortsCandidate["memes"][number]["memeId"], string, ShortsCandidate["sfx"][number]["sfxId"], string]> = [
    ["sh_fa_stop", "صبر کن رد نکن!", "record_scratch", "ترمز شروع"],
    ["sh_fa_plot_twist", "پیچش عجیب!", "dramatic_hit", "هیت پیچش"],
    ["sh_fa_secret", "راز اصلی اینجاست", "mp3_suspence", "تعلیق راز"],
    ["sh_en_wait_what", "WAIT WHAT?!", "mp3_wow", "واو شوک"],
    ["sh_en_boom_fact", "FACT DROP!", "bass_drop", "بیس فکت"],
    ["sh_fa_mistake", "اشتباه رایج!", "sad_fail_buzz", "بوق خطا"],
    ["sh_en_hold_up", "HOLD UP!", "voice_huh_question", "هان؟!"],
    ["sh_fa_legend", "سطح افسانه‌ای!", "victory_fanfare", "شیپور برد"],
    ["ir_tea_drama", "وسط چایی شوکه شدم!", "gasp_shock", "شوک"],
    ["en_gif_mindblown", "MIND BLOWN!", "cinematic_impact", "ضربه سینمایی"],
  ];

  const transitionPool: TransitionId[] = ["zoom_punch", "flash_cut", "neon_sweep", "bokeh_fade", "slash_reveal", "whip_left"];
  const captionPalette: Array<{ style: TextStyleId; color: string; font: string; scale: number; animIn: TextOverlay["animIn"]; y: number }> = [
    { style: "bold_pop", color: "#FBBF24", font: "Lalezar", scale: 1.22, animIn: "elastic_pop", y: 0.2 },
    { style: "neon_glow", color: "#22D3EE", font: "Readex Pro", scale: 1.08, animIn: "glitch_flash", y: 0.74 },
    { style: "gradient_pop", color: "#FB7185", font: "Sahel", scale: 1.12, animIn: "whip_zoom", y: 0.78 },
    { style: "glass_card", color: "#F8FAFC", font: "Vazirmatn", scale: 1.0, animIn: "typewriter", y: 0.8 },
  ];

  return Array.from({ length: targetCount }).map((_, idx) => {
    const seg = pool[idx % Math.max(1, pool.length)];
    const start = seg
      ? round2(clamp(seg.start, 0, Math.max(0, safeDur - 4)))
      : round2(clamp((idx * safeDur) / targetCount, 0, Math.max(0, safeDur - 4)));
    const end = round2(clamp(start + clipLen, start + Math.min(4, safeDur), safeDur));
    const span = Math.max(3, end - start);
    const meta = labels[idx % labels.length];
    const mid = round2(start + span * 0.48);

    const pickA = memePairs[idx % memePairs.length];
    const pickB = memePairs[(idx + 3) % memePairs.length];
    const trA = transitionPool[idx % transitionPool.length];
    const trB = transitionPool[(idx + 2) % transitionPool.length];
    const capStyle1 = captionPalette[idx % captionPalette.length];
    const capStyle2 = captionPalette[(idx + 1) % captionPalette.length];
    const capStyle3 = captionPalette[(idx + 2) % captionPalette.length];

    return {
      id: uid("off-short", idx),
      title: topicText ? `${topicText.slice(0, 26)} — ${meta.title}` : seg?.label ? `${meta.title} — ${seg.label}` : meta.title,
      hookLine: meta.hook,
      style: meta.style,
      reason: params.description?.trim()
        ? `طراحی‌شده بر اساس توضیح شما با میم، صداگذاری و ترنزیشن هماهنگ`
        : "پیشنهاد هوشمند با میم‌های جدید، افکت صوتی، ترنزیشن و تیترهای رنگی متنوع",
      start,
      end,
      targetDuration: round2(span),
      cropFocusX: 0.5,
      cropFocusY: 0.45,
      musicMood: idx % 2 === 0 ? "پرانرژی و وایرال" : "دراماتیک و کنجکاوکننده",
      estimatedScore: clamp(86 - idx * 3, 70, 92),
      status: "pending" as const,
      cuts: [
        {
          start,
          end: mid,
          label: "قلاب شروع",
          speed: 1.06,
          effect: idx % 2 === 0 ? "punch_in" : "cinematic_zoom",
          transition: "cut",
          zoomLevel: 1.12,
          freezeFrame: false,
          cameraMode: "gameplay_full",
        },
        {
          start: mid,
          end,
          label: "بخش اوج و پایان",
          speed: 1.02,
          effect: "zoom_in",
          transition: trA,
          zoomLevel: 1.18,
          freezeFrame: false,
          cameraMode: idx % 2 === 0 ? "pip_zoom" : "gameplay_full",
        },
      ],
      captions: [
        {
          timeOffset: 0.15,
          duration: round2(Math.min(2.8, span * 0.35)),
          text: meta.hook.slice(0, 48),
          style: capStyle1.style,
          customColor: capStyle1.color,
          fontFamily: capStyle1.font,
          scale: capStyle1.scale,
          animIn: capStyle1.animIn,
          y: capStyle1.y,
        },
        {
          timeOffset: round2(span * 0.38),
          duration: round2(Math.min(2.8, span * 0.32)),
          text: params.description?.trim().slice(0, 42) || "نکته اصلی دقیقاً همینه!",
          style: capStyle2.style,
          customColor: capStyle2.color,
          fontFamily: capStyle2.font,
          scale: capStyle2.scale,
          animIn: capStyle2.animIn,
          y: capStyle2.y,
        },
        {
          timeOffset: round2(Math.max(0.5, span * 0.72)),
          duration: round2(Math.min(2.4, span * 0.28)),
          text: "اگه مفید بود سیو و ارسال کن!",
          style: capStyle3.style,
          customColor: capStyle3.color,
          fontFamily: capStyle3.font,
          scale: capStyle3.scale,
          animIn: capStyle3.animIn,
          y: capStyle3.y,
        },
      ],
      memes: [
        {
          timeOffset: round2(Math.min(span * 0.26, Math.max(0.8, span - 2.2))),
          duration: 1.9,
          memeId: pickA[0],
          caption: pickA[1],
        },
        ...(span >= 7
          ? [
              {
                timeOffset: round2(Math.min(span * 0.62, Math.max(1.5, span - 2))),
                duration: 1.8,
                memeId: pickB[0],
                caption: pickB[1],
              },
            ]
          : []),
      ],
      sfx: [
        { timeOffset: 0.08, sfxId: "whoosh", label: "ووش ورود", volume: 0.76 },
        { timeOffset: round2(span * 0.26), sfxId: pickA[2], label: pickA[3], volume: 0.72 },
        { timeOffset: round2(span * 0.5), sfxId: trB === "flash_cut" ? "camera_zoom" : "pop", label: "پاپ کات", volume: 0.68 },
        { timeOffset: round2(Math.max(0.4, span - 1.6)), sfxId: "levelup", label: "پایان جذاب", volume: 0.65 },
      ],
    };
  });
}

export function buildOfflineMotionGraphicsPlan(params: {
  duration: number;
  styleId: MotionGraphicsStyleId;
  intensity: number;
  includeAtmosphere: boolean;
  includeTransitions: boolean;
  includeSfx: boolean;
  segments: VideoSegment[];
  topic?: string;
  description?: string;
}): MotionGraphicsPlan {
  const safeDur = Math.max(3, params.duration || 60);
  const segs = params.segments.filter((s) => s.keep);
  const active = segs.length > 0 ? segs : [{ start: 0, end: safeDur, label: "لحظه اصلی" }];
  const intensity = clamp(params.intensity || 0.9, 0.3, 1.5);
  const styleKey = String(params.styleId);
  const topicText = params.topic?.trim();

  const isCalm = styleKey === "cinematic_minimal" || styleKey === "documentary_clean";
  const isNews = styleKey === "news_lower_third" || styleKey === "tutorial_callout";
  const isNeon = styleKey === "neon_pop" || styleKey === "gaming_pulse";
  const is3d = styleKey === "3d_pop";

  const textStyle: TextStyleId = isCalm
    ? "subtitle"
    : isNews
    ? "glass_card"
    : isNeon
    ? "neon_glow"
    : is3d
    ? "gradient_pop"
    : "bold_pop";

  const textOverlays: TextOverlay[] = active.slice(0, 4).map((seg, idx) => {
    const start = round2(clamp(seg.start + 0.3, 0, Math.max(0, safeDur - 1.5)));
    const end = round2(Math.min(safeDur, start + Math.min(3.2, Math.max(1.5, seg.end - seg.start - 0.2))));
    const baseLabel =
      idx === 0 && topicText
        ? topicText.slice(0, 32)
        : seg.label && seg.label.trim().length >= 2
        ? seg.label.trim().slice(0, 28)
        : idx === 0
        ? "شروع داستان"
        : "ادامه ماجرا";
    return {
      id: uid("off-mg-txt", idx),
      start,
      end,
      text:
        styleKey === "tutorial_callout"
          ? `نکته ${idx + 1}: ${baseLabel.slice(0, 22)}`
          : baseLabel,
      style: textStyle,
      x: 0.5,
      y: isCalm || isNews ? 0.8 : idx % 2 === 0 ? 0.22 : 0.76,
      scale: isCalm ? 0.96 : is3d ? 1.15 : 1.1,
      customColor: isNeon ? "#34D399" : isCalm ? "#FDE68A" : "#FBBF24",
      animIn: isCalm
        ? "fade"
        : styleKey === "tutorial_callout"
        ? "word_by_word"
        : isNews
        ? "typewriter"
        : is3d
        ? "flip_3d"
        : "elastic_pop",
      animOut: "fade",
      fontFamily: isCalm ? "Vazirmatn" : is3d ? "Sahel" : "Lalezar",
      aevfxStyle: is3d ? "text_extrusion_3d" : undefined,
      trackId: DEFAULT_TRACK_IDS.text,
    };
  });

  const fxClips: FxLayerClip[] = active.slice(0, 2).map((seg, idx) => ({
    id: uid("off-mg-fx", idx),
    trackId: DEFAULT_TRACK_IDS.fx,
    effect: isCalm ? "cinematic_zoom" : isNeon ? "rgb_split" : "punch_in",
    filter: isCalm ? "warm" : isNeon ? "vibrant" : "cinematic",
    label: isCalm ? "زوم سینمایی" : isNeon ? "درخشش مدرن" : "زوم ضربه‌ای",
    start: round2(clamp(seg.start, 0, Math.max(0, safeDur - 1.2))),
    end: round2(Math.min(safeDur, seg.start + Math.min(2.6, Math.max(1.2, seg.end - seg.start)))),
    intensity: round2(clamp(intensity * 0.85, 0.3, 1.3)),
  }));

  const transitionClips: TransitionClip[] = params.includeTransitions
    ? active.slice(1, 4).map((seg, idx) => ({
        id: uid("off-mg-tr", idx),
        trackId: DEFAULT_TRACK_IDS.transition,
        transition: isCalm ? "bokeh_fade" : isNeon ? "neon_sweep" : "zoom_punch",
        label: isCalm ? "محو بوکه" : isNeon ? "نئون" : "زوم پانچ",
        start: round2(clamp(seg.start - 0.3, 0, Math.max(0, safeDur - 0.7))),
        end: round2(Math.min(safeDur, seg.start + 0.35)),
      }))
    : [];

  const animatedOverlays: AnimatedOverlayClip[] = params.includeAtmosphere
    ? [
        {
          id: uid("off-mg-ov", 0),
          trackId: DEFAULT_TRACK_IDS.overlay,
          kind: isCalm ? "light_leak" : isNeon ? "fireworks_spark" : "speed_lines",
          label: isCalm ? "نور گرم نرم" : isNeon ? "درخشش جوی" : "خطوط حرکت",
          start: 0,
          end: round2(Math.min(safeDur, 4)),
          opacity: isCalm ? 0.42 : 0.58,
          intensity: round2(intensity * 0.8),
          speed: 1,
        },
      ]
    : [];

  const sfxEvents: SfxEvent[] = params.includeSfx
    ? active.slice(0, 3).map((seg, idx) => ({
        id: uid("off-mg-sfx", idx),
        time: round2(clamp(seg.start + 0.1, 0, Math.max(0, safeDur - 0.1))),
        sfxId: idx === 0 ? "whoosh" : "pop",
        volume: isCalm ? 0.4 : 0.65,
        label: idx === 0 ? "ووش ورود" : "پاپ",
        trackId: DEFAULT_TRACK_IDS.sfx,
      }))
    : [];

  return {
    summary:
      "موشن‌گرافیک آفلاین (رایگان و نامحدود) بر اساس پلان‌های تایم‌لاین ساخته شد؛ آماده پیش‌نمایش و اعمال روی پروژه.",
    styleUsed: params.styleId,
    textOverlays,
    fxClips,
    transitionClips,
    animatedOverlays,
    sfxEvents,
  };
}

export function buildOfflineSubtitles(params: {
  duration: number;
  style: TextStyleId;
  topicHint?: string;
  segments: VideoSegment[];
}): TextOverlay[] {
  const safeDur = Math.max(3, params.duration || 30);
  const kept = params.segments.filter((s) => s.keep);
  const source = kept.length > 0 ? kept : [{ start: 0, end: safeDur, label: params.topicHint || "زیرنویس اول" }];

  return source.slice(0, 10).map((seg, idx) => {
    const start = round2(clamp(seg.start + 0.2, 0, Math.max(0, safeDur - 1)));
    const end = round2(Math.min(safeDur, Math.max(start + 1.5, Math.min(seg.end - 0.1, start + 4))));
    const baseText =
      seg.label && seg.label.trim().length > 1
        ? seg.label.trim()
        : params.topicHint?.trim()
        ? `${params.topicHint.trim()} — بخش ${idx + 1}`
        : `متن زیرنویس ${idx + 1}`;
    return {
      id: uid("off-sub", idx),
      start,
      end,
      text: baseText,
      style: params.style,
      x: 0.5,
      y: 0.84,
      scale: 1,
      animIn: "fade",
      animOut: "fade",
      trackId: DEFAULT_TRACK_IDS.text,
    };
  });
}

export function buildOfflineCoachSuggestions(params: {
  aspectRatio: AspectRatio;
  segmentCount: number;
  textCount: number;
  sfxCount: number;
  fxCount: number;
}): { greeting: string; suggestions: OfflineCoachSuggestion[] } {
  const suggestions: OfflineCoachSuggestion[] = [];
  if (params.textCount === 0) {
    suggestions.push({
      id: "off-coach-txt",
      title: "افزودن تیتر شروع تمیز",
      reason: "ویدیو هنوز هیچ متن یا زیرنویسی روی ثانیه‌های اول ندارد.",
      prompt: "یک تیتر شروع کوتاه و خوانا به فارسی اضافه کن",
    });
  }
  if (params.fxCount === 0) {
    suggestions.push({
      id: "off-coach-color",
      title: "گرم و سینمایی کردن رنگ",
      reason: "یک فیلتر گرم ملایم تصویر ویدیو را یکدست و چشم‌نوازتر می‌کند.",
      prompt: "رنگ ویدیو را گرم و سینمایی کن و ترنزیشن محو نرم بگذار",
    });
  }
  if (params.sfxCount === 0) {
    suggestions.push({
      id: "off-coach-sfx",
      title: "صداگذاری نرم روی برش‌ها",
      reason: "اضافه‌کردن ووش و پاپ ملایم بین پلان‌ها حس حرفه‌ای‌تری می‌دهد.",
      prompt: "روی تغییر پلان‌ها افکت صوتی نرم اضافه کن",
    });
  }
  if (params.segmentCount <= 1 || suggestions.length < 3) {
    suggestions.push({
      id: "off-coach-pace",
      title:
        params.aspectRatio === "9:16"
          ? "ریتم سریع مخصوص عمودی ۹:۱۶"
          : "خلاصه‌سازی و ریتم بهتر",
      reason: "تقسیم ویدیو به چند بخش کوتاه باعث جذب بیشتر مخاطب می‌شود.",
      prompt: "ویدیو را کوتاه و ریتم‌دار کن با زوم نرم روی بخش اصلی",
    });
  }
  return {
    greeting: "پیشنهادهای هوشمند محلی (آفلاین · رایگان و نامحدود) بر اساس پروژه فعلی:",
    suggestions: suggestions.slice(0, 3),
  };
}
