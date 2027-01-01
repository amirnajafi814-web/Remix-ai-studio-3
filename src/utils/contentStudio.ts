import type { MotionScene, ViralScenarioTechniqueId } from "../data/motionStudioData.ts";

export type ContentStudioCategoryId =
  | "all"
  | "favorites"
  | "reels"
  | "campaign"
  | "story"
  | "youtube"
  | "highlight"
  | "instagram_plus";

export interface ContentStudioCategory {
  id: ContentStudioCategoryId;
  label: string;
}

export const CONTENT_STUDIO_CATEGORIES: ContentStudioCategory[] = [
  { id: "all", label: "همه" },
  { id: "favorites", label: "مورد علاقه" },
  { id: "reels", label: "تکنیک محتوایی ریلز" },
  { id: "campaign", label: "کمپین فروش اصولی" },
  { id: "story", label: "استوری" },
  { id: "youtube", label: "یوتیوب" },
  { id: "highlight", label: "هایلایت پیج" },
  { id: "instagram_plus", label: "مکمل اینستاگرام" },
];

export interface ContentStudioTechnique {
  id: string;
  shortCode: string;
  title: string;
  category: Exclude<ContentStudioCategoryId, "all" | "favorites">;
  desc: string;
  accentHex: string;
  defaultKicker: string;
  defaultHeadline: string;
  promptHint: string;
  linkedMotionTechnique: ViralScenarioTechniqueId;
}

export const CONTENT_STUDIO_TECHNIQUES: ContentStudioTechnique[] = [
  // Reels Techniques (from Leo screenshots)
  {
    id: "reels_sc",
    shortCode: "S-C",
    title: "تولید سناریو ریلز با تکنیک S-C",
    category: "reels",
    desc: "شروع کنجکاوکننده با دیالوگ جذاب فروشنده و خریدار و پایان غافلگیرکننده.",
    accentHex: "#38BDF8",
    defaultKicker: "مشتری پرسید...",
    defaultHeadline: "ولی جوابش همه رو شوکه کرد!",
    promptHint: "مکالمه طبیعی دو نفره (فروشنده/خریدار یا منتقد/متخصص) با چرخش غیرمنتظره بنویس.",
    linkedMotionTechnique: "sc_dialogue",
  },
  {
    id: "reels_top5",
    shortCode: "TOP5",
    title: "تولید سناریو ریلز با تکنیک TOP5",
    category: "reels",
    desc: "۵ نکته رتبه‌بندی‌شده و جذاب که مخاطب را تا شماره ۱ پای ویدیو نگه می‌دارد.",
    accentHex: "#10B981",
    defaultKicker: "۵ نکته طلایی درباره...",
    defaultHeadline: "شماره ۱ از همه مهم‌تره!",
    promptHint: "لیست شماره‌دار معکوس از ۵ تا ۱ با ریتم تند و نکته طلایی در شماره ۱ بساز.",
    linkedMotionTechnique: "top5",
  },
  {
    id: "reels_ex",
    shortCode: "EX",
    title: "تولید سناریو ریلز با تکنیک EX",
    category: "reels",
    desc: "مقایسه جذاب از گران‌ترین تا ارزان‌ترین گزینه برای واچ‌تایم و کامنت بالا.",
    accentHex: "#A78BFA",
    defaultKicker: "از گران‌ترین تا ارزان‌ترین...",
    defaultHeadline: "کدومش واقعاً می‌ارزه؟",
    promptHint: "مقایسه ۳ تا ۵ سطح قیمتی/کیفی از گران‌ترین تا اقتصادی‌ترین با جمع‌بندی شفاف.",
    linkedMotionTechnique: "ex_price",
  },
  {
    id: "reels_inco",
    shortCode: "INCO",
    title: "تولید سناریو ریلز با تکنیک INCO",
    category: "reels",
    desc: "کاهش حداکثری ریزش در ثانیه اول؛ ورود مستقیم به درد و نتیجه بدون سلام اضافی.",
    accentHex: "#FB923C",
    defaultKicker: "صبر کن، رد نکن!",
    defaultHeadline: "همین اشتباه کلی ضرر میزنه!",
    promptHint: "بدون هیچ مقدمه اضافی با شوک، تناقض و وعده مشخص در ثانیه اول شروع کن.",
    linkedMotionTechnique: "inco_retention",
  },
  {
    id: "reels_fear",
    shortCode: "ترس",
    title: "تولید سناریو با تکنیک ترس و عواقب",
    category: "reels",
    desc: "نشان دادن نتیجه یک اشتباه پرهزینه و ارائه راه‌حل ایمن و فوری.",
    accentHex: "#F43F5E",
    defaultKicker: "اگه هنوز این کارو می‌کنی...",
    defaultHeadline: "همین الان متوقفش کن!",
    promptHint: "عواقب واقعی نادیده‌گرفتن نکته کلیدی را ملموس و بدون بزرگ‌نمایی پوچ نمایش بده.",
    linkedMotionTechnique: "fear_consequence",
  },
  {
    id: "reels_suspense5",
    shortCode: "۵ معیار",
    title: "موضوع دلخواه با تکنیک تعلیق و ۵ معیار",
    category: "reels",
    desc: "تولید سناریو وایرال سفارشی بر پایه تعلیق، قلاب ۳ ثانیه و ۵ معیار نگهداشت.",
    accentHex: "#F59E0B",
    defaultKicker: "یه راز که دیر فهمیدم...",
    defaultHeadline: "نتیجه باورنکردنی شد!",
    promptHint: "قلاب، تعلیق میانی، ضربه بصری، ارزش کاربردی و دعوت به اقدام هوشمندانه بنویس.",
    linkedMotionTechnique: "custom_viral",
  },

  // 6-Day Indirect Warm-Up Campaign (from Leo screenshots)
  {
    id: "warmup_d1",
    shortCode: "روز ۱",
    title: "وارم آپ غیر مستقیم روز اول (همدردی)",
    category: "campaign",
    desc: "طرح یک دغدغه مشترک روزمره برای جلب توجه و حس همذات‌پنداری مخاطب.",
    accentHex: "#2DD4BF",
    defaultKicker: "روز ۱ · هممون داشتیم",
    defaultHeadline: "چرا همیشه اینجوری میشه؟",
    promptHint: "بدون هیچ نامی از فروش، روی دغدغه واقعی مخاطب دست بگذار و همدردی بساز.",
    linkedMotionTechnique: "warmup_6day",
  },
  {
    id: "warmup_d2",
    shortCode: "روز ۲",
    title: "وارم آپ غیر مستقیم روز دوم (شناخت مشکل)",
    category: "campaign",
    desc: "ریشه‌یابی دقیق اشتباه رایج تا مخاطب خودش به نیازش پی ببرد.",
    accentHex: "#14B8A6",
    defaultKicker: "روز ۲ · ریشه مشکل",
    defaultHeadline: "دلیل اصلی این اشتباه چیه؟",
    promptHint: "علت واقعی مشکل را ساده و تصویری توضیح بده و کنجکاوی بساز.",
    linkedMotionTechnique: "warmup_6day",
  },
  {
    id: "warmup_d3",
    shortCode: "روز ۳",
    title: "وارم آپ غیر مستقیم روز سوم (جستجو و مقایسه)",
    category: "campaign",
    desc: "بررسی راه‌های مختلف و نشان دادن چرا روش هوشمندانه نتیجه بهتری می‌دهد.",
    accentHex: "#0EA5E9",
    defaultKicker: "روز ۳ · راه بهتر",
    defaultHeadline: "این روش همه چی رو ساده‌تر کرد",
    promptHint: "مقایسه کوتاه روش قدیمی با روش جدید همراه با نشانه‌های قابل‌درک.",
    linkedMotionTechnique: "warmup_6day",
  },
  {
    id: "warmup_d4",
    shortCode: "روز ۴",
    title: "وارم آپ غیر مستقیم روز چهارم (معرفی راه‌حل)",
    category: "campaign",
    desc: "پرده برداشتن نرم از محصول یا راهکار اصلی بدون لحن تبلیغاتی آزاردهنده.",
    accentHex: "#38BDF8",
    defaultKicker: "روز ۴ · معرفی راهکار",
    defaultHeadline: "راه‌حلی که واقعاً جواب داد!",
    promptHint: "راه‌حل یا محصول را به‌صورت طبیعی وسط داستان معرفی کن و مزیت ملموسش را بگو.",
    linkedMotionTechnique: "warmup_6day",
  },
  {
    id: "warmup_d5",
    shortCode: "روز ۵",
    title: "وارم آپ غیر مستقیم روز پنجم (اثبات و اعتماد)",
    category: "campaign",
    desc: "ارائه تجربه واقعی، نتیجه قبل/بعد و پاسخ به تردیدهای ذهنی مخاطب.",
    accentHex: "#8B5CF6",
    defaultKicker: "روز ۵ · نتیجه واقعی",
    defaultHeadline: "تفاوت رو خودت ببین!",
    promptHint: "قبل و بعد، یک نتیجه واقعی یا جواب هوشمندانه به رایج‌ترین اعتراض مخاطب.",
    linkedMotionTechnique: "warmup_6day",
  },
  {
    id: "warmup_d6",
    shortCode: "روز ۶",
    title: "وارم آپ غیر مستقیم روز ششم (اقدام و فروش)",
    category: "campaign",
    desc: "دعوت به اقدام شفاف و محترمانه با ارزش پیشنهادی مشخص و محدود.",
    accentHex: "#EC4899",
    defaultKicker: "روز ۶ · قدم آخر",
    defaultHeadline: "الان بهترین زمان شروعه!",
    promptHint: "جمع‌بندی کمپین با یک CTA واضح (دایرکت، کامنت عدد، یا لینک).",
    linkedMotionTechnique: "warmup_6day",
  },

  // Story Generators (from Leo screenshots)
  {
    id: "story_interactive",
    shortCode: "تعاملی",
    title: "استوری تعاملی (افزایش ریپلای و دایرکت)",
    category: "story",
    desc: "طراحی سری استوری ۴ تا ۶ اسلایدی با نظرسنجی، سؤال و قلاب دایرکت.",
    accentHex: "#EC4899",
    defaultKicker: "بیا یه انتخاب سخت کنیم",
    defaultHeadline: "کدوم گزینه رو انتخاب می‌کنی؟",
    promptHint: "سناریوی ۴ تا ۶ استوری متوالی با استیکر نظرسنجی/سؤال و دعوت به ریپلای بساز.",
    linkedMotionTechnique: "story_interactive",
  },
  {
    id: "story_product",
    shortCode: "معرفی",
    title: "استوری معرفی محصول یا خدمات",
    category: "story",
    desc: "معرفی تمیز، سریع و بدون شعار از مزیت اصلی محصول با CTA خرید.",
    accentHex: "#F59E0B",
    defaultKicker: "بیشتر از همیشه پرسیدین...",
    defaultHeadline: "چرا این یکی فرق داره؟",
    promptHint: "سناریوی استوری معرفی محصول با نشان‌دادن کاربرد، مزیت، قیمت/ارزش و CTA دایرکت.",
    linkedMotionTechnique: "story_interactive",
  },
  {
    id: "story_blog",
    shortCode: "بلاگری",
    title: "استوری بلاگری و روزمرگی هدفمند",
    category: "story",
    desc: "روایت صمیمی روزمره که هم ارتباط انسانی می‌سازد هم مخاطب را درگیر می‌کند.",
    accentHex: "#34D399",
    defaultKicker: "یه اتفاق جالب امروز...",
    defaultHeadline: "حدس بزن بعدش چی شد!",
    promptHint: "لحن خودمونی و طبیعی بلاگری همراه با درس کوچک یا سؤال تعاملی در آخر.",
    linkedMotionTechnique: "story_interactive",
  },
  {
    id: "story_today_topic",
    shortCode: "امروز",
    title: "موضوع استوری امروزت با من",
    category: "story",
    desc: "تولید فوری ایده استوری امروز + متن اسلاید اول تا آخر بر اساس موضوع یا پیج.",
    accentHex: "#FB7185",
    defaultKicker: "برنامه استوری امروز",
    defaultHeadline: "از همین اسلاید شروع کن!",
    promptHint: "۳ تا ۵ ایده اسلاید پشت‌سرهم برای استوری امروز با حس تازه و اجراپذیر بده.",
    linkedMotionTechnique: "story_interactive",
  },

  // YouTube / Highlight / Instagram Plus
  {
    id: "yt_hook_outline",
    shortCode: "YT",
    title: "قلاب، تیتر و ساختار ویدیوی یوتیوب",
    category: "youtube",
    desc: "قلاب ۳۰ ثانیه اول، پیشنهاد تیتر کلیک‌خور و فصل‌بندی نگهداشت یوتیوب.",
    accentHex: "#EF4444",
    defaultKicker: "تو این ویدیو می‌بینی...",
    defaultHeadline: "نتیجه‌اش اصلاً عادی نیست!",
    promptHint: "قلاب ۳۰ ثانیه‌ای، ۳ پیشنهاد تیتر، کانسپت تامنیل و ۶ فصل کلیدی بنویس.",
    linkedMotionTechnique: "custom_viral",
  },
  {
    id: "highlight_plan",
    shortCode: "هایلایت",
    title: "سناریوی هایلایت اعتمادسازی پیج",
    category: "highlight",
    desc: "ساخت هایلایت‌های «درباره ما»، «رضایت مشتری» و «سوالات متداول».",
    accentHex: "#D97706",
    defaultKicker: "اگه تازه اومدی اینجا...",
    defaultHeadline: "کل داستان پیج تو ۶ اسلاید",
    promptHint: "ساختار یک هایلایت استاندارد با متن هر اسلاید و نام کوتاه روی کاور بساز.",
    linkedMotionTechnique: "story_interactive",
  },
  {
    id: "ig_caption_bio",
    shortCode: "کپشن",
    title: "کپشن سئو شده، هشتگ و CTA مکمل",
    category: "instagram_plus",
    desc: "خط اول توقف‌کننده، کپشن خوانا، دعوت به ذخیره و هشتگ‌های هدفمند.",
    accentHex: "#22D3EE",
    defaultKicker: "قبل از اسکرول بخون!",
    defaultHeadline: "ذخیره کن که گمش نکنی",
    promptHint: "خط اول جذاب، بدنه خلاصه خط‌به‌خط، CTA کامنت/ذخیره و ۵ هشتگ مرتبط بنویس.",
    linkedMotionTechnique: "custom_viral",
  },
];

export interface SavedBrandProfile {
  id: string;
  pageName: string;
  productName: string;
  audience: string;
  tone: string;
}

export interface SavedContentItem {
  id: string;
  techniqueId: string;
  techniqueTitle: string;
  topic: string;
  formattedScript: string;
  scenes: MotionScene[];
  language: "fa" | "en";
  createdAt: number;
}

export interface ContentStudioResultItem {
  title: string;
  body: string;
  cta: string;
}

export interface ContentStudioResponse {
  summary: string;
  formattedScript: string;
  items: ContentStudioResultItem[];
  scenes: MotionScene[];
  source: "cloud" | "local";
}

export interface ContentStudioRequest {
  techniqueId: string;
  topic: string;
  description?: string;
  productName?: string;
  brandName?: string;
  audience?: string;
  language?: "fa" | "en";
  creativity?: number; // 0.2 .. 1.0
  bulkCount?: number; // 1 .. 3
  durationSec?: number;
}

export function getTechniqueById(id: string): ContentStudioTechnique {
  return (
    CONTENT_STUDIO_TECHNIQUES.find((t) => t.id === id) ||
    CONTENT_STUDIO_TECHNIQUES[0]
  );
}

/**
 * Parses a plain editable Persian/English script back into 6 balanced MotionScenes
 * so any manual edits in the script editor flow straight into the live animation studio.
 */
export function parseScriptToMotionScenes(
  script: string,
  fallback?: {
    topic?: string;
    productName?: string;
    technique?: ContentStudioTechnique;
    durationSec?: number;
  }
): MotionScene[] {
  const cleanLines = script
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)\s:]+/, "").trim())
    .filter((l) => l.length >= 4 && !/^=+$/.test(l) && !/^-{3,}$/.test(l));

  const totalDur = Math.max(12, Math.min(120, Math.round(fallback?.durationSec || 30)));
  const count = 6;
  const perScene = Number((totalDur / count).toFixed(1));
  const topicLabel = (fallback?.productName || fallback?.topic || "محتوای وایرال")
    .trim()
    .slice(0, 30);

  if (cleanLines.length < 3) {
    return Array.from({ length: count }).map((_, idx) => ({
      id: `sc-${idx + 1}`,
      kicker:
        idx === 0
          ? fallback?.technique?.defaultKicker || "شروع جذاب"
          : `سکانس ${idx + 1}`,
      headline:
        idx === 0
          ? fallback?.technique?.defaultHeadline || topicLabel
          : idx === count - 1
          ? "سیو کن و بفرست برای رفیقت!"
          : `${topicLabel} · نکته ${idx}`,
      caption:
        cleanLines[idx] ||
        cleanLines[0] ||
        "متن کوتاه و کوبنده برای نگهداشت مخاطب در تصویر",
      durationSec: perScene,
      calloutNumber: idx === count - 1 ? "✓" : String(idx + 1),
      sfxId: idx === 0 ? "whoosh" : idx === count - 1 ? "levelup" : "pop",
      transition: idx === 0 ? "cut" : idx % 2 === 0 ? "zoom_punch" : "bokeh_fade",
    }));
  }

  // Group clean lines evenly across 6 scenes
  const chunkSize = Math.max(1, Math.ceil(cleanLines.length / count));
  return Array.from({ length: count }).map((_, idx) => {
    const startIdx = idx * chunkSize;
    const slice = cleanLines.slice(startIdx, startIdx + chunkSize);
    const primary = slice[0] || cleanLines[idx % cleanLines.length];
    const secondary = slice[1] || "";
    const parts = primary.split(/[—–|:،.?!]/).map((p) => p.trim()).filter(Boolean);
    const headlineRaw = parts[0] || primary;
    const captionRaw = secondary || parts.slice(1).join(" · ") || primary;

    return {
      id: `sc-${idx + 1}`,
      kicker:
        idx === 0
          ? fallback?.technique?.defaultKicker || "قلاب ۳ ثانیه"
          : idx === count - 1
          ? "دعوت به اقدام"
          : `بخش ${idx + 1}`,
      headline: headlineRaw.slice(0, 40),
      caption: captionRaw.slice(0, 82),
      durationSec: perScene,
      calloutNumber: idx === count - 1 ? "✓" : String(idx + 1),
      sfxId: idx === 0 ? "whoosh" : idx === 4 ? "cinematic_impact" : idx === 5 ? "levelup" : "pop",
      transition:
        idx === 0 ? "cut" : idx === 1 ? "wipe_left" : idx === 2 ? "neon_sweep" : idx === 3 ? "flash_cut" : "bokeh_fade",
    };
  });
}

/**
 * Deterministic, quota-free local generator matching every Leo & Viral Studio technique.
 * Runs instantly in `?mode=offline` or whenever cloud Gemini quota/network is unavailable.
 */
export function buildOfflineContentScenario(
  req: ContentStudioRequest
): ContentStudioResponse {
  const tech = getTechniqueById(req.techniqueId);
  const lang = req.language === "en" ? "en" : "fa";
  const count = Math.max(1, Math.min(3, Math.round(req.bulkCount || 1)));
  const subject = (req.topic || req.productName || (lang === "en" ? "your product" : "محصول / موضوع شما"))
    .trim()
    .slice(0, 60);
  const product = (req.productName || subject).trim().slice(0, 40);
  const brand = (req.brandName || (lang === "en" ? "Your Brand" : "تدوینگر")).trim().slice(0, 32);
  const detail = (req.description || "").trim().slice(0, 140);
  const totalDur = Math.max(12, Math.min(120, Math.round(req.durationSec || 30)));
  const perScene = Number((totalDur / 6).toFixed(1));

  const buildSingleFa = (variantIdx: number): { item: ContentStudioResultItem; scenes: MotionScene[] } => {
    const suffix = count > 1 ? ` (نسخه ${variantIdx + 1})` : "";
    let scenes: MotionScene[];

    if (tech.id === "reels_sc") {
      scenes = [
        { id: "sc-1", kicker: "خریدار پرسید:", headline: `واقعاً ${product} فرق داره؟`, caption: "شروع سریع بدون سلام اضافی با نگاه مستقیم به دوربین", durationSec: perScene, calloutNumber: "S", sfxId: "whoosh", transition: "zoom_punch" },
        { id: "sc-2", kicker: "فروشنده لبخند زد:", headline: "یه سؤال ساده‌تر بپرسم!", caption: "وقتی از نتیجه خسته میشی، مشکل از کجاست؟", durationSec: perScene, calloutNumber: "C", sfxId: "pop", transition: "wipe_left" },
        { id: "sc-3", kicker: "نقطه چرخش", headline: "همه دنبال ظاهر هستن", caption: detail || "ولی کیفیت واقعی توی جزئیات پنهانه", durationSec: perScene, calloutNumber: "3", sfxId: "camera_zoom", transition: "flash_cut" },
        { id: "sc-4", kicker: "تست زنده", headline: "تفاوت در ۳ ثانیه!", caption: "اینجا روی تصویر دقیقاً همون بخش کلیدی رو نشون بده", durationSec: perScene, calloutNumber: "4", sfxId: "boom", transition: "neon_sweep" },
        { id: "sc-5", kicker: "واکنش خریدار", headline: "اِ! پس دلیلش همین بود!", caption: "ایجاد حس کشف و اعتماد واقعی بدون اغراق", durationSec: perScene, calloutNumber: "5", sfxId: "cinematic_impact", transition: "bokeh_fade" },
        { id: "sc-6", kicker: "جمع‌بندی", headline: "کلمه «شروع» رو کامنت کن!", caption: `برای راهنمای کامل ${product} از ${brand}`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
      ];
    } else if (tech.id === "reels_top5") {
      scenes = [
        { id: "sc-1", kicker: `۵ نکته طلایی درباره ${subject}`, headline: "شماره ۱ همه رو شگفت‌زده کرد!", caption: "قلاب معکوس تا مخاطب تا ثانیه آخر بماند", durationSec: perScene, calloutNumber: "5", sfxId: "whoosh", transition: "zoom_punch" },
        { id: "sc-2", kicker: "نکته شماره ۴", headline: "شروع بی‌حاشیه و تند", caption: "در ۲ ثانیه اول اصل موضوع را روی تصویر بیار", durationSec: perScene, calloutNumber: "4", sfxId: "pop", transition: "wipe_left" },
        { id: "sc-3", kicker: "نکته شماره ۳", headline: "تصویر متناسب با حرف", caption: detail || "هر ۴ ثانیه کادر، زوم یا گرافیک رو عوض کن", durationSec: perScene, calloutNumber: "3", sfxId: "camera_zoom", transition: "flash_cut" },
        { id: "sc-4", kicker: "نکته شماره ۲", headline: "صداگذاری هوشمند", caption: "پاپ و ووش ملایم ریتم رو زنده نگه می‌داره", durationSec: perScene, calloutNumber: "2", sfxId: "boom", transition: "neon_sweep" },
        { id: "sc-5", kicker: "مهم‌ترین نکته · شماره ۱", headline: `انتخاب درست ${product}`, caption: "همین فرق یک نتیجه معمولی و فوق‌العاده‌ست", durationSec: perScene, calloutNumber: "1", sfxId: "cinematic_impact", transition: "bokeh_fade" },
        { id: "sc-6", kicker: "اگه مفید بود", headline: "سیو کن و بفرست برای رفیقت!", caption: `عدد ۱ رو دایرکت کن تا نسخه کامل ${brand} بیاد`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
      ];
    } else if (tech.id === "reels_ex") {
      scenes = [
        { id: "sc-1", kicker: "تکنیک مقایسه EX", headline: "از گران‌ترین تا اقتصادی!", caption: `کدوم مدل ${product} واقعاً ارزش خرید داره؟`, durationSec: perScene, calloutNumber: "EX", sfxId: "whoosh", transition: "zoom_punch" },
        { id: "sc-2", kicker: "گزینه لوکس", headline: "امکانات حداکثری، قیمت بالا", caption: "مناسب کسایی که بودجه هیچ محدودیتی براشون نداره", durationSec: perScene, calloutNumber: "$$$", sfxId: "pop", transition: "wipe_left" },
        { id: "sc-3", kicker: "گزینه اقتصادی", headline: "ارزان، اما با یک ریسک بزرگ", caption: "ممکنه در استفاده طولانی خیلی زود دردسر بسازه", durationSec: perScene, calloutNumber: "$", sfxId: "suspense", transition: "flash_cut" },
        { id: "sc-4", kicker: "نقطه طلایی", headline: `پیشنهاد هوشمند: ${product}`, caption: detail || "تعادل عالی بین قیمت، دوام و کیفیت واقعی", durationSec: perScene, calloutNumber: "$$", sfxId: "cinematic_impact", transition: "neon_sweep" },
        { id: "sc-5", kicker: "مقایسه نهایی", headline: "کدومش برای تو بهتره؟", caption: "۱ = لوکس · ۲ = متعادل · ۳ = اقتصادی", durationSec: perScene, calloutNumber: "?", sfxId: "boom", transition: "bokeh_fade" },
        { id: "sc-6", kicker: "تو کامنت بنویس", headline: "انتخاب خودت کدوم عدده؟", caption: `اگه راهنمای دقیق‌تر می‌خوای، ${brand} همراهته`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
      ];
    } else if (tech.id === "reels_inco" || tech.id === "reels_fear") {
      scenes = [
        { id: "sc-1", kicker: tech.id === "reels_fear" ? "هشدار جدی!" : "صبر کن، رد نکن!", headline: `این اشتباه تو ${subject} گرونه!`, caption: "بدون سلام اضافی مستقیم روی درد اصلی قفل شو", durationSec: perScene, calloutNumber: "!", sfxId: "record_scratch", transition: "zoom_punch" },
        { id: "sc-2", kicker: "عواقب واقعی", headline: "زمان و هزینه‌ت هدر میره", caption: "اکثر افراد دقیقاً همین‌جا دچار افت کیفیت میشن", durationSec: perScene, calloutNumber: "2", sfxId: "boom", transition: "flash_cut" },
        { id: "sc-3", kicker: "علامت هشدار", headline: "از کجا بفهمیم اشتباه رفتیم؟", caption: detail || "اگه خروجی‌ت بعد ۲ ثانیه جذاب نیست، زمان تغییرشه", durationSec: perScene, calloutNumber: "3", sfxId: "suspense", transition: "wipe_left" },
        { id: "sc-4", kicker: "راه‌حل ساده", headline: `تغییر با ${product}`, caption: "فقط یک اصلاح کوچک نتیجه رو کاملاً برمی‌گردونه", durationSec: perScene, calloutNumber: "4", sfxId: "pop", transition: "neon_sweep" },
        { id: "sc-5", kicker: "نتیجه سریع", headline: "هم سریع‌تر، هم حرفه‌ای‌تر", caption: "تفاوت قبل و بعد رو روی تصویر واضح نشون بده", durationSec: perScene, calloutNumber: "5", sfxId: "cinematic_impact", transition: "bokeh_fade" },
        { id: "sc-6", kicker: "الان اصلاحش کن", headline: "سیو کن تا دوباره یادت نره!", caption: `پیام بده تا چک‌لیست کامل ${brand} رو بفرستم`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
      ];
    } else if (tech.category === "campaign") {
      scenes = [
        { id: "sc-1", kicker: `${tech.shortCode} · همدردی`, headline: `در مورد ${subject}...`, caption: "شروع با یک دغدغه واقعی که مخاطب با تمام وجود لمسش می‌کنه", durationSec: perScene, calloutNumber: "1", sfxId: "whoosh_deep", transition: "fade" },
        { id: "sc-2", kicker: "ریشه‌یابی", headline: "چرا همیشه وسط راه می‌مونیم؟", caption: "شناخت دقیق مشکل باعث میشه مخاطب خودش دنبال جواب بگرده", durationSec: perScene, calloutNumber: "2", sfxId: "suspense", transition: "bokeh_fade" },
        { id: "sc-3", kicker: "مسیر هوشمندانه", headline: "یک دیدگاه کاملاً جدید", caption: detail || "مقایسه کوتاه روش قدیمی با راه‌حل به‌روز", durationSec: perScene, calloutNumber: "3", sfxId: "pop", transition: "wipe_left" },
        { id: "sc-4", kicker: "معرفی نرم", headline: `${product} چطور کمک می‌کنه؟`, caption: "بدون لحن تبلیغاتی، فقط نتیجه واقعی رو نشان بده", durationSec: perScene, calloutNumber: "4", sfxId: "cinematic_impact", transition: "zoom_punch" },
        { id: "sc-5", kicker: "اعتمادسازی", headline: "تجربه واقعی و شفاف", caption: "پاسخ کوتاه به مهم‌ترین تردید مخاطب قبل از تصمیم", durationSec: perScene, calloutNumber: "5", sfxId: "victory_fanfare", transition: "neon_sweep" },
        { id: "sc-6", kicker: "گام بعدی کمپین", headline: tech.id === "warmup_d6" ? "همین حالا اقدام کن!" : "فردا ادامه ماجرا رو ببین!", caption: `همراه با ${brand} در کمپین ۶ روزه`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "flash_cut" },
      ];
    } else if (tech.category === "story") {
      scenes = [
        { id: "sc-1", kicker: "اسلاید ۱ · قلاب استوری", headline: `می‌دونستی درباره ${subject}؟`, caption: "یک جمله کوتاه + استیکر نظرسنجی دوگزینه‌ای", durationSec: perScene, calloutNumber: "1", sfxId: "pop", transition: "fade" },
        { id: "sc-2", kicker: "اسلاید ۲ · درگیری مخاطب", headline: "خیلیا دقیقاً همینو گفتن!", caption: detail || "اسکرین یا نمونه کوتاه از تجربه واقعی نشون بده", durationSec: perScene, calloutNumber: "2", sfxId: "whoosh", transition: "wipe_left" },
        { id: "sc-3", kicker: "اسلاید ۳ · نکته اصلی", headline: `راز واقعی ${product}`, caption: "با لحن خودمونی و متن خوانا در ۲ خط کوتاه", durationSec: perScene, calloutNumber: "3", sfxId: "camera_zoom", transition: "bokeh_fade" },
        { id: "sc-4", kicker: "اسلاید ۴ · مثال ملموس", headline: "قبل و بعد در عمل", caption: "عکس یا کلیپ کوتاه واقعی برای بالا بردن اعتماد", durationSec: perScene, calloutNumber: "4", sfxId: "pop", transition: "flash_cut" },
        { id: "sc-5", kicker: "اسلاید ۵ · دعوت تعاملی", headline: "تجربه تو چی بوده؟", caption: "باکس سؤال بگذار تا ریپلای و تعامل منفجر بشه", durationSec: perScene, calloutNumber: "5", sfxId: "coin_pickup", transition: "neon_sweep" },
        { id: "sc-6", kicker: "اسلاید ۶ · دایرکت/لینک", headline: "کلمه «جزئیات» رو ریپلای کن!", caption: `${brand} · پاسخ سریع در دایرکت`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
      ];
    } else {
      scenes = [
        { id: "sc-1", kicker: tech.defaultKicker, headline: subject, caption: detail || "شروع پرانرژی با قلاب ۳ ثانیه و پیام شفاف", durationSec: perScene, calloutNumber: "1", sfxId: "whoosh", transition: "zoom_punch" },
        { id: "sc-2", kicker: "ایجاد تعلیق", headline: "اکثر افراد اینو نمی‌دونن!", caption: "یک جمله کنجکاوکننده برای جلوگیری از اسکرول", durationSec: perScene, calloutNumber: "2", sfxId: "pop", transition: "wipe_left" },
        { id: "sc-3", kicker: "بخش آموزشی", headline: `مزیت کلیدی ${product}`, caption: "ساده، سریع، تصویری و قابل‌اجرا در لحظه", durationSec: perScene, calloutNumber: "3", sfxId: "camera_zoom", transition: "neon_sweep" },
        { id: "sc-4", kicker: "مثال واقعی", headline: "تفاوت دقیقاً اینجاست!", caption: "نمایش نتیجه عینی تا مخاطب قانع شود", durationSec: perScene, calloutNumber: "4", sfxId: "boom", transition: "flash_cut" },
        { id: "sc-5", kicker: "جمع‌بندی طلایی", headline: "یک تصمیم هوشمندانه", caption: "خلاصه کل پیام در یک جمله به‌یادماندنی", durationSec: perScene, calloutNumber: "5", sfxId: "cinematic_impact", transition: "bokeh_fade" },
        { id: "sc-6", kicker: "دعوت به اقدام", headline: "سیو کن و نظرتو بنویس!", caption: `تولید‌شده برای ${brand}`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
      ];
    }

    const bodyLines = scenes.map(
      (sc, idx) =>
        `${idx + 1}) [${sc.kicker}] ${sc.headline}\n   توضیح/دیالوگ: ${sc.caption}`
    );

    const item: ContentStudioResultItem = {
      title: `${tech.shortCode} — ${subject}${suffix}`,
      body: bodyLines.join("\n\n"),
      cta: `برای دریافت جزئیات «${product}»، همین الان ذخیره کن یا پیام بده! (${brand})`,
    };
    return { item, scenes };
  };

  const buildSingleEn = (variantIdx: number): { item: ContentStudioResultItem; scenes: MotionScene[] } => {
    const suffix = count > 1 ? ` (Option ${variantIdx + 1})` : "";
    const scenes: MotionScene[] = [
      { id: "sc-1", kicker: "Stop scrolling!", headline: `The truth about ${subject}`, caption: detail || "Open strong with zero fluff in the first 3 seconds", durationSec: perScene, calloutNumber: "1", sfxId: "whoosh", transition: "zoom_punch" },
      { id: "sc-2", kicker: "The problem", headline: "Why most people miss this", caption: "Point out the common mistake clearly on screen", durationSec: perScene, calloutNumber: "2", sfxId: "pop", transition: "wipe_left" },
      { id: "sc-3", kicker: "Turning point", headline: "Here is what actually works", caption: `Highlight the signature edge of ${product}`, durationSec: perScene, calloutNumber: "3", sfxId: "camera_zoom", transition: "neon_sweep" },
      { id: "sc-4", kicker: "Proof in action", headline: "See the difference fast", caption: "Show a quick visual comparison or real result", durationSec: perScene, calloutNumber: "4", sfxId: "boom", transition: "flash_cut" },
      { id: "sc-5", kicker: "Key takeaway", headline: "Simple, clean, repeatable", caption: "Wrap the core insight in one punchy line", durationSec: perScene, calloutNumber: "5", sfxId: "cinematic_impact", transition: "bokeh_fade" },
      { id: "sc-6", kicker: "Your turn", headline: "Save & comment for the guide!", caption: `Created for ${brand}`, durationSec: perScene, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
    ];
    const item: ContentStudioResultItem = {
      title: `${tech.shortCode} — ${subject}${suffix}`,
      body: scenes
        .map((sc, i) => `${i + 1}) [${sc.kicker}] ${sc.headline}\n   Script: ${sc.caption}`)
        .join("\n\n"),
      cta: `Save this reel and follow ${brand} for more!`,
    };
    return { item, scenes };
  };

  const built = Array.from({ length: count }).map((_, i) =>
    lang === "en" ? buildSingleEn(i) : buildSingleFa(i)
  );
  const items = built.map((b) => b.item);
  const formattedScript = items
    .map((it) => `=== ${it.title} ===\n\n${it.body}\n\nCTA: ${it.cta}`)
    .join("\n\n--------------------------------\n\n");

  return {
    summary:
      lang === "en"
        ? `${count} script(s) crafted locally with ${tech.shortCode} ready to edit or send to Motion Studio.`
        : `${count} سناریوی آماده با تکنیک «${tech.shortCode}» به‌صورت آفلاین ساخته شد — آماده ویرایش یا ارسال مستقیم به ۶ سکانس وایرال استودیو!`,
    formattedScript,
    items,
    scenes: built[0].scenes,
    source: "local",
  };
}
