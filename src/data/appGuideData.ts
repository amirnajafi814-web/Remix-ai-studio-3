/**
 * Single source of truth for the categorized Persian Studio Guide & auto-updating changelog.
 * Whenever a new feature ships, bump `APP_GUIDE_VERSION` and prepend items to `APP_LATEST_UPDATES`
 * so the "جدید" badge automatically notifies users in both WelcomeScreen and TopBar.
 */
export const APP_GUIDE_VERSION = "4.2";
export const APP_GUIDE_UPDATED_LABEL =
  "آپدیت ۴.۲ — همگام‌سازی کامل با نسخه Remix-ai-studio-2، جستجوی هوشمند صفحه اصلی، راهنمای ارتقایافته در ابتدای نوار بالا، وایرال استودیو و سناریوساز محتوا";

export const GUIDE_SEEN_STORAGE_KEY = "tadvingar_guide_seen_version";

export interface GuideChangelogItem {
  id: string;
  title: string;
  desc: string;
  badge: string;
}

export interface GuideQuickTip {
  id: string;
  title: string;
  desc: string;
  category: "workflow" | "shorts" | "performance" | "shortcut";
  keywords: string[];
}

export const APP_LATEST_UPDATES: GuideChangelogItem[] = [
  {
    id: "remix-full-sync",
    title: "بازگردانی کامل ابزارهای Remix-ai-studio-2",
    desc: "۶ تم رنگی روشن و تاریک، انتخاب سبک پروژه، متخصص‌های هوشمند AI، پروفایل رفتاری افراد (Cast Profiler)، فرم پیش از آپلود، بنر آپدیت PWA و تأیید برش‌های AI اضافه شدند.",
    badge: "جدید ۴.۲",
  },
  {
    id: "home-smart-search",
    title: "جستجوی سراسری و سریع در صفحه اصلی",
    desc: "دکمه جستجو بدون بیرون بردن شما از تب تدوین باز می‌شود و همزمان در ابزارها، قالب‌ها، راهنما، پروژه‌ها و خزانه رسانه‌ها جستجو می‌کند.",
    badge: "جدید ۴.۲",
  },
  {
    id: "viral-content-studio",
    title: "وایرال استودیو + سناریوساز محتوای لئو",
    desc: "موشن‌گرافیک ۱۰ سبک وایرال با پیش‌نمایش زنده Canvas، شورتز ساز ۹:۱۶ با میم‌های جدید و سناریوساز تخصصی اینستاگرام/یوتیوب با هوش مصنوعی پرسرعت.",
    badge: "جدید ۴.۲",
  },
  {
    id: "guide-top-start",
    title: "دکمه راهنما در ابتدای نوار بالا با امکانات جدید",
    desc: "دکمه «راهنما» به ابتدای بالای صفحه اصلی منتقل شد و تب میانبرها، لانچر مستقیم ابزارها، نکات S24 Ultra و 8K، جستجوی زنده و ۳ لینک آماده کپی اضافه شد.",
    badge: "جدید ۴.۲",
  },
  {
    id: "tadvinbin-cache-recovery",
    title: "بازنشانی هوشمند کش و محافظ خطای تدوین‌بین",
    desc: "اگر کش قدیمی مرورگر مانع باز شدن تدوین‌بین شود، برنامه خودکار بازیابی می‌شود و دکمه «پاک‌سازی کش» نیز در راهنما قرار گرفته است (بدون پاک شدن پروژه‌ها).",
    badge: "نسخه ۴.۱",
  },
  {
    id: "curated-themes",
    title: "۶ تم رنگی اختصاصی از روشن تا تاریک",
    desc: "پالت «تم» در نوار بالای صفحه شروع و استودیو با ۶ تم کهربا، اقیانوس، جنگل، آلویی، کِرِم روزانه و مه قطبی.",
    badge: "نسخه ۴.۰",
  },
];

export const GUIDE_QUICK_TIPS: GuideQuickTip[] = [
  {
    id: "tip-hook",
    title: "قلاب ۳ ثانیه اول برای وایرال شدن",
    desc: "با شورتز ساز یا وایرال استودیو، جمله شوک یا تیتر پرکنتراست را دقیقاً در ۱ تا ۲.۵ ثانیه اول بگذارید تا نرخ نگهداشت بالا بماند.",
    category: "shorts",
    keywords: ["قلاب", "وایرال", "شورتز", "ریلز", "hook", "نگهداشت"],
  },
  {
    id: "tip-s24-proxy",
    title: "تدوین روان ویدیوهای 4K و 8K روی Samsung S24 Ultra",
    desc: "برای ویدیوهای سنگین ۸K و ۴K حالت پروکسی را در نوار عملکرد فعال کنید تا پیش‌نمایش بدون لگ اجرا شود و خروجی نهایی با کیفیت اصلی ساخته شود.",
    category: "performance",
    keywords: ["s24", "سامسونگ", "8k", "4k", "پروکسی", "سرعت", "رم"],
  },
  {
    id: "tip-offline-backup",
    title: "استفاده بدون اینترنت با لینک آفلاین",
    desc: "اگر اینترنت قطع یا ضعیف بود، از دکمه «آفلاین» بالای صفحه یا لینک بکاپ آفلاین استفاده کنید تا موتور هوش مصنوعی محلی روی دستگاه کار کند.",
    category: "workflow",
    keywords: ["آفلاین", "اینترنت", "بکاپ", "محلی", "offline"],
  },
  {
    id: "tip-themes",
    title: "تغییر تم روشن و تاریک کل برنامه",
    desc: "از آیکون پالت رنگ بالای صفحه شروع یا استودیو می‌توانید ۶ تم رنگی (شامل ۲ تم روشن روزانه) را با یک کلیک جابه‌جا کنید.",
    category: "workflow",
    keywords: ["تم", "روشن", "تاریک", "رنگ", "پالت", "theme"],
  },
  {
    id: "tip-cast-specialists",
    title: "شخصی‌سازی لحن تدوین با پروفایل افراد و متخصص‌های AI",
    desc: "ابتدا افراد حاضر در ویدیو را در پروفایل افراد تحلیل کنید تا متخصص‌های تیتر، تامبنیل، کپشن، SEO و صدا دقیقاً متناسب با شخصیت همان جمع پیشنهاد بدهند.",
    category: "workflow",
    keywords: ["متخصص", "افراد", "شخصیت", "کپشن", "سئو", "تامبنیل"],
  },
  {
    id: "tip-shortcuts",
    title: "میانبرهای سریع در استودیو",
    desc: "Space برای پخش/توقف، S برای برش (Split)، Ctrl/Cmd + Z برای بازگشت، Delete برای حذف کلیپ انتخابی و کلیدهای جهت‌نما برای جابه‌جایی دقیق.",
    category: "shortcut",
    keywords: ["میانبر", "کیبورد", "برش", "پخش", "shortcut", "space"],
  },
];

export const GUIDE_SHORTCUTS: Array<{ keys: string; label: string; group: string }> = [
  { keys: "Space", label: "پخش یا توقف پیش‌نمایش ویدیو", group: "پخش" },
  { keys: "S", label: "تقسیم / برش کلیپ روی مکان‌نما", group: "تدوین" },
  { keys: "Ctrl + Z", label: "بازگردانی آخرین تغییر (Undo)", group: "تدوین" },
  { keys: "Ctrl + Shift + Z", label: "انجام دوباره تغییر (Redo)", group: "تدوین" },
  { keys: "Delete", label: "حذف کلیپ یا بخش انتخاب‌شده", group: "تدوین" },
  { keys: "← / →", label: "حرکت دقیق فریم‌به‌فریم روی تایم‌لاین", group: "پخش" },
  { keys: "Esc", label: "بستن جستجو یا پنجره فعال", group: "عمومی" },
];

export function hasUnseenGuideUpdate(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(GUIDE_SEEN_STORAGE_KEY) !== APP_GUIDE_VERSION;
  } catch {
    return false;
  }
}

export function markGuideUpdateSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUIDE_SEEN_STORAGE_KEY, APP_GUIDE_VERSION);
  } catch {
    // ignore storage errors
  }
}
