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
    id: "general",
    name: "عمومی / رندوم (بدون مدل خاص)",
    shortName: "رندوم",
    tagline: "برای ویدیوهای متنوع زیر ۵ دقیقه، ریلز، شورتز و ایده‌های آزاد بدون قالب ثابت",
    defaultProjectName: "پروژه آزاد — ادیت سریع",
    defaultSubTopic: "ویدیوی رندوم و پرانرژی با ریتم آزاد",
    defaultCustomText: "ببین اینجا چی شد!",
    aiPromptPlaceholder:
      "هر دستوری دوست داری بنویس — مثلاً: این ویدیوی ۳ دقیقه‌ای رو رندوم و پرانرژی کات بزن، موشن گرافیک و تیتر فارسی اضافه کن...",
    accentHex: "#F59E0B",
    defaultCategories: ["intro", "climax", "reaction", "laugh", "fail", "dialogue", "other"],
    priorities: [
      { id: "hook_first", label: "قلاب تند در ۳ ثانیه اول" },
      { id: "pacing", label: "حذف سکوت و ریتم تند زیر ۵ دقیقه" },
      { id: "motion_gfx", label: "موشن‌گرافیک، تیتر و ترنزیشن جذاب" },
      { id: "audio_punch", label: "صداگذاری و افکت‌های ضربه‌دار" },
    ],
    defaultSelectedPriorities: ["hook_first", "pacing", "motion_gfx", "audio_punch"],
    quickCommands: [
      {
        label: "ادیت رندوم پرانرژی (زیر ۵ دقیقه)",
        prompt:
          "این ویدیو بدون قالب ثابت است؛ بهترین لحظات را نگه دار، سکوت‌ها و بخش‌های اضافه را حذف کن، یک قلاب تند در ۳ ثانیه اول بگذار، روی لحظات مهم زوم/رمپ سرعت و تیترهای کوتاه فارسی با فونت Lalezar و ترنزیشن‌های مدرن بزن.",
      },
      {
        label: "موشن‌گرافیک و ریتم شورتز",
        prompt:
          "حال‌وهوای ویدیو را مثل یک شورت ویدیوی وایرال و خفن ادیت بزن: کات‌های سریع، افکت‌های punch_in/shake، ترنزیشن‌های zoom_punch/neon_sweep، تیترهای کینتیک فارسی و افکت‌های صوتی هماهنگ.",
      },
      {
        label: "ادیت تمیز و سینمایی آزاد",
        prompt:
          "بدون شلوغ‌کاری، ریتم ویدیو را روان کن، فیلتر warm یا cinematic ملایم بگذار، تیترهای تمیز lower_third برای نکات مهم بساز و لحظات اضافه را غیرمخرب حذف کن.",
      },
    ],
    imageIdeaHint: "پوستر کوتاه، استیکر واکنشی یا کارت تیتر متناسب با موضوع ویدیو",
    aiPersonaHint:
      "ویدیوی عمومی/رندوم بدون مدل خاص کانال (به‌ویژه زیر ۵ دقیقه مثل ۱ تا ۵ دقیقه، ریلز و شورتز)؛ خودت از محتوا و دستور کاربر بهترین ریتم، کات، موشن‌گرافیک، رنگ، صدا و ترنزیشن را هوشمندانه بساز.",
  },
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
  {
    id: "vlog",
    name: "ولاگ و روزمره",
    shortName: "ولاگ",
    tagline: "داستان روزانه، رفت‌وآمد سریع، لحظات صمیمی و موزیک ملایم",
    defaultProjectName: "ولاگ روزمره — پارت جدید",
    defaultSubTopic: "ولاگ روزمره و پشت‌صحنه واقعی",
    defaultCustomText: "بریم سراغ ادامه روز!",
    aiPromptPlaceholder:
      "مثلاً: مسیرهای تکراری رو سریع کن، روی لحظات خنده‌دار و گفتگو زوم ملایم بزن...",
    accentHex: "#FBBF24",
    defaultCategories: ["intro", "climax", "reaction", "laugh", "dialogue", "other"],
    priorities: [
      { id: "hook_story", label: "شروع جذاب و معرفی داستان" },
      { id: "broll", label: "نماهای حرکتی و فضا (رمپ سریع)" },
      { id: "candid", label: "لحظات صمیمی و خنده‌دار" },
    ],
    defaultSelectedPriorities: ["hook_story", "broll", "candid"],
    quickCommands: [
      {
        label: "ریتم تمیز ولاگ",
        prompt:
          "مکث‌های بی‌هدف و راه رفتن‌های طولانی را حذف یا با رمپ montage کوتاه کن و فقط لحظات داستانی و خنده‌دار را نگه دار.",
      },
      {
        label: "مونتاژ طلایی روز",
        prompt:
          "فیلتر warm و ترنزیشن نرم بگذار، روی شروع بخش‌های جدید تیتر کوتاه فارسی اضافه کن.",
      },
    ],
    imageIdeaHint: "نقشه مسیر، برچسب لوکیشن یا استیکر حال‌وهوای روزمره",
    aiPersonaHint:
      "ویدیوهای ولاگ و سفر/روزمره با ریتم روان، کات طبیعی، موزیک متناسب و داستان‌گویی صمیمی.",
  },
  {
    id: "reaction",
    name: "ری‌اکشن و کامنتری",
    shortName: "ری‌اکشن",
    tagline: "واکنش لحظه‌ای روی ویدیو، مکث، زوم روی صورت و تحلیل طنز",
    defaultProjectName: "ری‌اکشن و بررسی — ویدیوی جدید",
    defaultSubTopic: "ری‌اکشن زنده و تحلیل لحظه‌به‌لحظه",
    defaultCustomText: "اینجا رو ببین!",
    aiPromptPlaceholder:
      "مثلاً: هر جا متوقف می‌شیم زوم روی فیس‌کم بزن، روی لحظات عجیب افکت شوک بگذار...",
    accentHex: "#22D3EE",
    defaultCategories: ["reaction", "laugh", "climax", "dialogue", "fail", "other"],
    priorities: [
      { id: "big_reacts", label: "قوی‌ترین واکنش‌ها و شوک‌ها" },
      { id: "commentary", label: "نکات و شوخی‌های کلیدی" },
      { id: "replay", label: "صحنه آهسته لحظه مهم" },
    ],
    defaultSelectedPriorities: ["big_reacts", "commentary", "replay"],
    quickCommands: [
      {
        label: "ری‌اکشن پرانرژی",
        prompt:
          "روی لحظات شوک و خنده از pip_zoom یا facecam_full و رمپ hero_slow استفاده کن تا واکنش‌ها کاملاً دیده شوند.",
      },
      {
        label: "کات تیز کامنتری",
        prompt:
          "سکوت‌های بین تحلیل‌ها را کوتاه کن و برای هر نکته کلیدی یک کپشن کوتاه و واضح بگذار.",
      },
    ],
    imageIdeaHint: "میم تعجب، فلش اشاره به صحنه یا کارت امتیازدهی طنز",
    aiPersonaHint:
      "ویدیوهای ری‌اکشن و کامنتری با تأکید روی صورت مجری، فریز-فریم، بازپخش کوتاه و میم‌های بجا.",
  },
  {
    id: "podcast",
    name: "پادکست و گفتگو",
    shortName: "پادکست",
    tagline: "مناظره، داستان واقعی، هایلایت‌های کوتاه و زیرنویس خوانا",
    defaultProjectName: "پادکست و گپ خودمونی",
    defaultSubTopic: "گفتگو، تجربه و نکات جذاب",
    defaultCustomText: "نکته طلایی این قسمت",
    aiPromptPlaceholder:
      "مثلاً: جمله‌های پربازدید رو برای شورتز جدا کن، مکث‌ها و تپق‌ها رو کوتاه کن...",
    accentHex: "#818CF8",
    defaultCategories: ["dialogue", "climax", "laugh", "reaction", "intro", "other"],
    priorities: [
      { id: "golden_quotes", label: "جملات طلایی و نقل‌قول" },
      { id: "stories", label: "داستان‌ها و خاطرات جذاب" },
      { id: "debates", label: "بحث‌های داغ و اختلاف نظر" },
    ],
    defaultSelectedPriorities: ["golden_quotes", "stories", "debates"],
    quickCommands: [
      {
        label: "هایلایت پادکست + زیرنویس",
        prompt:
          "تپق‌ها و سکوت‌های طولانی را حذف کن، روی جملات مهم زوم خیلی آرام و زیرنویس خوانا اضافه کن.",
      },
      {
        label: "نسخه آماده شورتز",
        prompt:
          "قوی‌ترین داستان ۴۵ ثانیه‌ای را با شروعی صریح و بدون مقدمه اضافه آماده کن.",
      },
    ],
    imageIdeaHint: "کارت نقل‌قول تمیز، نمودار ساده یا عنوان فصل گفتگو",
    aiPersonaHint:
      "پادکست و گفتگوی تصویری با تمرکز بر وضوح صدا، کات‌های تمیز بدون اغراق در افکت و زیرنویس دقیق.",
  },
  {
    id: "tech",
    name: "تکنولوژی و بررسی",
    shortName: "تک و بررسی",
    tagline: "آنباکس، مقایسه دقیق، تست واقعی و جمع‌بندی بی‌طرفانه",
    defaultProjectName: "بررسی و مقایسه — قسمت جدید",
    defaultSubTopic: "تست واقعی و مقایسه مشخصات",
    defaultCustomText: "ارزش خرید داره یا نه؟",
    aiPromptPlaceholder:
      "مثلاً: بخش آنباکس رو سریع کن، روی جمع‌بندی و نقاط ضعف تیتر واضح بگذار...",
    accentHex: "#38BDF8",
    defaultCategories: ["intro", "buy", "climax", "dialogue", "reaction", "other"],
    priorities: [
      { id: "verdict", label: "جمع‌بندی و ارزش خرید" },
      { id: "comparison", label: "مقایسه مستقیم و تست‌ها" },
      { id: "unbox", label: "آنباکس سریع (کوتاه)" },
    ],
    defaultSelectedPriorities: ["verdict", "comparison", "unbox"],
    quickCommands: [
      {
        label: "بررسی مدرن و سریع",
        prompt:
          "قسمت‌های بازکردن جعبه و توضیحات تکراری را کوتاه کن، تیترهای lower_third تمیز برای مشخصات بگذار.",
      },
      {
        label: "شروع با نتیجه تست",
        prompt:
          "یک جمله قلاب درباره نتیجه تست واقعی در ابتدای ویدیو بگذار و از افکت‌های شلوغ پرهیز کن.",
      },
    ],
    imageIdeaHint: "جدول مقایسه دو محصول، تیک و ضربدر یا نشان ارزش خرید",
    aiPersonaHint:
      "ویدیوی بررسی تکنولوژی و گجت با ادیت مینیمال، گرافیک تمیز، تمرکز روی تست واقعی و جمع‌بندی صریح.",
  },
  {
    id: "horror",
    name: "ماجرای ترسناک و رازآلود",
    shortName: "رازآلود",
    tagline: "فضاسازی تعلیق، سکوت هدفمند، افکت زیرپوستی و اوج داستان",
    defaultProjectName: "داستان ترسناک — پرونده جدید",
    defaultSubTopic: "روایت رازآلود و تعلیق‌دار",
    defaultCustomText: "اینجا همه‌چیز عوض شد...",
    aiPromptPlaceholder:
      "مثلاً: فیلتر تیره و کنتراست بالا بگذار، قبل از اوج داستان سکوت و افکت تنش بزن...",
    accentHex: "#EF4444",
    defaultCategories: ["intro", "climax", "dialogue", "reaction", "other"],
    priorities: [
      { id: "suspense", label: "فضاسازی و لحظات تعلیق" },
      { id: "twist", label: "پیچش و گره‌گشایی داستان" },
      { id: "scares", label: "اوج ترس و واکنش" },
    ],
    defaultSelectedPriorities: ["suspense", "twist", "scares"],
    quickCommands: [
      {
        label: "ادیت سینمایی دلهره‌آور",
        prompt:
          "فیلتر moody/noir با vignette ملایم بگذار، روی پیچش داستان از افکت suspense و زوم آهسته استفاده کن.",
      },
      {
        label: "تعلیق بدون افکت اضافه",
        prompt:
          "به‌جای میم‌های شلوغ، از مکث هدفمند و تغییر ریتم برای نگه‌داشتن مخاطب تا پایان استفاده کن.",
      },
    ],
    imageIdeaHint: "تصویر رازآلود کم‌نور، برچسب زمان وقوع یا نشان پرونده",
    aiPersonaHint:
      "داستان ترسناک و تئوری/رازآلود با نور تیره، تعلیق حساب‌شده، بدون میم‌های بی‌ربط و با پایان ضربه‌دار.",
  },
  {
    id: "cooking",
    name: "آشپزی و تست غذا",
    shortName: "آشپزی",
    tagline: "مراحل سریع، تایم‌لپس تمیز، کلوزآپ خوش‌رنگ و امتیاز طعم",
    defaultProjectName: "آموزش و تست غذا — پارت جدید",
    defaultSubTopic: "آماده‌سازی سریع و تست نهایی",
    defaultCustomText: "ببین چه بافتی گرفت!",
    aiPromptPlaceholder:
      "مثلاً: مراحل خرد کردن رو سریع کن، روی لحظه تست نهایی و امتیاز زوم و تیتر بگذار...",
    accentHex: "#FB923C",
    defaultCategories: ["intro", "climax", "reaction", "laugh", "fail", "other"],
    priorities: [
      { id: "hero_shot", label: "نمایش نتیجه نهایی در شروع" },
      { id: "steps", label: "مراحل اصلی (سریع و خوانا)" },
      { id: "taste", label: "لحظه تست طعم و امتیاز" },
    ],
    defaultSelectedPriorities: ["hero_shot", "steps", "taste"],
    quickCommands: [
      {
        label: "تایم‌لپس آشپزی جذاب",
        prompt:
          "کارهای تکراری را با رمپ montage سریع کن، رنگ warm/vibrant بگذار و نتیجه نهایی را در اول ویدیو نشان بده.",
      },
      {
        label: "ادیت تست و امتیازدهی",
        prompt:
          "روی لحظه تست اولین لقمه زوم نرم و تیتر امتیاز فارسی بگذار و سوتی‌های آشپزخانه را نگه دار.",
      },
    ],
    imageIdeaHint: "کارت مواد اولیه، امتیاز ستاره‌ای طعم یا استیکر دود گرم",
    aiPersonaHint:
      "ویدیوی آشپزی و تست غذا با رنگ گرم و اشتهاآور، تایم‌لپس منظم و واکنش واقعی هنگام تست طعم.",
  },
  {
    id: "comedy",
    name: "کمدی و میم",
    shortName: "کمدی و میم",
    tagline: "جامپ‌کات سریع، پانچ‌لاین، میم‌های بجا، زوم شوک و افکت‌های صوتی طنز",
    defaultProjectName: "تدوین کمدی و میم خنده‌دار",
    defaultSubTopic: "جامپ‌کات تیز + پانچ زوم + میم و افکت صوتی",
    defaultCustomText: "صبر کن این دیگه چی بود؟ 😂",
    aiPromptPlaceholder:
      "مثلاً: جاهای کند را کات تند بزن، روی پانچ‌لاین‌ها زوم شوک، میم، اسلوموشن سیاه‌سفید و افکت با دام تس بذار...",
    accentHex: "#FACC15",
    defaultCategories: ["laugh", "fail", "climax", "reaction", "intro", "dialogue", "other"],
    priorities: [
      { id: "punchline", label: "پانچ‌لاین‌ها و اوج طنز" },
      { id: "reactions", label: "واکنش‌های چهره و سوتی‌ها" },
      { id: "memes_sfx", label: "میم، زوم شوک و افکت صوتی" },
    ],
    defaultSelectedPriorities: ["punchline", "reactions", "memes_sfx"],
    quickCommands: [
      {
        label: "ادیت کامل کمدی و میم",
        prompt:
          "مثل تدوینگر کمدی یوتیوب ادیت بزن: ویدیو را به برش‌های کوتاه و ریتمیک تبدیل کن، سکوت‌های اضافی را حذف کن، روی سوتی و پانچ‌لاین زوم شوک، میم طنز، زیرنویس درشت فارسی و افکت‌های صوتی با دام تس/ووش/بوم بگذار.",
      },
      {
        label: "فریز سیاه‌سفید روی سوتی",
        prompt:
          "روی خنده‌دارترین لحظات اسلوموشن و فیلتر noir (سیاه‌سفید) بزن، افکت mp3_wasted یا mp3_sad_violin اضافه کن و جامپ‌کات‌های تند بچین.",
      },
    ],
    imageIdeaHint: "میم واکنشی، تیتر کمیک با حاشیه ضخیم، برچسب WASTED یا ری‌اکشن کارتونی",
    aiPersonaHint:
      "تدوینگر تخصصی کمدی و میم با تایمینگ تیز، جامپ‌کات‌های سریع، پانچ زوم روی صورت، میم‌های هوشمندانه، افکت صوتی طنز و زیرنویس درشت خوانا.",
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
