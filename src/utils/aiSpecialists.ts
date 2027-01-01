// Specialized multi-agent AI utilities for Tadvin-gar Studio.
// Provides 4 dedicated AI assistants beyond the main editor & director:
// 1) Title & Thumbnail Lab
// 2) Script & Caption Writer
// 3) SEO & Chapters Optimizer
// 4) Sound, Music & Pacing Architect

export type SpecialistAgentId =
  | "title_thumbnail"
  | "script_caption"
  | "seo_chapters"
  | "sound_pacing";

export interface SpecialistAgentMeta {
  id: SpecialistAgentId;
  shortLabel: string;
  title: string;
  subtitle: string;
  placeholder: string;
  accentClass: string;
}

export interface SpecialistSoundCue {
  time: number;
  sfxId: string;
  label: string;
  reason: string;
}

export interface SpecialistResult {
  agent: SpecialistAgentId;
  title: string;
  summary: string;
  items: Array<{
    heading: string;
    body: string;
    tag?: string;
  }>;
  readyPrompt?: string;
  soundCues?: SpecialistSoundCue[];
  generatedOffline?: boolean;
  createdAt: number;
}

export const SPECIALIST_AGENTS: SpecialistAgentMeta[] = [
  {
    id: "title_thumbnail",
    shortLabel: "تامبنیل",
    title: "دستیار عنوان و تامبنیل وایرال",
    subtitle: "پیشنهاد تیترهای کلیک‌خور صادقانه، متن کوتاه روی کاور و ایده ترکیب‌بندی",
    placeholder: "مثلاً: موضوع چالش فوتبال یا ولاگ سفر شمال، حس هیجانی و بدون کلیک‌بیت دروغین...",
    accentClass: "text-amber-300 border-amber-400/35 bg-amber-500/12",
  },
  {
    id: "script_caption",
    shortLabel: "سناریو",
    title: "دستیار سناریو، نریشن و کپشن",
    subtitle: "بازنویسی دیالوگ‌های طبیعی فارسی، کپشن اینستاگرام/یوتیوب و قلاب گفتاری",
    placeholder: "مثلاً: یه متن کوتاه پرانرژی برای شروع ویدیو و کپشن ریلز با لحن خودمونی بنویس...",
    accentClass: "text-sky-300 border-sky-400/35 bg-sky-500/12",
  },
  {
    id: "seo_chapters",
    shortLabel: "سئو",
    title: "دستیار سئو، تگ و فصل‌بندی",
    subtitle: "تولید کلمات کلیدی، تگ‌های فارسی، فصل‌های تایم‌کددار و کامنت پین‌شده",
    placeholder: "مثلاً: تمرکز روی مخاطب ایرانی یوتیوب و جستجوی آموزش/سرگرمی...",
    accentClass: "text-emerald-300 border-emerald-400/35 bg-emerald-500/12",
  },
  {
    id: "sound_pacing",
    shortLabel: "صدا",
    title: "معمار صداگذاری، موزیک و ریتم",
    subtitle: "چیدمان افکت‌های صوتی زمان‌بندی‌شده، پیشنهاد موزیک و بالانس صدا با امکان اعمال روی تایم‌لاین",
    placeholder: "مثلاً: ریتم تند در شروع، تعلیق در میانه و افکت ضربه‌ای روی لحظات مهم...",
    accentClass: "text-fuchsia-300 border-fuchsia-400/35 bg-fuchsia-500/12",
  },
];

export function getSpecialistAgentMeta(id: SpecialistAgentId): SpecialistAgentMeta {
  return SPECIALIST_AGENTS.find((a) => a.id === id) ?? SPECIALIST_AGENTS[0];
}

export function sanitizeSpecialistResult(
  raw: unknown,
  agent: SpecialistAgentId,
  duration: number
): SpecialistResult {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const safeDur = Math.max(2, Number(duration) || 60);
  const meta = getSpecialistAgentMeta(agent);

  const items = (Array.isArray(obj.items) ? obj.items : [])
    .map((entry, idx) => {
      if (!entry || typeof entry !== "object") return null;
      const e = entry as Record<string, unknown>;
      const heading = typeof e.heading === "string" ? e.heading.trim().slice(0, 120) : `پیشنهاد ${idx + 1}`;
      const body = typeof e.body === "string" ? e.body.trim().slice(0, 900) : "";
      if (!body) return null;
      return {
        heading,
        body,
        tag: typeof e.tag === "string" && e.tag.trim() ? e.tag.trim().slice(0, 32) : undefined,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 10);

  const soundCues = (Array.isArray(obj.soundCues) ? obj.soundCues : [])
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const e = entry as Record<string, unknown>;
      const sfxId = typeof e.sfxId === "string" && e.sfxId.trim() ? e.sfxId.trim().slice(0, 48) : "whoosh";
      const timeNum = Number(e.time);
      const time = Number.isFinite(timeNum) ? Math.max(0, Math.min(safeDur - 0.1, Number(timeNum.toFixed(2)))) : 0;
      return {
        time,
        sfxId,
        label: typeof e.label === "string" && e.label.trim() ? e.label.trim().slice(0, 36) : sfxId,
        reason: typeof e.reason === "string" ? e.reason.trim().slice(0, 140) : "",
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, 16);

  return {
    agent,
    title: typeof obj.title === "string" && obj.title.trim() ? obj.title.trim().slice(0, 120) : meta.title,
    summary:
      typeof obj.summary === "string" && obj.summary.trim()
        ? obj.summary.trim().slice(0, 500)
        : "پیشنهادهای تخصصی آماده بررسی و استفاده هستند.",
    items,
    readyPrompt:
      typeof obj.readyPrompt === "string" && obj.readyPrompt.trim()
        ? obj.readyPrompt.trim().slice(0, 1800)
        : undefined,
    soundCues: soundCues.length > 0 ? soundCues : undefined,
    createdAt: Date.now(),
  };
}

export function buildOfflineSpecialistResult(params: {
  agent: SpecialistAgentId;
  projectName: string;
  duration: number;
  userPrompt?: string;
  hasCastContext?: boolean;
}): SpecialistResult {
  const { agent, projectName, duration, userPrompt, hasCastContext } = params;
  const safeDur = Math.max(5, Number(duration) || 60);
  const titleBase = projectName?.trim() || "این ویدیو";
  const note = hasCastContext ? " (هماهنگ با پروفایل افراد فعال)" : "";

  if (agent === "title_thumbnail") {
    return {
      agent,
      title: `پیشنهاد عنوان و تامبنیل${note}`,
      summary: `پیشنهادهای محلی برای «${titleBase}» آماده شد؛ می‌توانید روی کاور از متن درشت ۲ تا ۳ کلمه‌ای استفاده کنید.`,
      items: [
        { heading: "عنوان هیجانی و مستقیم", tag: "CTR بالا", body: `${titleBase} — لحظه‌ای که همه چی عوض شد!` },
        { heading: "عنوان کنجکاوکننده", tag: "سوالی", body: `واقعاً آخر «${titleBase}» این اتفاق افتاد؟` },
        { heading: "طرح تامبنیل", tag: "کاور", body: "چهره با واکنش واضح در یک سمت + کنتراست گرم/سرد + متن حداکثر ۳ کلمه‌ای خوانا: «باورت میشه؟»" },
      ],
      readyPrompt: `یک تیتر درشت ۳ کلمه‌ای با کنتراست بالا در ۳ ثانیه اول بگذار و روی لحظه اوج «${titleBase}» زوم نرم بزن.`,
      generatedOffline: true,
      createdAt: Date.now(),
    };
  }

  if (agent === "script_caption") {
    return {
      agent,
      title: `سناریو و کپشن فارسی${note}`,
      summary: `پیش‌نویس محلی برای شروع پرانرژی و کپشن انتشار «${titleBase}»${userPrompt ? ` با محوریت «${userPrompt.slice(0, 40)}»` : ""}.`,
      items: [
        { heading: "قلاب ۳ ثانیه اول", tag: "شروع", body: "بدون سلام طولانی مستقیم برو سر ماجرا: «اگه فکر می‌کنی این بخش ساده‌ست، فقط تا ثانیه آخر صبر کن!»" },
        { heading: "کپشن آماده انتشار", tag: "کپشن", body: `این قسمت از «${titleBase}» پر از لحظه‌های غیرمنتظره بود! به نظرت بهترین صحنه دقیقاً کدوم ثانیه بود؟ تو کامنت بگو.` },
        { heading: "هشتگ‌های پیشنهادی", tag: "تگ", body: "#تدوین_ویدیو #یوتیوب_فارسی #تولید_محتوا #ریلز #چالش" },
      ],
      readyPrompt: "زیرنویس‌های کوتاه، درشت و خوانای فارسی برای جملات کلیدی بساز و قلاب شروع را در ۲ ثانیه اول نمایش بده.",
      generatedOffline: true,
      createdAt: Date.now(),
    };
  }

  if (agent === "seo_chapters") {
    const mid = Math.round(safeDur / 2);
    const endLead = Math.max(mid + 1, Math.round(safeDur * 0.8));
    const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    return {
      agent,
      title: `فصل‌بندی و سئو${note}`,
      summary: "چینش استاندارد فصل‌ها و کامنت پین‌شده برای بهبود جستجو و نگه‌داشت مخاطب.",
      items: [
        { heading: "فصل‌های پیشنهادی", tag: "Chapters", body: `00:00 شروع و قلاب\n${fmt(Math.min(5, safeDur - 1))} معرفی سریع\n${fmt(mid)} بخش اصلی و نقطه اوج\n${fmt(endLead)} جمع‌بندی و نظر شما` },
        { heading: "کامنت پین‌شده", tag: "تعامل", body: "«به نظرت کدوم لحظه بهتر بود؟ تایم‌کدش رو اینجا بنویس تا تو ویدیوی بعدی بیشتر مثلش بسازیم!»" },
        { heading: "کلمات کلیدی", tag: "SEO", body: `${titleBase}، ویدیو فارسی، تدوین حرفه‌ای، نکات جذاب، لحظات برتر` },
      ],
      generatedOffline: true,
      createdAt: Date.now(),
    };
  }

  const cues: SpecialistSoundCue[] = [
    { time: 0.2, sfxId: "whoosh", label: "ورود قلاب", reason: "شروع سریع و جلب توجه در لحظه اول" },
    { time: Number((safeDur * 0.28).toFixed(1)), sfxId: "pop", label: "تأکید متن", reason: "همراهی با نمایش تیتر یا نکته مهم" },
    { time: Number((safeDur * 0.55).toFixed(1)), sfxId: "riser", label: "ساخت تعلیق", reason: "بالا بردن هیجان قبل از نقطه اوج" },
    { time: Number((safeDur * 0.65).toFixed(1)), sfxId: "cinematic_impact", label: "ضربه اوج", reason: "برجسته‌کردن مهم‌ترین لحظه ویدیو" },
  ];

  return {
    agent,
    title: `نقشه صدا و ریتم${note}`,
    summary: "چینش پیشنهادی افکت‌های صوتی و بالانس استاندارد: صدای گوینده -6dB، موزیک پس‌زمینه -22dB، افکت‌ها -12dB.",
    items: [
      { heading: "بالانس میکس صدا", tag: "Mix", body: "صدای اصلی واضح در مرکز، موزیک هنگام صحبت پایین‌تر (Ducking) و افکت‌های صوتی کوتاه روی تغییر صحنه." },
      { heading: "ریتم کات‌ها", tag: "Pacing", body: "در ۱۵ ثانیه اول کات‌ها هر ۲ تا ۳ ثانیه یک بار تغییر زاویه یا زوم ملایم داشته باشند." },
    ],
    soundCues: cues,
    readyPrompt: "روی تغییر صحنه‌ها whoosh ملایم، قبل از اوج riser و در لحظه اوج cinematic_impact اضافه کن و سکوت‌های اضافه را ببر.",
    generatedOffline: true,
    createdAt: Date.now(),
  };
}
