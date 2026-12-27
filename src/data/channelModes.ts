import type { ChannelModeId, SegmentCategory } from "../types/editor";

export interface ChannelPriorityOption {
  id: string;
  label: string;
}

export interface ChannelModeConfig {
  id: ChannelModeId;
  name: string;
  shortName: string;
  tagline: string;
  defaultProjectName: string;
  defaultSubTopic: string;
  defaultCustomText: string;
  aiPromptPlaceholder: string;
  accentHex: string;
  defaultCategories: SegmentCategory[];
  priorities: ChannelPriorityOption[];
  defaultSelectedPriorities: string[];
  quickCommands: Array<{ label: string; prompt: string }>;
  imageIdeaHint: string;
  aiPersonaHint: string;
}

export const CATEGORY_LABELS: Record<SegmentCategory, string> = {
  goal: "گل بازی",
  chance: "فرصت حساس / سیو",
  lineup: "ترکیب تیم",
  table: "جدول لیگ",
  reaction: "واکنش / طنز",
  intro: "مقدمه / پایان",
  rules: "قوانین و شروع",
  countdown: "شمارش معکوس",
  climax: "اوج چالش",
  fail: "سوتی و باخت",
  laugh: "انفجار خنده",
  buy: "خرید و قیمت",
  dialogue: "دیالوگ و دوبله",
  other: "بخش عمومی",
};

export const CHANNEL_MODES: ChannelModeConfig[] = [
  {
    id: "football",
    name: "فوتبال و PES",
    shortName: "فوتبال",
    tagline: "نجات منچستر، گل‌ها، ترکیب تیم، جدول لیگ و ری‌اکشن دونفره",
    defaultProjectName: "نجات منچستر — ویدیوی نمونه",
    defaultSubTopic: "چالش نجات منچستر یونایتد — گل‌ها و ترکیب تیم",
    defaultCustomText: "گل تاریخی شیاطین سرخ!",
    aiPromptPlaceholder:
      "مثلاً: دقیقه 42 تا 45 گل دومه نگهش دار، روی گل آخر رمپ اسلوموشن بگذار...",
    accentHex: "#F59E0B",
    defaultCategories: ["goal", "chance", "lineup", "table", "reaction", "intro", "other"],
    priorities: [
      { id: "goals", label: "گل‌های بازی (بیشترین)" },
      { id: "chances", label: "فرصت‌های حساس و سیوها" },
      { id: "lineup", label: "ترکیب تیم (کوتاه)" },
      { id: "table", label: "جدول لیگ (کوتاه)" },
      { id: "reactions", label: "واکنش‌های خنده‌دار" },
    ],
    defaultSelectedPriorities: ["goals", "chances", "lineup", "table"],
    quickCommands: [
      {
        label: "اسلوموشن دراماتیک گل‌ها",
        prompt:
          "روی لحظه گل‌ها از رمپ سرعت (Speed Ramp) مدل hero_slow استفاده کن تا ورود سریع و لحظه ضربه اسلوموشن بشه، پانچ زوم و افکت بوم و تشویق حضار بگذار.",
      },
      {
        label: "چالش شیاطین سرخ (۱۵ دقیقه)",
        prompt:
          "ویدیو را مثل یک تدوینگر حرفه‌ای یوتیوب فوتبالی ادیت بزن: گل‌ها، موقعیت‌های حساس و ری‌اکشن‌های دونفره بمانند، ترکیب و جدول کوتاه شوند، منوهای اضافی حذف شوند تا قابل بازگردانی باشند و یک پیشنهاد عکس طنز هم برای اوج بازی بده.",
      },
    ],
    imageIdeaHint: "صحنه خنده‌دار فوتبالی، کاپیتان عصبانی، آمار مقایسه‌ای بامزه یا واکنش مربی",
    aiPersonaHint:
      "ویدیوهای چالش فوتبالی/PES مثل «نجات منچستر / شیاطین سرخ» با دو دوربین گیم‌پلی + فیس‌کم دونفره.",
  },
  {
    id: "boardgame",
    name: "بازی رومیزی",
    shortName: "بردگیم",
    tagline: "توضیح قوانین سریع، نوبت‌های حساس، بلوف، خیانت و کل‌کل",
    defaultProjectName: "شب بازی رومیزی — چالش دونفره",
    defaultSubTopic: "چالش بازی رومیزی و کل‌کل با رفیقم",
    defaultCustomText: "اینجا کاملاً بلوف زد!",
    aiPromptPlaceholder:
      "مثلاً: توضیح قوانین رو با سرعت ۲ برابر رد کن، روی لحظه خیانت اسلوموشن و زوم بزن...",
    accentHex: "#38BDF8",
    defaultCategories: ["rules", "climax", "fail", "laugh", "reaction", "intro", "other"],
    priorities: [
      { id: "rules", label: "قوانین بازی (خیلی کوتاه)" },
      { id: "bluff", label: "لحظات بلوف و کل‌کل" },
      { id: "climax", label: "نوبت سرنوشت‌ساز و برد" },
      { id: "laugh", label: "خنده‌ها و سوتی‌ها" },
    ],
    defaultSelectedPriorities: ["bluff", "climax", "laugh"],
    quickCommands: [
      {
        label: "ادیت ریتمیک بردگیم",
        prompt:
          "توضیح قوانین و فکر کردن‌های طولانی را تند یا حذف کن (با رمپ سرعت montage روی چیدن مهره‌ها)، لحظات بلوف و خیانت را با زوم روی فیس‌کم، افکت تنش و میم واکنشی نگه دار.",
      },
      {
        label: "هایلایت کل‌کل و خنده",
        prompt:
          "فقط کل‌کل‌ها، خیانت‌ها و لحظه برد و باخت آخر را نگه دار، افکت صوتی با دام تس و بوم اضافه کن و یک عکس طنز توضیحی هم برای لحظه خیانت پیشنهاد بده.",
      },
    ],
    imageIdeaHint: "کاریکاتور بلوف، استراتژی نابغه، ذهن درگیر یا تاج قهرمانی روی میز بازی",
    aiPersonaHint:
      "ویدیوهای چالش و طنز بازی رومیزی (Board Games) با تمرکز روی کل‌کل، بلوف، سوتی و ریتم سریع.",
  },
  {
    id: "eating",
    name: "چالش سریع خوردن",
    shortName: "چالش خوردن",
    tagline: "شمارش معکوس، رقابت پرسرعت، لحظات سوتی و اعلام برنده",
    defaultProjectName: "کی سریع‌تر می‌خوره؟ — چالش",
    defaultSubTopic: "مسابقه کی سریع‌تر تموم می‌کنه",
    defaultCustomText: "شروع مسابقه!",
    aiPromptPlaceholder:
      "مثلاً: ثانیه شروع رو با شمارش معکوس نگه دار، وسط غذا خوردن رمپ سریع بزن...",
    accentHex: "#FB7185",
    defaultCategories: ["countdown", "climax", "fail", "laugh", "reaction", "intro", "other"],
    priorities: [
      { id: "countdown", label: "مقدمه و شمارش معکوس" },
      { id: "speed", label: "رقابت سرعت و رمپ تایم‌لپس" },
      { id: "fails", label: "لحظه جا موندن و واکنش" },
      { id: "winner", label: "پایان مسابقه و اعلام برنده" },
    ],
    defaultSelectedPriorities: ["countdown", "speed", "fails", "winner"],
    quickCommands: [
      {
        label: "رمپ سرعت مسابقه خوردن",
        prompt:
          "بخش اصلی مسابقه را با رمپ سرعت montage و flash_in پرانرژی کن، لحظات خنده‌دار و گیر کردن را روی اسلوموشن و زوم بگذار و با افکت بوم و تشویق برنده را معرفی کن.",
      },
      {
        label: "کات سریع برای شورتز و یوتیوب",
        prompt:
          "مکث‌های وسط خوردن را حذف کن، تیترهای درشت فارسی و میم‌های شوکه‌شده اضافه کن و برای حس رقابت عکس خنده‌دار پیشنهاد بده.",
      },
    ],
    imageIdeaHint: "شمارنده تایمر خنده‌دار، مقایسه سرعت دو نفر، واکنش آتشین یا جام قهرمانی غذا",
    aiPersonaHint:
      "ویدیوهای چالش غذایی و مسابقه «کی سریع‌تر می‌خوره» با تایمر، سرعت‌دهی هوشمند، واکنش و طنز.",
  },
  {
    id: "jokes",
    name: "جوک‌های چرت و طنز",
    shortName: "جوک چرت",
    tagline: "مکث‌های معذب‌کننده، پانچ‌لاین، سیاه‌سفید اسلوموشن و خنده",
    defaultProjectName: "چالش نخندیدن — جوک‌های چرت",
    defaultSubTopic: "چالش جوک‌های چرت و نخندیدن دونفره",
    defaultCustomText: "اوه... نباید می‌خندیدی!",
    aiPromptPlaceholder:
      "مثلاً: بعد از هر جوک چرت تصویر سیاه‌سفید و اسلوموشن بشه، صدای با دام تس بخوره...",
    accentHex: "#A78BFA",
    defaultCategories: ["laugh", "fail", "reaction", "dialogue", "intro", "other"],
    priorities: [
      { id: "jokes", label: "اصل جوک و پانچ‌لاین" },
      { id: "awkward", label: "سکوت‌های خنده‌دار بعد جوک" },
      { id: "laughs", label: "ترکیدن از خنده و امتیازدهی" },
    ],
    defaultSelectedPriorities: ["jokes", "awkward", "laughs"],
    quickCommands: [
      {
        label: "پانچ‌لاین با اسلوموشن و سیاه‌سفید",
        prompt:
          "بعد از گفتن جوک‌ها، روی واکنش باختن و خندیدن فیلتر noir، رمپ bullet_time، افکت با دام تس یا rewind و میم واکنشی اضافه کن.",
      },
      {
        label: "ادیت شوخ و پرمیم",
        prompt:
          "سکوت‌های اضافه را کات بزن، روی هر امتیاز از دست رفته تیتر طنز فارسی بگذار و پیشنهاد تصویر خنده‌دار برای توضیح موضوع جوک‌ها بده.",
      },
    ],
    imageIdeaHint: "صحنه طنز مرتبط با جوک، سکوت بیابان با بوته، یا واکنش انفجاری با چهره شما و رفیقتون",
    aiPersonaHint:
      "ویدیوهای چالش «جوک‌های چرت و پرتی» و نخندیدن دونفره با تایمینگ دقیق کمدی، مکث و میم.",
  },
  {
    id: "shopping",
    name: "بهترین خرید اقتصادی",
    shortName: "خرید اقتصادی",
    tagline: "تعیین بودجه، گشت‌وگذار سریع، مقایسه قیمت و اعلام برنده",
    defaultProjectName: "کی خرید بهتری با کمترین پول می‌کنه؟",
    defaultSubTopic: "چالش بهترین خرید اقتصادی با حداقل هزینه",
    defaultCustomText: "این قیمت واقعی نیست!",
    aiPromptPlaceholder:
      "مثلاً: بخش راه رفتن در مغازه سریع بشه، روی مقایسه قیمت و خرید نهایی زوم بگذار...",
    accentHex: "#34D399",
    defaultCategories: ["buy", "climax", "reaction", "fail", "intro", "other"],
    priorities: [
      { id: "budget", label: "معرفی بودجه و قانون" },
      { id: "hunting", label: "گشتن و خرید (سرعت بالا)" },
      { id: "reveal", label: "مقایسه آیتم‌ها و قیمت‌ها" },
      { id: "winner", label: "انتخاب بهترین خرید" },
    ],
    defaultSelectedPriorities: ["budget", "hunting", "reveal", "winner"],
    quickCommands: [
      {
        label: "مونتاژ خرید + مقایسه قیمت",
        prompt:
          "گشت‌وگذار در مغازه‌ها را با رمپ سرعت flash_in و montage خلاصه کن، بخش مقایسه قیمت و فاکتور را واضح و با تیترهای lower_third نگه دار و برنده را با تشویق اعلام کن.",
      },
      {
        label: "ریتم پرانرژی خرید ارزان",
        prompt:
          "لحظات تکراری خرید را حذف کن، روی قیمت‌های عجیب افکت صوتی پاپ و زوم بگذار و عکس توضیحی مقایسه خریدها پیشنهاد بده.",
      },
    ],
    imageIdeaHint: "کارت مقایسه اقتصادی، کیف پول خالی خنده‌دار، یا گراف ارزش خرید دو نفر",
    aiPersonaHint:
      "ویدیوهای چالش خرید با کمترین هزینه (Budget Shopping Challenge) با تأکید روی مقایسه، فاکتور و طنز.",
  },
  {
    id: "dubbing",
    name: "دوبله خنده‌دار فیلم",
    shortName: "دوبله طنز",
    tagline: "صحنه‌های فیلم کوتاه، دیالوگ‌های خلاقانه، افکت صوتی و پشت‌صحنه",
    defaultProjectName: "دوبله خنده‌دار فیلم کوتاه — پارت ۱",
    defaultSubTopic: "دوبله طنز فیلم کوتاه و پشت‌صحنه خنده",
    defaultCustomText: "صداگذاری زنده!",
    aiPromptPlaceholder:
      "مثلاً: قبل از دیالوگ مهم اسلوموشن بزن، روی سوتی صداگذاری افکت با دام تس بگذار...",
    accentHex: "#F472B6",
    defaultCategories: ["dialogue", "laugh", "fail", "climax", "intro", "other"],
    priorities: [
      { id: "dubbing", label: "دوبله‌های خنده‌دار اصلی" },
      { id: "sfx_moments", label: "لحظات پرانرژی و دراماتیک" },
      { id: "bloopers", label: "پشت‌صحنه و سوتی‌های ضبط" },
    ],
    defaultSelectedPriorities: ["dubbing", "sfx_moments", "bloopers"],
    quickCommands: [
      {
        label: "دوبله سینمایی + کمدی",
        prompt:
          "فیلتر سینمایی و کادر letterbox روی صحنه‌های فیلم بگذار، روی لحظه دیالوگ عجیب رمپ سرعت hero_slow و افکت صوتی بوم یا شاتر بزن و پشت‌صحنه خنده‌ها را در پایان نگه دار.",
      },
      {
        label: "تدوین پشت‌صحنه و ری‌اکشن",
        prompt:
          "تکرارهای اضافی ضبط را حذف کن، زیرنویس طنز فارسی برای دیالوگ‌ها بچین و یک تصویر کارتونی/پوستر طنز برای موضوع فیلم پیشنهاد بده.",
      },
    ],
    imageIdeaHint: "پوستر طنز فیلم کوتاه، استودیوی دوبله با میکروفون خنده‌دار یا واکنش کارگردان",
    aiPersonaHint:
      "ویدیوهای دوبله خنده‌دار فیلم‌های کوتاه با تأکید روی هماهنگی دیالوگ، افکت صوتی سینمایی و پشت‌صحنه.",
  },
];

export function getChannelModeConfig(modeId?: string | null): ChannelModeConfig {
  return (
    CHANNEL_MODES.find((m) => m.id === modeId) || CHANNEL_MODES[0]
  );
}

export function getCategoryLabel(category?: string | null): string {
  if (!category) return CATEGORY_LABELS.other;
  return (CATEGORY_LABELS as Record<string, string>)[category] || CATEGORY_LABELS.other;
}

export function getCategoriesForMode(modeId: ChannelModeId): SegmentCategory[] {
  return getChannelModeConfig(modeId).defaultCategories;
}
