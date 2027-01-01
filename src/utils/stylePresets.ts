import { getChannelModeConfig } from "../data/channelModes";
import type {
  AspectRatio,
  ChannelModeId,
  ExportSettings,
  FilterId,
} from "../types/editor";

export interface StyleWorkspaceBlueprint {
  modeId: ChannelModeId;
  recommendedAspectRatio: AspectRatio;
  recommendedTargetMinutes: number;
  recommendedFilter: FilterId;
  recommendedExport: Partial<ExportSettings>;
  pacingLabel: string;
  aiFocusSummary: string;
  starterAiPrompt: string;
}

const STYLE_BLUEPRINTS: Record<ChannelModeId, Omit<StyleWorkspaceBlueprint, "modeId">> = {
  general: {
    recommendedAspectRatio: "9:16",
    recommendedTargetMinutes: 3,
    recommendedFilter: "vibrant",
    recommendedExport: { resolution: "1080p", fps: 60, aiUltraHd: true },
    pacingLabel: "سریع و وایرال (۱ تا ۵ دقیقه)",
    aiFocusSummary: "قلاب ۳ ثانیه اول، حذف سکوت‌ها، موشن‌گرافیک و ترنزیشن مدرن",
    starterAiPrompt:
      "این ویدیو را با ریتم تند و وایرال ادیت بزن؛ قلاب جذاب در ۳ ثانیه اول بساز، سکوت‌ها را حذف کن و روی لحظات اوج پانچ زوم و تیتر فارسی بگذار.",
  },
  football: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 15,
    recommendedFilter: "vibrant",
    recommendedExport: { resolution: "1080p", fps: 60, aiUltraHd: true, opticalFlow: true, opticalFlowLevel: "smooth_2x" },
    pacingLabel: "هیجانی با اوج و اسلوموشن",
    aiFocusSummary: "گل‌ها، فرصت‌های حساس، فیس‌کم دونفره، رمپ سرعت و تشویق",
    starterAiPrompt:
      "مثل یک تدوینگر حرفه‌ای یوتیوب فوتبالی ادیت بزن: گل‌ها و موقعیت‌های حساس بمانند، منوها کوتاه شوند، روی گل‌ها رمپ اسلوموشن و افکت بوم و تشویق بگذار.",
  },
  boardgame: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 14,
    recommendedFilter: "warm",
    recommendedExport: { resolution: "1080p", fps: 30, aiUltraHd: true },
    pacingLabel: "ریتمیک و پرکل‌کل",
    aiFocusSummary: "کوتاه‌سازی قوانین، تمرکز روی بلوف، خیانت و خنده‌های دور میز",
    starterAiPrompt:
      "توضیح قوانین را سریع و کوتاه کن، لحظات بلوف، کل‌کل و برد آخر را با زوم روی واکنش‌ها و میم‌های طنز نگه دار.",
  },
  eating: {
    recommendedAspectRatio: "9:16",
    recommendedTargetMinutes: 8,
    recommendedFilter: "vibrant",
    recommendedExport: { resolution: "1080p", fps: 60, aiUltraHd: true },
    pacingLabel: "پرشتاب با تایم‌لپس",
    aiFocusSummary: "شمارش معکوس، رمپ سرعت مسابقه، سوتی‌ها و اعلام برنده",
    starterAiPrompt:
      "شمارش معکوس شروع را نگه دار، وسط مسابقه رمپ سرعت بزن، لحظات سوتی و اعلام برنده را با زوم و افکت صوتی برجسته کن.",
  },
  jokes: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 10,
    recommendedFilter: "contrast",
    recommendedExport: { resolution: "1080p", fps: 30, aiUltraHd: false },
    pacingLabel: "تایمینگ دقیق کمدی",
    aiFocusSummary: "مکث معذب‌کننده بعد جوک، فیلتر سیاه‌سفید اسلوموشن و میم واکنشی",
    starterAiPrompt:
      "پانچ‌لاین جوک‌ها و سکوت‌های خنده‌دار بعدش را نگه دار، روی خنده‌ها فیلتر سیاه‌سفید و اسلوموشن با افکت با دام تس بزن.",
  },
  comedy: {
    recommendedAspectRatio: "9:16",
    recommendedTargetMinutes: 6,
    recommendedFilter: "vibrant",
    recommendedExport: { resolution: "1080p", fps: 60, aiUltraHd: true },
    pacingLabel: "جامپ‌کات سریع، میم و پانچ‌لاین",
    aiFocusSummary: "حذف سکوت‌ها، زوم شوک روی چهره، میم واکنشی و افکت صوتی طنز",
    starterAiPrompt:
      "مثل تدوینگر حرفه‌ای کمدی و میم ادیت بزن: برش‌های تند و ریتمیک بزن، سکوت‌ها را حذف کن، روی پانچ‌لاین‌ها و سوتی‌ها زوم شوک، میم خنده‌دار، تیتر فارسی پرانرژی و افکت صوتی با دام تس و بوم بگذار.",
  },
  shopping: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 12,
    recommendedFilter: "warm",
    recommendedExport: { resolution: "1080p", fps: 60, aiUltraHd: true },
    pacingLabel: "مونتاژ سریع + مقایسه واضح",
    aiFocusSummary: "کوتاه‌سازی گشتن در مغازه، تمرکز روی قیمت، فاکتور و برنده",
    starterAiPrompt:
      "رفت‌وآمد در مغازه‌ها را با رمپ سرعت خلاصه کن، مقایسه قیمت‌ها و انتخاب برنده را با تیترهای تمیز lower_third نمایش بده.",
  },
  dubbing: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 8,
    recommendedFilter: "cinematic",
    recommendedExport: { resolution: "1080p", fps: 30, aiUltraHd: true },
    pacingLabel: "سینمایی + کمدی",
    aiFocusSummary: "هماهنگی دیالوگ‌ها، افکت‌های صوتی دراماتیک و پشت‌صحنه خنده‌ها",
    starterAiPrompt:
      "فیلتر سینمایی بگذار، روی دیالوگ‌های خنده‌دار افکت صوتی هماهنگ و زیرنویس واضح بچین و پشت‌صحنه خنده‌ها را نگه دار.",
  },
  vlog: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 12,
    recommendedFilter: "warm",
    recommendedExport: { resolution: "2k", fps: 30, aiUltraHd: true },
    pacingLabel: "روان و صمیمی",
    aiFocusSummary: "داستان‌گویی روزانه، ترنزیشن نرم و فیلتر طلایی گرم",
    starterAiPrompt:
      "مکث‌های بی‌هدف و مسیرهای تکراری را کوتاه کن، فیلتر warm و ترنزیشن نرم بگذار و لحظات صمیمی را برجسته کن.",
  },
  reaction: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 12,
    recommendedFilter: "vibrant",
    recommendedExport: { resolution: "1080p", fps: 60, aiUltraHd: true },
    pacingLabel: "تیز و واکنش‌محور",
    aiFocusSummary: "زوم روی صورت در لحظات شوک، فریز-فریم و میم‌های بجا",
    starterAiPrompt:
      "روی لحظات شوک و خنده زوم روی فیس‌کم بزن، سکوت‌های بین کامنتری را کوتاه کن و کپشن‌های کوتاه و واضح بگذار.",
  },
  podcast: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 25,
    recommendedFilter: "warm",
    recommendedExport: { resolution: "1080p", fps: 30, aiUltraHd: false },
    pacingLabel: "تمیز، شنیدنی و مینیمال",
    aiFocusSummary: "حذف تپق و سکوت، زیرنویس دقیق و بدون افکت‌های شلوغ",
    starterAiPrompt:
      "تپق‌ها و سکوت‌های طولانی را حذف کن، روی جملات طلایی زوم خیلی آرام و زیرنویس خوانا بگذار بدون شلوغ‌کاری.",
  },
  tech: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 10,
    recommendedFilter: "cool",
    recommendedExport: { resolution: "4k", fps: 60, aiUltraHd: true },
    pacingLabel: "مدرن، تمیز و دقیق",
    aiFocusSummary: "شروع با نتیجه تست، آنباکس سریع و تیتر مشخصات شفاف",
    starterAiPrompt:
      "آنباکس و بخش‌های تکراری را کوتاه کن، تیترهای تمیز lower_third برای مشخصات و نقاط ضعف/قوت بساز.",
  },
  horror: {
    recommendedAspectRatio: "16:9",
    recommendedTargetMinutes: 14,
    recommendedFilter: "noir",
    recommendedExport: { resolution: "1080p", fps: 24, aiUltraHd: true },
    pacingLabel: "سینمایی و تعلیق‌دار",
    aiFocusSummary: "نور تیره، مکث هدفمند، افکت زیرپوستی و پیچش داستان",
    starterAiPrompt:
      "فیلتر تیره و سینمایی بگذار، روی پیچش داستان از مکث هدفمند و افکت تعلیق استفاده کن و هیچ میم طنزی اضافه نکن.",
  },
  cooking: {
    recommendedAspectRatio: "9:16",
    recommendedTargetMinutes: 4,
    recommendedFilter: "warm",
    recommendedExport: { resolution: "4k", fps: 60, aiUltraHd: true },
    pacingLabel: "خوش‌رنگ با تایم‌لپس تمیز",
    aiFocusSummary: "نمایش نتیجه در ثانیه اول، مراحل سریع و تست طعم",
    starterAiPrompt:
      "نتیجه نهایی غذا را در شروع بگذار، مراحل خرد کردن را با تایم‌لپس سریع کن، رنگ warm و اشتهاآور بده و تست نهایی را برجسته کن.",
  },
};

export function getStyleWorkspaceBlueprint(
  modeId: ChannelModeId
): StyleWorkspaceBlueprint {
  const base = STYLE_BLUEPRINTS[modeId] || STYLE_BLUEPRINTS.general;
  return {
    modeId,
    ...base,
  };
}

export function buildAiStyleContextNote(modeId: ChannelModeId, customGoal?: string): string {
  const cfg = getChannelModeConfig(modeId);
  const bp = getStyleWorkspaceBlueprint(modeId);
  const parts = [
    `سبک انتخاب‌شده توسط کاربر: ${cfg.name}`,
    `شخصیت تدوین: ${cfg.aiPersonaHint}`,
    `ریتم و فضا: ${bp.pacingLabel} — تمرکز: ${bp.aiFocusSummary}`,
    `نسبت تصویر پیشنهادی: ${bp.recommendedAspectRatio} | فیلتر رنگ: ${bp.recommendedFilter}`,
  ];
  if (customGoal && customGoal.trim()) {
    parts.push(`هدف ویژه کاربر: ${customGoal.trim()}`);
  }
  return parts.join(" | ");
}
