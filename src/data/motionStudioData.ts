import type {
  AnimatedOverlayKind,
  EffectId,
  FilterId,
  OverlayAnimationId,
  SfxId,
  TextStyleId,
  TransitionId,
} from "../types/editor";
import { DEFAULT_TRACK_IDS } from "../utils/multitrackOps.ts";
import type { MotionGraphicsPlan } from "../utils/motionGraphicsPlanner.ts";

export type ViralAnimationStyleId =
  | "neon_lines"
  | "crayon_drawing"
  | "pixar_3d"
  | "sand_animation"
  | "needle_felt"
  | "tin_toy"
  | "fairytale_anime"
  | "cinematic_3d"
  | "rubber_hose"
  | "claymation";

export interface ViralAnimationStyle {
  id: ViralAnimationStyleId;
  number: string; // "01" .. "10"
  nameFa: string;
  nameEn: string;
  shortDesc: string;
  swatches: [string, string, string]; // [primary, accent, background]
  bgLight: string;
  bgDark: string;
  textColor: string;
  recommendedFont: PersianFontChoiceId;
  effect: EffectId;
  filter: FilterId;
  transition: TransitionId;
  overlayKind: AnimatedOverlayKind;
  defaultSfx: SfxId;
  textStyle: TextStyleId;
  animIn: OverlayAnimationId;
  canvasMode: "dark" | "light";
}

export const VIRAL_ANIMATION_STYLES: ViralAnimationStyle[] = [
  {
    id: "neon_lines",
    number: "01",
    nameFa: "خطوط نئونی",
    nameEn: "Neon Lines",
    shortDesc: "درخشش سایبری و خطوط نئونی تیز برای ویدیوهای پرانرژی",
    swatches: ["#EC4899", "#22D3EE", "#0F172A"],
    bgLight: "#1E1B4B",
    bgDark: "#070B14",
    textColor: "#F8FAFC",
    recommendedFont: "modern_clean",
    effect: "rgb_split",
    filter: "vibrant",
    transition: "neon_sweep",
    overlayKind: "lightning_bolt",
    defaultSfx: "glitch_sfx",
    textStyle: "neon_glow",
    animIn: "glitch_flash",
    canvasMode: "dark",
  },
  {
    id: "crayon_drawing",
    number: "02",
    nameFa: "نقاشی مداد شمعی",
    nameEn: "Crayon Drawing",
    shortDesc: "سبک گرم، کودکانه و خلاقانه با بافت دست‌کشیده",
    swatches: ["#2563EB", "#EF4444", "#FFFBEB"],
    bgLight: "#FFFBEB",
    bgDark: "#FEF3C7",
    textColor: "#1E293B",
    recommendedFont: "bold_punch",
    effect: "punch_in",
    filter: "warm",
    transition: "page_curl",
    overlayKind: "confetti",
    defaultSfx: "pop",
    textStyle: "comic_burst",
    animIn: "bounce",
    canvasMode: "light",
  },
  {
    id: "pixar_3d",
    number: "03",
    nameFa: "انیمیشن سه‌بعدی پیکسار",
    nameEn: "Pixar 3D",
    shortDesc: "نورپردازی نرم، رنگ‌های شاد و حس سینمایی سه‌بعدی",
    swatches: ["#38BDF8", "#FBBF24", "#1E293B"],
    bgLight: "#EFF6FF",
    bgDark: "#0F172A",
    textColor: "#FFFFFF",
    recommendedFont: "bold_punch",
    effect: "cinematic_zoom",
    filter: "vibrant",
    transition: "zoom_punch",
    overlayKind: "magic_particles",
    defaultSfx: "whoosh",
    textStyle: "text_3d",
    animIn: "elastic_pop",
    canvasMode: "dark",
  },
  {
    id: "sand_animation",
    number: "04",
    nameFa: "انیمیشن شن و نور",
    nameEn: "Sand Animation",
    shortDesc: "فضای شاعرانه و طلایی با بافت شن و پرتو نور گرم",
    swatches: ["#D97706", "#78350F", "#FEF3C7"],
    bgLight: "#FEF3C7",
    bgDark: "#451A03",
    textColor: "#FEF9C3",
    recommendedFont: "vazir_readable",
    effect: "light_leaks",
    filter: "vintage",
    transition: "bokeh_fade",
    overlayKind: "light_leak",
    defaultSfx: "whoosh_deep",
    textStyle: "cinematic_title",
    animIn: "vapor_fade",
    canvasMode: "dark",
  },
  {
    id: "needle_felt",
    number: "05",
    nameFa: "نمددوزی دست‌ساز",
    nameEn: "Needle Felt",
    shortDesc: "حس گرم، لطیف و دست‌ساز مناسب خانواده و محصول",
    swatches: ["#15803D", "#DC2626", "#FBF4ED"],
    bgLight: "#FDF2F0",
    bgDark: "#2D2422",
    textColor: "#1F2937",
    recommendedFont: "vazir_readable",
    effect: "zoom_in",
    filter: "warm",
    transition: "morph",
    overlayKind: "star_twinkle",
    defaultSfx: "page_flip",
    textStyle: "glass_card",
    animIn: "drop_bounce",
    canvasMode: "light",
  },
  {
    id: "tin_toy",
    number: "06",
    nameFa: "اسباب‌بازی فلزی",
    nameEn: "Tin Toy",
    shortDesc: "رترو صنعتی، رنگ‌های فانتزی و انرژی مکانیکی جذاب",
    swatches: ["#0D9488", "#DC2626", "#F1F5F9"],
    bgLight: "#ECFEFF",
    bgDark: "#134E4A",
    textColor: "#F8FAFC",
    recommendedFont: "modern_clean",
    effect: "shake",
    filter: "contrast",
    transition: "horizontal_open",
    overlayKind: "speed_lines",
    defaultSfx: "coin_pickup",
    textStyle: "metallic_chrome",
    animIn: "stamp_drop" as OverlayAnimationId,
    canvasMode: "dark",
  },
  {
    id: "fairytale_anime",
    number: "07",
    nameFa: "انیمه افسانه‌ای",
    nameEn: "Fairytale Anime",
    shortDesc: "آسمان رویایی، درخشش ستاره‌ای و خطوط سرعت انیمه‌ای",
    swatches: ["#F59E0B", "#16A34A", "#ECFDF5"],
    bgLight: "#ECFDF5",
    bgDark: "#064E3B",
    textColor: "#FFFFFF",
    recommendedFont: "modern_clean",
    effect: "particles",
    filter: "dreamy",
    transition: "dreamy_halo",
    overlayKind: "star_twinkle",
    defaultSfx: "levelup",
    textStyle: "gradient_pop",
    animIn: "whip_zoom",
    canvasMode: "dark",
  },
  {
    id: "cinematic_3d",
    number: "08",
    nameFa: "سه‌بعدی سینمایی",
    nameEn: "Cinematic 3D",
    shortDesc: "کیفیت استودیویی لوکس، کنتراست تمیز و نور حجمی",
    swatches: ["#0EA5E9", "#1D4ED8", "#F8FAFC"],
    bgLight: "#F1F5F9",
    bgDark: "#0C1222",
    textColor: "#F8FAFC",
    recommendedFont: "modern_clean",
    effect: "cinematic_zoom",
    filter: "cinematic",
    transition: "cinematic_dip",
    overlayKind: "light_leak",
    defaultSfx: "cinematic_impact",
    textStyle: "bold_pop",
    animIn: "cinematic_push",
    canvasMode: "dark",
  },
  {
    id: "rubber_hose",
    number: "09",
    nameFa: "کارتون کلاسیک ۱۹۳۰",
    nameEn: "Rubber Hose",
    shortDesc: "نوستالژی سیاه‌وسفید و کرم قدیمی مناسب طنز و میم",
    swatches: ["#52525B", "#27272A", "#F5F0E1"],
    bgLight: "#F5F0E1",
    bgDark: "#1C1917",
    textColor: "#18181B",
    recommendedFont: "bold_punch",
    effect: "cartoon_meme",
    filter: "vintage",
    transition: "vintage_film_tr",
    overlayKind: "comic_shock_lines",
    defaultSfx: "record_scratch",
    textStyle: "outlined_shadow",
    animIn: "spin",
    canvasMode: "light",
  },
  {
    id: "claymation",
    number: "10",
    nameFa: "خمیربازی استاپ‌موشن",
    nameEn: "Claymation",
    shortDesc: "بافت لمسی بامزه، رنگ‌های گرم کرم-مرجانی و حرکت جذاب",
    swatches: ["#34A88B", "#EA580C", "#FAF1E6"],
    bgLight: "#FAF1E6",
    bgDark: "#2A1F18",
    textColor: "#1F2937",
    recommendedFont: "vazir_readable",
    effect: "punch_in",
    filter: "warm",
    transition: "zoom_punch",
    overlayKind: "bubble_float",
    defaultSfx: "pop",
    textStyle: "bold_pop",
    animIn: "elastic_pop",
    canvasMode: "light",
  },
];

export type PersianFontChoiceId = "vazir_readable" | "modern_clean" | "bold_punch";

export interface PersianFontChoice {
  id: PersianFontChoiceId;
  label: string;
  sample: string;
  cssFamily: string;
  apiName: string;
}

export const PERSIAN_FONT_CHOICES: PersianFontChoice[] = [
  {
    id: "vazir_readable",
    label: "وزیرمتن خوانا",
    sample: "خوانا و حرفه‌ای",
    cssFamily: '"Vazirmatn", sans-serif',
    apiName: "Vazirmatn",
  },
  {
    id: "modern_clean",
    label: "مدرن تمیز",
    sample: "شیک و امروزی",
    cssFamily: '"Readex Pro", "Sahel", "Vazirmatn", sans-serif',
    apiName: "Readex Pro",
  },
  {
    id: "bold_punch",
    label: "درشت کوبنده",
    sample: "پانچ وایرال",
    cssFamily: '"Lalezar", "Vazirmatn", sans-serif',
    apiName: "Lalezar",
  },
];

export interface MotionBrandPalette {
  primary: string; // رنگ اصلی سوژه/کالا
  accent: string; // رنگ مکمل و تاکیدی
  detail: string; // رنگ جزئیات و عدد
  bgLight: string; // پس‌زمینه روشن
  bgDark: string; // پس‌زمینه تیره
  text: string; // رنگ نوشته‌ها
}

export interface MotionPalettePreset {
  id: string;
  name: string;
  desc: string;
  group: "family" | "viral";
  swatches: [string, string, string];
  colors: MotionBrandPalette;
}

export const MOTION_PALETTE_PRESETS: MotionPalettePreset[] = [
  // 4 signature palettes from user screenshots
  {
    id: "warm_parents_navy",
    name: "کرم آرامش و سرمه‌ای والدین",
    desc: "ترکیب لطیف و مطمئن برای روایت خانوادگی و حس امنیت",
    group: "family",
    swatches: ["#10B981", "#1D4ED8", "#F7EFE3"],
    colors: {
      primary: "#1D4ED8",
      accent: "#E11D48",
      detail: "#10B981",
      bgLight: "#F7EFE3",
      bgDark: "#172554",
      text: "#1E293B",
    },
  },
  {
    id: "olive_nature_travel",
    name: "زیتونی طبیعت و سفر",
    desc: "الهام‌گرفته از پارک، هوای آزاد و سفرهای خانوادگی سبک",
    group: "family",
    swatches: ["#22C55E", "#047857", "#F8FAFC"],
    colors: {
      primary: "#047857",
      accent: "#EA580C",
      detail: "#22C55E",
      bgLight: "#F4F7F2",
      bgDark: "#14532D",
      text: "#1F2937",
    },
  },
  {
    id: "sky_cloud_fresh",
    name: "آبی آسمانی و ابری",
    desc: "حس هوای تازه، سایه‌بان خنک و طراحی روشن و مدرن",
    group: "family",
    swatches: ["#14B8A6", "#0284C7", "#F8FAFC"],
    colors: {
      primary: "#0284C7",
      accent: "#F97316",
      detail: "#14B8A6",
      bgLight: "#F0F9FF",
      bgDark: "#0C4A6E",
      text: "#0F172A",
    },
  },
  {
    id: "caramel_vanilla",
    name: "کارامل گرم و وانیلی",
    desc: "حس گرمای صمیمی و طراحی کلاسیک باوقار",
    group: "family",
    swatches: ["#16A34A", "#C2410C", "#FAF3E8"],
    colors: {
      primary: "#C2410C",
      accent: "#D97706",
      detail: "#16A34A",
      bgLight: "#FAF3E8",
      bgDark: "#431407",
      text: "#292524",
    },
  },
  // 4 extra viral dark & creator palettes
  {
    id: "viral_coral_clay",
    name: "مرجانی وایرال (استاپ‌موشن)",
    desc: "کنتراست چشم‌نواز مخصوص ریلز، معرفی محصول و شورتز",
    group: "viral",
    swatches: ["#34A88B", "#EA580C", "#FAF1E6"],
    colors: {
      primary: "#EA580C",
      accent: "#F59E0B",
      detail: "#34A88B",
      bgLight: "#FAF1E6",
      bgDark: "#1F1713",
      text: "#FFFFFF",
    },
  },
  {
    id: "cyber_neon_night",
    name: "نئون سایبری وایرال",
    desc: "پرانرژی برای گیمینگ، تکنولوژی و ادیت‌های ریتم‌تند",
    group: "viral",
    swatches: ["#EC4899", "#06B6D4", "#090D16"],
    colors: {
      primary: "#06B6D4",
      accent: "#EC4899",
      detail: "#FACC15",
      bgLight: "#1E1B4B",
      bgDark: "#090D16",
      text: "#F8FAFC",
    },
  },
  {
    id: "gold_luxury_cinema",
    name: "طلایی سینمایی لوکس",
    desc: "مناسب برندینگ، آموزش تخصصی و ویدیوهای رسمی",
    group: "viral",
    swatches: ["#F59E0B", "#B45309", "#11100E"],
    colors: {
      primary: "#F59E0B",
      accent: "#FDE68A",
      detail: "#38BDF8",
      bgLight: "#FEFCE8",
      bgDark: "#11100E",
      text: "#FBF4ED",
    },
  },
  {
    id: "sunset_energy",
    name: "غروب پرهیجان و آتشین",
    desc: "برای قلاب‌های ضربه‌ای، چالش و محتوای پربازدید",
    group: "viral",
    swatches: ["#F43F5E", "#FB923C", "#1C1116"],
    colors: {
      primary: "#F43F5E",
      accent: "#FB923C",
      detail: "#FDE047",
      bgLight: "#FFF1F2",
      bgDark: "#1C1116",
      text: "#FFFFFF",
    },
  },
];

export type ViralScenarioTechniqueId =
  | "custom_viral"
  | "top5"
  | "sc_dialogue"
  | "ex_price"
  | "inco_retention"
  | "fear_consequence"
  | "warmup_6day"
  | "story_interactive";

export interface ViralScenarioTechnique {
  id: ViralScenarioTechniqueId;
  shortLabel: string;
  label: string;
  category: "ریلز" | "استوری" | "کمپین";
  desc: string;
  promptTemplate: string;
  defaultKicker: string;
  defaultHeadline: string;
  accentHex: string;
}

export const VIRAL_SCENARIO_TECHNIQUES: ViralScenarioTechnique[] = [
  {
    id: "custom_viral",
    shortLabel: "تعلیق ۵ معیاری",
    label: "سناریو وایرال با موضوع دلخواه",
    category: "ریلز",
    desc: "طراحی با تعلیق، قلاب ۳ ثانیه و ۵ معیار نگهداشت مخاطب",
    promptTemplate:
      "با تکنیک تعلیق و قلاب شوکه‌کننده در ۳ ثانیه اول، یک سناریوی وایرال با ۵ معیار جذب مخاطب بساز.",
    defaultKicker: "راز پربازدیدشدن...",
    defaultHeadline: "نتیجه باورنکردنی شد!",
    accentHex: "#F59E0B",
  },
  {
    id: "top5",
    shortLabel: "TOP5",
    label: "تکنیک TOP5 (لیست شماره‌دار)",
    category: "ریلز",
    desc: "۵ نکته یا مقایسه رتبه‌بندی‌شده که مخاطب تا مورد اول می‌ماند",
    promptTemplate:
      "با تکنیک TOP5 پنج نکته/گزینه جذاب و شماره‌دار بساز که مهم‌ترینش در پایان رو شود.",
    defaultKicker: "۵ راز مهم...",
    defaultHeadline: "شماره ۱ همه رو شگفت‌زده کرد!",
    accentHex: "#10B981",
  },
  {
    id: "sc_dialogue",
    shortLabel: "تکنیک S-C",
    label: "تکنیک S-C (مکالمه فروشنده و خریدار)",
    category: "ریلز",
    desc: "شروع کنجکاوکننده با دیالوگ طبیعی و یک چرخش غیرمنتظره",
    promptTemplate:
      "با تکنیک S-C یک سناریوی دیالوگ جذاب بین فروشنده و خریدار با پاسخ هوشمندانه و قانع‌کننده بساز.",
    defaultKicker: "مشتری پرسید...",
    defaultHeadline: "ولی جوابش این نبود!",
    accentHex: "#38BDF8",
  },
  {
    id: "ex_price",
    shortLabel: "تکنیک EX",
    label: "تکنیک EX (گران‌ترین تا ارزان‌ترین)",
    category: "ریلز",
    desc: "مقایسه از گران‌ترین تا اقتصادی‌ترین پیشنهاد برای واچ‌تایم بالا",
    promptTemplate:
      "با تکنیک EX مقایسه را از گران‌ترین تا ارزان‌ترین گزینه بچین تا مخاطب تا آخر کنجکاو بماند.",
    defaultKicker: "از گران‌ترین تا مفت...",
    defaultHeadline: "کدومش واقعاً می‌ارزه؟",
    accentHex: "#A78BFA",
  },
  {
    id: "inco_retention",
    shortLabel: "تکنیک INCO",
    label: "تکنیک INCO (کاهش ریزش ثانیه اول)",
    category: "ریلز",
    desc: "ورود بدون سلام اضافی و قفل‌کردن نگاه مخاطب در ثانیه اول",
    promptTemplate:
      "با تکنیک INCO هیچ مقدمه اضافی نگذار، مستقیماً روی درد و راه‌حل قفل شو و نرخ ریزش را به حداقل برسان.",
    defaultKicker: "صبر کن رد نکن!",
    defaultHeadline: "این نکته همه چی رو عوض می‌کنه!",
    accentHex: "#FB923C",
  },
  {
    id: "fear_consequence",
    shortLabel: "ترس و عواقب",
    label: "تکنیک ترس و عواقب اشتباه رایج",
    category: "ریلز",
    desc: "نشان دادن نتیجه یک اشتباه پرهزینه برای ماندگاری بالا",
    promptTemplate:
      "با تکنیک ترس و عواقب، اشتباه رایجی که باعث ضرر می‌شود را نشان بده و راه‌حل درست را معرفی کن.",
    defaultKicker: "اگه این کارو می‌کنی...",
    defaultHeadline: "همین الان متوقفش کن!",
    accentHex: "#F43F5E",
  },
  {
    id: "warmup_6day",
    shortLabel: "وارم‌آپ ۶ روزه",
    label: "وارم‌آپ غیرمستقیم ۶ سکانسی",
    category: "کمپین",
    desc: "همدردی ← شناخت مشکل ← جستجو ← معرفی راه‌حل ← اعتماد ← اقدام",
    promptTemplate:
      "سکانس‌ها را طبق قیف وارم‌آپ غیرمستقیم ۶ مرحله‌ای بچین (همدردی، شناخت درد، کنجکاوی، معرفی راه‌حل، اثبات، دعوت به اقدام).",
    defaultKicker: "هممون این حسو داشتیم...",
    defaultHeadline: "راه‌حل ساده‌تر از تصورته!",
    accentHex: "#2DD4BF",
  },
  {
    id: "story_interactive",
    shortLabel: "استوری تعاملی",
    label: "استوری آموزشی، بلاگری و تعاملی",
    category: "استوری",
    desc: "طرح سؤال کنجکاوکننده برای دایرکت، ریپلای و تعامل بالا",
    promptTemplate:
      "سناریویی تعاملی و خودمونی شبیه استوری آموزشی/بلاگری بساز که در پایان با یک سؤال یا عدد دایرکتی دعوت به تعامل کند.",
    defaultKicker: "می‌دونستی چرا...؟",
    defaultHeadline: "عدد ۱ رو بفرست تا بگم!",
    accentHex: "#EC4899",
  },
];

export interface MotionScene {
  id: string;
  kicker: string; // تیتر مقدماتی (بالای تصویر)
  headline: string; // تیتر اصلی و کلیدی
  caption: string; // متن توضیحی پایین کادر
  durationSec: number; // مدت سکانس (ثانیه)
  calloutNumber?: string; // عدد برجسته (اختیاری)
  sfxId?: SfxId;
  transition?: TransitionId;
  memeId?: string;
  textColor?: string;
  fontSizeScale?: number; // 0.8..1.4
}

export function createDefaultMotionScenes(params?: {
  topic?: string;
  description?: string;
  productName?: string;
  technique?: ViralScenarioTechniqueId;
}): MotionScene[] {
  const topicLabel = (params?.productName || params?.topic || "ویدیو وایرال").trim().slice(0, 32);
  if (params?.technique === "top5") {
    return [
      { id: "sc-1", kicker: "۵ نکته طلایی درباره", headline: topicLabel, caption: "شماره ۱ رو حتماً تا آخر ببین!", durationSec: 5, calloutNumber: "5", sfxId: "whoosh", transition: "zoom_punch" },
      { id: "sc-2", kicker: "نکته شماره چهارم", headline: "شروع تمیز و سریع", caption: "در ۲ ثانیه اول اصل ماجرا رو نشون بده", durationSec: 5, calloutNumber: "4", sfxId: "pop", transition: "wipe_left" },
      { id: "sc-3", kicker: "نکته شماره سوم", headline: "ریتم و تنوع تصویر", caption: "هر ۳ تا ۴ ثانیه زوم یا کادر رو عوض کن", durationSec: 5, calloutNumber: "3", sfxId: "camera_zoom", transition: "flash_cut" },
      { id: "sc-4", kicker: "نکته شماره دوم", headline: "صداگذاری هماهنگ", caption: "ووش و پاپ درست حس حرفه‌ای میده", durationSec: 5, calloutNumber: "2", sfxId: "boom", transition: "neon_sweep" },
      { id: "sc-5", kicker: "و اما مهم‌ترین نکته", headline: "کیفیت بدون حاشیه", caption: "همین فرق یک ویدیو معمولی و وایراله", durationSec: 5, calloutNumber: "1", sfxId: "cinematic_impact", transition: "bokeh_fade" },
      { id: "sc-6", kicker: "اگه مفید بود", headline: "ذخیره و ارسال کن!", caption: "عدد ۱ رو کامنت کن تا نسخه کامل رو بفرستم", durationSec: 5, calloutNumber: "✓", sfxId: "levelup", transition: "fade" },
    ];
  }
  if (params?.technique === "warmup_6day") {
    return [
      { id: "sc-1", kicker: "روز ۱ · همدردی", headline: "هوا و شرایط عوض میشه...", caption: "ولی آرامش و تمرکز تو نباید به‌هم بریزه", durationSec: 5, calloutNumber: "1", sfxId: "whoosh_deep", transition: "fade" },
      { id: "sc-2", kicker: "روز ۲ · شناخت درد", headline: "چرا همیشه وسط راه خسته میشی؟", caption: "بیشتر افراد همین اشتباه ساده رو تکرار می‌کنن", durationSec: 5, calloutNumber: "2", sfxId: "suspense", transition: "blur_cross" },
      { id: "sc-3", kicker: "روز ۳ · جست‌وجو", headline: "یه راه هوشمندانه‌تر وجود داره", caption: "بدون هزینه اضافی و بدون دردسر همیشگی", durationSec: 5, calloutNumber: "3", sfxId: "pop", transition: "slide_up" },
      { id: "sc-4", kicker: "روز ۴ · معرفی راه‌حل", headline: topicLabel, caption: params?.description?.trim().slice(0, 75) || "طراحی‌شده برای راحتی، سرعت و نتیجه واقعی", durationSec: 5, calloutNumber: "4", sfxId: "cinematic_impact", transition: "zoom_punch" },
      { id: "sc-5", kicker: "روز ۵ · اعتماد", headline: "رضایت واقعی مخاطبان", caption: "ساده، مطمئن و آماده برای استفاده روزمره", durationSec: 5, calloutNumber: "5", sfxId: "victory_fanfare", transition: "bokeh_fade" },
      { id: "sc-6", kicker: "روز ۶ · اقدام", headline: "الان وقت شروعه!", caption: "برای جزئیات بیشتر پیام بده یا سیو کن", durationSec: 5, calloutNumber: "6", sfxId: "levelup", transition: "flash_cut" },
    ];
  }
  return [
    {
      id: "sc-1",
      kicker: "همه شرایط عوض میشه...",
      headline: `ولی کیفیت ${topicLabel} نه!`,
      caption: params?.description?.trim().slice(0, 80) || "شروع قوی با پیام شفاف و ریتم جذاب در ۳ ثانیه اول",
      durationSec: 5,
      calloutNumber: "1",
      sfxId: "whoosh",
      transition: "zoom_punch",
    },
    {
      id: "sc-2",
      kicker: "چرا فرق داره؟",
      headline: "طراحی هوشمند و بی‌دردسر",
      caption: "جزئیاتی که در نگاه اول حس حرفه‌ای منتقل می‌کنن",
      durationSec: 5,
      calloutNumber: "2",
      sfxId: "pop",
      transition: "wipe_left",
    },
    {
      id: "sc-3",
      kicker: "نکته کلیدی",
      headline: "ساده، سریع و ماندگار",
      caption: "مخاطب دقیقاً همون چیزی رو می‌بینه که دنبالشه",
      durationSec: 5,
      calloutNumber: "3",
      sfxId: "camera_zoom",
      transition: "neon_sweep",
    },
    {
      id: "sc-4",
      kicker: "در لحظات حساس",
      headline: "بدون لگ و کاملاً روان",
      caption: "هماهنگی رنگ، متن و صدا برای بیشترین نرخ تماشا",
      durationSec: 5,
      calloutNumber: "4",
      sfxId: "boom",
      transition: "flash_cut",
    },
    {
      id: "sc-5",
      kicker: "مقایسه نهایی",
      headline: "نتیجه کاملاً متفاوت!",
      caption: "قبل و بعد رو خودت روی تصویر ببین",
      durationSec: 5,
      calloutNumber: "5",
      sfxId: "cinematic_impact",
      transition: "bokeh_fade",
    },
    {
      id: "sc-6",
      kicker: "دوست داشتی؟",
      headline: "سیو کن و بفرست برای رفیقت!",
      caption: "برای دیدن نسخه بعدی همین الان دنبال کن",
      durationSec: 5,
      calloutNumber: "✓",
      sfxId: "levelup",
      transition: "fade",
    },
  ];
}

/**
 * Scales scene durations proportionally so they sum cleanly to targetTotalSec (e.g. 30s).
 */
export function normalizeSceneDurations(scenes: MotionScene[], targetTotalSec = 30): MotionScene[] {
  if (scenes.length === 0) return [];
  const safeTarget = Math.max(scenes.length * 1, Number(targetTotalSec) || 30);
  const currentSum = scenes.reduce((acc, s) => acc + Math.max(0.5, Number(s.durationSec) || 5), 0);
  const scaled = scenes.map((s) =>
    Math.max(1, Number(((Math.max(0.5, Number(s.durationSec) || 5) / currentSum) * safeTarget).toFixed(1)))
  );
  // Adjust final scene so total matches target exactly
  const beforeLast = scaled.slice(0, -1).reduce((a, b) => a + b, 0);
  scaled[scaled.length - 1] = Math.max(1, Number((safeTarget - beforeLast).toFixed(1)));
  return scenes.map((s, idx) => ({ ...s, durationSec: scaled[idx] }));
}

export function getSceneRanges(scenes: MotionScene[]): Array<{ start: number; end: number }> {
  let cursor = 0;
  return scenes.map((s) => {
    const dur = Math.max(1, Number(s.durationSec) || 5);
    const range = { start: Number(cursor.toFixed(1)), end: Number((cursor + dur).toFixed(1)) };
    cursor += dur;
    return range;
  });
}

/**
 * Converts storyboard scenes + chosen viral animation style + brand palette + font
 * into a ready-to-apply MotionGraphicsPlan for the studio timeline.
 */
export function buildMotionPlanFromScenes(params: {
  scenes: MotionScene[];
  style: ViralAnimationStyle;
  palette: MotionBrandPalette;
  useCustomPalette: boolean;
  fontChoice: PersianFontChoice;
  brandName?: string;
  intensity?: number;
  includeTransitions?: boolean;
  includeAtmosphere?: boolean;
  includeSfx?: boolean;
}): MotionGraphicsPlan {
  const ranges = getSceneRanges(params.scenes);
  const totalDur = ranges.length > 0 ? ranges[ranges.length - 1].end : 30;
  const activePrimary = params.useCustomPalette ? params.palette.primary : params.style.swatches[0];
  const activeAccent = params.useCustomPalette ? params.palette.accent : params.style.swatches[1];
  const activeDetail = params.useCustomPalette ? params.palette.detail : params.style.swatches[0];
  const activeText = params.useCustomPalette ? params.palette.text : params.style.textColor;
  const intensity = Math.max(0.4, Math.min(1.4, params.intensity ?? 1));
  const prefix = `vmg-${Date.now()}`;

  const textOverlays: MotionGraphicsPlan["textOverlays"] = [];
  const fxClips: MotionGraphicsPlan["fxClips"] = [];
  const transitionClips: MotionGraphicsPlan["transitionClips"] = [];
  const animatedOverlays: MotionGraphicsPlan["animatedOverlays"] = [];
  const sfxEvents: MotionGraphicsPlan["sfxEvents"] = [];

  params.scenes.forEach((sc, idx) => {
    const { start, end } = ranges[idx];
    const span = Math.max(1, end - start);
    const fontCss = params.fontChoice.cssFamily;
    const scaleBoost = sc.fontSizeScale ?? 1;

    if (sc.kicker.trim()) {
      textOverlays.push({
        id: `${prefix}-kicker-${idx}`,
        trackId: DEFAULT_TRACK_IDS.text,
        start,
        end: Number((start + span * 0.92).toFixed(2)),
        text: sc.kicker.trim(),
        style: "handwritten_tag",
        x: 0.5,
        y: 0.16,
        scale: Number((0.92 * scaleBoost).toFixed(2)),
        customColor: activeText,
        fontFamily: fontCss,
        animIn: "slide_down",
        animOut: "fade",
      });
    }

    if (sc.headline.trim()) {
      textOverlays.push({
        id: `${prefix}-head-${idx}`,
        trackId: DEFAULT_TRACK_IDS.text,
        start: Number((start + 0.08).toFixed(2)),
        end: Number((end - 0.1).toFixed(2)),
        text: sc.headline.trim(),
        style: params.style.textStyle,
        x: 0.5,
        y: 0.34,
        scale: Number((1.16 * scaleBoost).toFixed(2)),
        customColor: sc.textColor || (params.style.canvasMode === "light" ? activePrimary : activeAccent),
        bgColor: activeAccent,
        fontFamily: fontCss,
        animIn: params.style.animIn,
        animOut: "fade",
        animIntensity: intensity,
      });
    }

    if (sc.caption.trim()) {
      textOverlays.push({
        id: `${prefix}-cap-${idx}`,
        trackId: DEFAULT_TRACK_IDS.text,
        start: Number((start + 0.25).toFixed(2)),
        end: Number((end - 0.08).toFixed(2)),
        text: sc.caption.trim(),
        style: "subtitle",
        x: 0.5,
        y: 0.82,
        scale: 0.95,
        customColor: activeText,
        fontFamily: fontCss,
        animIn: "slide_up",
        animOut: "fade",
      });
    }

    if (sc.calloutNumber?.trim()) {
      textOverlays.push({
        id: `${prefix}-num-${idx}`,
        trackId: DEFAULT_TRACK_IDS.text,
        start: Number((start + 0.12).toFixed(2)),
        end: Number(Math.min(end - 0.1, start + 2.2).toFixed(2)),
        text: sc.calloutNumber.trim(),
        style: "comic_burst",
        x: 0.82,
        y: 0.2,
        scale: 1.12,
        customColor: activeDetail,
        fontFamily: '"Lalezar", "Vazirmatn", sans-serif',
        animIn: "elastic_pop",
        animOut: "fade",
      });
    }

    // Alternating FX for energy without visual fatigue
    if (idx % 2 === 0 || idx === 0) {
      fxClips.push({
        id: `${prefix}-fx-${idx}`,
        trackId: DEFAULT_TRACK_IDS.fx,
        effect: params.style.effect,
        filter: params.style.filter,
        label: params.style.nameFa,
        start,
        end: Number(Math.min(end, start + Math.min(2.6, span)).toFixed(2)),
        intensity: Number((0.78 * intensity).toFixed(2)),
      });
    }

    if (params.includeTransitions !== false && idx > 0) {
      transitionClips.push({
        id: `${prefix}-tr-${idx}`,
        trackId: DEFAULT_TRACK_IDS.transition,
        transition: sc.transition || params.style.transition,
        label: `انتقال ${idx + 1}`,
        start: Number(Math.max(0, start - 0.25).toFixed(2)),
        end: Number(Math.min(totalDur, start + 0.35).toFixed(2)),
      });
    }

    if (params.includeSfx !== false) {
      sfxEvents.push({
        id: `${prefix}-sfx-${idx}`,
        trackId: DEFAULT_TRACK_IDS.sfx,
        time: Number((start + 0.08).toFixed(2)),
        sfxId: sc.sfxId || params.style.defaultSfx,
        volume: idx === 0 ? 0.8 : 0.65,
        label: `صدای سکانس ${idx + 1}`,
        durationScale: 1,
      });
    }
  });

  if (params.brandName?.trim()) {
    textOverlays.push({
      id: `${prefix}-brand`,
      trackId: DEFAULT_TRACK_IDS.text,
      start: 0,
      end: totalDur,
      text: params.brandName.trim().slice(0, 40),
      style: "glass_card",
      x: 0.18,
      y: 0.08,
      scale: 0.72,
      customColor: activeText,
      fontFamily: params.fontChoice.cssFamily,
      animIn: "fade",
      animOut: "fade",
    });
  }

  if (params.includeAtmosphere !== false) {
    animatedOverlays.push({
      id: `${prefix}-atm-0`,
      trackId: DEFAULT_TRACK_IDS.overlay,
      kind: params.style.overlayKind,
      label: params.style.nameFa,
      start: 0,
      end: Number(Math.min(totalDur, Math.max(4, totalDur * 0.45)).toFixed(2)),
      opacity: 0.55,
      intensity: Number((0.8 * intensity).toFixed(2)),
      speed: 1,
      color: activeDetail,
    });
  }

  return {
    summary: `موشن‌گرافیک «${params.style.nameFa}» با ${params.scenes.length} سکانس (${totalDur.toFixed(0)} ثانیه)، قلم ${params.fontChoice.label} و صداگذاری هماهنگ روی تایم‌لاین آماده شد.`,
    styleUsed: "viral_kinetic",
    textOverlays,
    fxClips,
    transitionClips,
    animatedOverlays,
    sfxEvents,
  };
}
