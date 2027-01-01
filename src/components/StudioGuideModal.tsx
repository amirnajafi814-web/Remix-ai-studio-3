import { useEffect, useMemo, useState } from "react";
import {
  Bot,
  Check,
  Clapperboard,
  Copy,
  Download,
  Film,
  FolderOpen,
  Gauge,
  HelpCircle,
  Keyboard,
  Laptop,
  Layers,
  Mic,
  RefreshCw,
  ScanSearch,
  Scissors,
  Search,
  Smartphone,
  Sparkles,
  Subtitles,
  Type,
  Users,
  Wand2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  APP_GUIDE_UPDATED_LABEL,
  APP_GUIDE_VERSION,
  APP_LATEST_UPDATES,
  GUIDE_QUICK_TIPS,
  GUIDE_SHORTCUTS,
  markGuideUpdateSeen,
} from "../data/appGuideData";
import { buildModeUrl, type AppRuntimeMode } from "../utils/appMode";
import { clearAppCachesAndReload } from "../utils/cacheRecovery";

interface StudioGuideModalProps {
  open: boolean;
  onClose: () => void;
  runtimeMode?: AppRuntimeMode;
  onOpenAiTab?: (sub: "ai" | "motion" | "shorts" | "retention") => void;
  onOpenTadvinBin?: () => void;
  onOpenProjects?: () => void;
  onOpenStylePicker?: () => void;
  onSwitchMode?: (mode: AppRuntimeMode) => void;
}

type GuideTabId = "start" | "ai" | "timeline" | "shortcuts" | "install" | "updates";

interface GuideEntry {
  name: string;
  where: string;
  desc: string;
  icon: typeof Sparkles;
  accent: string;
  actionLabel?: string;
  onAction?: () => void;
}

const DEFAULT_PUBLIC_ORIGIN =
  "https://ais-pre-aabnvhuvkffmttnhi5puvo-648750211946.us-west2.run.app/";

export function StudioGuideModal({
  open,
  onClose,
  runtimeMode = "online",
  onOpenAiTab,
  onOpenTadvinBin,
  onOpenProjects,
  onOpenStylePicker,
  onSwitchMode,
}: StudioGuideModalProps) {
  const [tab, setTab] = useState<GuideTabId>("start");
  const [query, setQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState<"online" | "offline" | "share" | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (open) {
      markGuideUpdateSeen();
    }
  }, [open]);

  const { onlineUrl, offlineUrl } = useMemo(() => {
    let baseHref = DEFAULT_PUBLIC_ORIGIN;
    try {
      if (
        typeof window !== "undefined" &&
        window.location &&
        /^https?:\/\//i.test(window.location.origin || "")
      ) {
        baseHref = `${window.location.origin}${window.location.pathname || "/"}`;
      }
    } catch {
      baseHref = DEFAULT_PUBLIC_ORIGIN;
    }
    return {
      onlineUrl: buildModeUrl(baseHref, "online"),
      offlineUrl: buildModeUrl(baseHref, "offline"),
    };
  }, []);

  if (!open) return null;

  const copyLink = async (kind: "online" | "offline" | "share", url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback: ignore restricted clipboard API
    }
  };

  const quickSteps = [
    {
      step: "۱",
      title: "ساخت پروژه یا آپلود فایل",
      desc: "در صفحه شروع روی «ویدیوی جدید» بزن و یک یا چند ویدیو، عکس یا صوت انتخاب کن. اگر فایل سنگین باشد مستقیم و بدون هنگ پخش می‌شود.",
    },
    {
      step: "۲",
      title: "انتخاب سبک و ابعاد ویدیو",
      desc: "در ورود به استودیو، سبک دلخواه (پیش‌فرض: رندوم) را انتخاب کن یا رد شو. از نوار بالای پیش‌نمایش ابعاد 16:9، 9:16 یا 1:1 را یک‌کلیکی تغییر بده.",
    },
    {
      step: "۳",
      title: "تنظیم پروکسی مناسب گوشی یا کامپیوتر",
      desc: "روی «پروکسی و گوشی» بزن و یکی از حالت‌های اقتصادی، متوسط، مناسب، قوی، لپ‌تاپ یا PC / Pro را انتخاب کن تا ادیت کاملاً روان بماند.",
    },
    {
      step: "۴",
      title: "ویرایش با هوش مصنوعی (فقط با اجازه تو)",
      desc: "از ستون ابزارها → AI → ویرایش، دستور فارسی بنویس. قبل از حذف هر بخش، لیست برش‌ها با تیک نمایش داده می‌شود تا خودت تأیید کنی.",
    },
    {
      step: "۵",
      title: "ادیت دقیق تایم‌لاین و زیرنویس فارسی",
      desc: "با برش، پرش ±0.1 ثانیه، حذف/کپی، زوم تایم‌لاین و دکمه «زیرنویس‌ها» کلمه‌به‌کلمه متن، تایپ و رنگ را تنظیم کن.",
    },
    {
      step: "۶",
      title: "خروجی نهایی MP4 با کیفیت اصلی",
      desc: "روی دکمه «خروجی» بالا سمت چپ بزن، کیفیت (720p / 1080p / 4K / 8K) را انتخاب کن و ویدیو را مستقیم ذخیره کن.",
    },
  ];

  const aiItems: GuideEntry[] = [
    {
      name: "دستیار تدوین (تب AI → ویرایش)",
      where: "ستون ابزارها → AI → ویرایش → کادر پایین",
      desc: "بگو چه بخش‌هایی حذف یا حفظ شوند، مدت زمان ویدیو چقدر شود، چه تیتر، میم یا افکت صوتی می‌خواهی. حذف‌ها قبل از اعمال تأیید تو را می‌گیرند.",
      icon: Bot,
      accent: "#F59E0B",
      actionLabel: onOpenAiTab ? "باز کردن ویرایش" : undefined,
      onAction: onOpenAiTab
        ? () => {
            onOpenAiTab("ai");
            onClose();
          }
        : undefined,
    },
    {
      name: "سبک‌های فیلمبرداری و کارگردانی",
      where: "ستون ابزارها → AI → ویرایش → سبک‌های فیلمبرداری",
      desc: "۸ سبک آماده (ریلز تند، سینمایی، آموزشی، پادکست، ولاگ، محصول، چالش، POV) همراه با زاویه دوربین، نور، صدا و ارسال مستقیم به پرامپت AI.",
      icon: Film,
      accent: "#FB923C",
    },
    {
      name: "استودیوی موشن‌گرافیک (تب AI → موشن)",
      where: "ستون ابزارها → AI → موشن",
      desc: "تیترهای کینتیک فارسی، زوم ضربه‌ای، نور، ترنزیشن و افکت صوتی آماده شبیه شورتز وایرال می‌سازد.",
      icon: Wand2,
      accent: "#A78BFA",
      actionLabel: onOpenAiTab ? "باز کردن موشن" : undefined,
      onAction: onOpenAiTab
        ? () => {
            onOpenAiTab("motion");
            onClose();
          }
        : undefined,
    },
    {
      name: "سازنده شورتز با ایده و قلاب (تب AI → شورتز)",
      where: "ستون ابزارها → AI → شورتز",
      desc: "موضوع یا ویدیو بده تا شورتز عمودی ۹:۱۶ با قلاب ۳ ثانیه‌ای، کپشن و پیشنهاد تدوین بسازد.",
      icon: Sparkles,
      accent: "#38BDF8",
      actionLabel: onOpenAiTab ? "باز کردن شورتز" : undefined,
      onAction: onOpenAiTab
        ? () => {
            onOpenAiTab("shorts");
            onClose();
          }
        : undefined,
    },
    {
      name: "قلاب و نگه‌داشتن مخاطب (تب AI → قلاب)",
      where: "ستون ابزارها → AI → قلاب",
      desc: "۳ ثانیه اول ویدیو را تحلیل می‌کند و پیشنهادهایی می‌دهد تا بیننده ویدیو را رد نکند.",
      icon: Clapperboard,
      accent: "#F472B6",
      actionLabel: onOpenAiTab ? "باز کردن قلاب" : undefined,
      onAction: onOpenAiTab
        ? () => {
            onOpenAiTab("retention");
            onClose();
          }
        : undefined,
    },
    {
      name: "تدوین‌بین (تحلیل، لینک مرجع و ایده)",
      where: "نوار بالا → دکمه «تدوین‌بین»",
      desc: "تحلیل ویدیوی یوتیوب یا فایل، گرفتن ایده لانگ/شورت و ساخت پرامپت حرفه‌ای. اگر باز نشد، دکمه «پاک‌سازی کش» داخل تدوین‌بین را بزن.",
      icon: ScanSearch,
      accent: "#F43F5E",
      actionLabel: onOpenTadvinBin ? "باز کردن تدوین‌بین" : undefined,
      onAction: onOpenTadvinBin
        ? () => {
            onOpenTadvinBin();
            onClose();
          }
        : undefined,
    },
  ];

  const timelineItems: GuideEntry[] = [
    {
      name: "پرش دقیق فریم‌به‌فریم (-0.1s / +0.1s)",
      where: "نوار ابزار تایم‌لاین کنار دکمه «شروع»",
      desc: "برای قرار دادن نشانگر دقیقاً روی لبه‌ی کلمات یا شروع حرکت، با ±0.1 ثانیه جلو و عقب برو و برش تمیز بزن.",
      icon: Scissors,
      accent: "#F59E0B",
    },
    {
      name: "نمایشگر زنده زمان مفید و حذف‌شده",
      where: "نوار ابزار تایم‌لاین کنار ساعت",
      desc: "لحظه‌ای نشان می‌دهد چقدر از ویدیو نهایی باقی مانده (مفید) و چقدر حذف شده است.",
      icon: Gauge,
      accent: "#34D399",
    },
    {
      name: "زیرنویس هوشمند فارسی روی تایم‌لاین",
      where: "نوار بالای تایم‌لاین → دکمه «زیرنویس‌ها»",
      desc: "ویرایش، حذف یا اضافه کردن هر کلمه، انتخاب سبک تایپ، فونت فارسی محلی، اندازه و رنگ.",
      icon: Subtitles,
      accent: "#38BDF8",
    },
    {
      name: "پاک کردن یکجا بدون هنگ (همراه Undo)",
      where: "نوار بالای تایم‌لاین → دکمه سطل زباله قرمز",
      desc: "تمام بخش‌ها را بدون فریز شدن صفحه یکجا پاک می‌کند و اگر پشیمان شدی با Ctrl+Z یا دکمه «واگرد» برمی‌گردد.",
      icon: Layers,
      accent: "#F43F5E",
    },
    {
      name: "تغییر اندازه پنل تایم‌لاین و تصویر",
      where: "خط کشیدنی بین پیش‌نمایش و تایم‌لاین",
      desc: "با گرفتن و بالا/پایین کشیدن خط جداکننده، فضای بیشتری به تایم‌لاین یا تصویر بده.",
      icon: Type,
      accent: "#A78BFA",
    },
    {
      name: "صدا، میم، پرده سبز، افکت و شناخت افراد",
      where: "ستون ابزارها در کنار تصویر / نوار موبایل",
      desc: "افزودن موسیقی، حذف نویز، افکت‌های صوتی، کروماکی (پرده سبز) و ذخیره پروفایل افراد.",
      icon: Users,
      accent: "#2DD4BF",
    },
    {
      name: "موسیقی و حذف نویز",
      where: "نوار تایم‌لاین → صدا / نویس",
      desc: "افزودن لایه صدای جدید، تنظیم بلندی صدا و کاهش نویز محیط برای ویدیوهای پادکست و آموزشی.",
      icon: Mic,
      accent: "#4ADE80",
    },
  ];

  const shortcuts = [
    { key: "Space", desc: "پخش / توقف ویدیو" },
    { key: "Ctrl + Z", desc: "واگرد (برگشت به مرحله قبل)" },
    { key: "Ctrl + Y", desc: "ازنو (اجرای دوباره)" },
    { key: "← / →", desc: "جابه‌جایی دقیق روی تایم‌لاین" },
    { key: "Home", desc: "پرش سریع به ابتدای ویدیو (00:00)" },
  ];

  const normalizedQuery = query.trim().toLowerCase();
  const filterItems = (items: GuideEntry[]) =>
    !normalizedQuery
      ? items
      : items.filter(
          (item) =>
            item.name.toLowerCase().includes(normalizedQuery) ||
            item.desc.toLowerCase().includes(normalizedQuery) ||
            item.where.toLowerCase().includes(normalizedQuery)
        );

  const visibleAi = filterItems(aiItems);
  const visibleTimeline = filterItems(timelineItems);

  const tabs: Array<{ id: GuideTabId; label: string; icon: typeof Sparkles }> = [
    { id: "start", label: "شروع سریع (۰ تا ۱۰۰)", icon: Sparkles },
    { id: "ai", label: "هوش مصنوعی و تدوین‌بین", icon: Bot },
    { id: "timeline", label: "تایم‌لاین و ادیت دستی", icon: Scissors },
    { id: "shortcuts", label: "میانبرها و نکات طلایی", icon: Keyboard },
    { id: "install", label: "نصب، API و پروکسی", icon: Download },
    { id: "updates", label: "تازه‌ها و ۳ لینک", icon: HelpCircle },
  ];

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="راهنمای کامل صفر تا صد استودیو"
      data-testid="studio-guide-modal"
      className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm"
    >
      <div className="w-full sm:max-w-4xl max-h-[93vh] flex flex-col bg-[#0E0B0A] border border-amber-200/[0.16] rounded-t-3xl sm:rounded-2xl shadow-[0_24px_90px_rgba(0,0,0,0.82)] overflow-hidden text-[#FBF4ED]">
        {/* Header (adapts cleanly to both dark and light themes via data-style-modal-header) */}
        <div
          data-style-modal-header="true"
          className="shrink-0 px-4 sm:px-5 pt-4 pb-3 border-b border-amber-200/[0.1] flex items-start justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span>راهنمای کامل صفر تا صد تدوینگر (نسخه {APP_GUIDE_VERSION})</span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-[#FBF4ED]">
              از آپلود و هوش مصنوعی تا تایم‌لاین، نصب و خروجی MP4
            </h2>
            <p className="text-[11px] text-amber-100/65 leading-5">
              {APP_GUIDE_UPDATED_LABEL}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن راهنما"
            className="w-8 h-8 rounded-lg text-amber-100/65 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs + Quick Search */}
        <div className="shrink-0 px-4 sm:px-5 py-2.5 bg-[#140F0D] border-b border-amber-200/[0.08] space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 timeline-scroll">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`guide-tab-${t.id}`}
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? "bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08]"
                      : "bg-white/[0.05] hover:bg-white/[0.1] text-amber-100/75"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {(tab === "ai" || tab === "timeline" || tab === "shortcuts") && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-amber-200/50 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="guide-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو در راهنما (مثلاً: زیرنویس، قلاب، S24، میانبر، تدوین‌بین...)"
                className="w-full h-8.5 pr-9 pl-8 rounded-xl bg-[#110C0A] border border-amber-200/[0.14] text-xs text-[#FBF4ED] placeholder:text-amber-100/40 focus:outline-none focus:border-amber-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="پاک کردن جستجو"
                  className="w-6 h-6 rounded-md hover:bg-white/10 text-amber-100/60 flex items-center justify-center absolute left-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {tab === "start" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {quickSteps.map((s) => (
                  <div
                    key={s.step}
                    className="rounded-2xl bg-[#150F0D] border border-amber-200/[0.12] p-3 space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-amber-400 text-[#140D08] text-xs font-black flex items-center justify-center shrink-0">
                        {s.step}
                      </span>
                      <h3 className="text-xs font-extrabold text-[#FBF4ED]">{s.title}</h3>
                    </div>
                    <p className="text-[11px] text-amber-100/70 leading-5">{s.desc}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#150F0D] border border-amber-300/25 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-amber-300">
                    دسترسی مستقیم به ابزارهای کلیدی
                  </span>
                  {onSwitchMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchMode(runtimeMode === "offline" ? "online" : "offline");
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-amber-200/20 text-[10.5px] font-bold text-amber-100 cursor-pointer"
                    >
                      {runtimeMode === "offline" ? (
                        <Wifi className="w-3 h-3 text-emerald-300" />
                      ) : (
                        <WifiOff className="w-3 h-3 text-amber-300" />
                      )}
                      <span>{runtimeMode === "offline" ? "سوییچ به آنلاین" : "سوییچ به آفلاین"}</span>
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {onOpenAiTab && (
                    <>
                      <button
                        type="button"
                        data-testid="guide-launch-motion-btn"
                        onClick={() => {
                          onOpenAiTab("motion");
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                      >
                        <Clapperboard className="w-3.5 h-3.5" />
                        وایرال استودیو و سناریو
                      </button>
                      <button
                        type="button"
                        data-testid="guide-launch-shorts-btn"
                        onClick={() => {
                          onOpenAiTab("shorts");
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/35 text-[11px] font-bold text-orange-200 cursor-pointer"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        شورتز ساز ۹:۱۶
                      </button>
                    </>
                  )}
                  {onOpenStylePicker && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenStylePicker();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-sky-500/18 hover:bg-sky-500/28 border border-sky-400/35 text-[11px] font-bold text-sky-200 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      انتخاب سبک پروژه
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-[#150F0D] border border-emerald-400/25 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-extrabold text-emerald-300">
                    آماده شروع یا ادامه پروژه؟
                  </div>
                  <p className="text-[11px] text-amber-100/65">
                    همه پروژه‌ها، متن‌ها و دستورها به‌صورت خودکار روی همین دستگاه ذخیره می‌شوند.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onOpenProjects && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenProjects();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/35 text-[11px] font-bold text-emerald-200 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      پروژه‌ها و تاریخچه
                    </button>
                  )}
                  {onOpenTadvinBin && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenTadvinBin();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-rose-500/18 hover:bg-rose-500/28 border border-rose-400/35 text-[11px] font-bold text-rose-200 cursor-pointer"
                    >
                      <ScanSearch className="w-3.5 h-3.5" />
                      باز کردن تدوین‌بین
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === "ai" && (
            <section className="space-y-2.5">
              <div className="text-[11px] text-amber-100/65">
                هر بخش هوش مصنوعی جای مشخص خودش را دارد؛ روی دکمه‌های پایین بزن تا مستقیم به همان بخش بروی.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleAi.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.name}
                      className="rounded-xl bg-[#150F0D] border border-white/[0.08] p-3 flex flex-col gap-1.5"
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-white/10"
                          style={{ backgroundColor: `${item.accent}1E`, color: item.accent }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#FBF4ED]">{item.name}</div>
                          <div className="text-[10px] text-amber-200/70 mt-0.5">
                            مسیر: {item.where}
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-amber-100/68 leading-5">{item.desc}</p>
                      {item.actionLabel && item.onAction && (
                        <button
                          type="button"
                          onClick={item.onAction}
                          className="mt-0.5 self-start px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-[10.5px] font-bold text-amber-200 cursor-pointer"
                        >
                          {item.actionLabel}
                        </button>
                      )}
                    </div>
                  );
                })}
                {visibleAi.length === 0 && (
                  <p className="col-span-full text-center text-xs text-amber-100/50 py-6">
                    موردی با این عبارت پیدا نشد.
                  </p>
                )}
              </div>
            </section>
          )}

          {tab === "timeline" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleTimeline.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.name}
                      className="rounded-xl bg-[#150F0D] border border-white/[0.08] p-3 flex flex-col gap-1.5"
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border border-white/10"
                          style={{ backgroundColor: `${item.accent}1E`, color: item.accent }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#FBF4ED]">{item.name}</div>
                          <div className="text-[10px] text-amber-200/70 mt-0.5">
                            مسیر: {item.where}
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-amber-100/68 leading-5">{item.desc}</p>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[#150F0D] border border-amber-200/[0.12] p-3.5 space-y-2">
                <h3 className="text-xs font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                  <Keyboard className="w-3.5 h-3.5" />
                  کلیدهای میانبر سریع کامپیوتر
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {shortcuts.map((sc) => (
                    <div
                      key={sc.key}
                      className="rounded-lg bg-[#110C0A] border border-white/[0.08] p-2 text-center space-y-1"
                    >
                      <div
                        dir="ltr"
                        className="text-[10.5px] font-mono-num font-bold text-amber-300"
                      >
                        {sc.key}
                      </div>
                      <div className="text-[10px] text-amber-100/65">{sc.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "install" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#150F0D] border border-amber-200/[0.12] p-3 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                    <Smartphone className="w-4 h-4" />
                    نصب اندروید
                  </div>
                  <p className="text-[11px] text-amber-100/70 leading-5">
                    لینک آنلاین را در Chrome باز کن، منوی سه‌نقطه → <strong>«نصب برنامه»</strong> یا{" "}
                    <strong>«افزودن به صفحه اصلی»</strong> را بزن.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#150F0D] border border-amber-200/[0.12] p-3 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                    <Smartphone className="w-4 h-4" />
                    نصب آیفون / آیپد
                  </div>
                  <p className="text-[11px] text-amber-100/70 leading-5">
                    در Safari دکمه <strong>Share</strong> را بزن و{" "}
                    <strong>Add to Home Screen</strong> را انتخاب کن تا تمام‌صفحه اجرا شود.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#150F0D] border border-amber-200/[0.12] p-3 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                    <Laptop className="w-4 h-4" />
                    کامپیوتر و لپ‌تاپ
                  </div>
                  <p className="text-[11px] text-amber-100/70 leading-5">
                    در Chrome یا Edge آیکون نصب داخل نوار آدرس را بزن و داخل استودیو روی{" "}
                    <strong>«لپ‌تاپ»</strong> یا <strong>«PC / Pro»</strong> تنظیم کن.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 p-3 flex items-start gap-2.5 text-[11px] leading-5 text-emerald-100">
                <Wifi className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block mb-0.5">رفع خطای API هوش مصنوعی در حالت نصب‌شده</strong>
                  در نسخه جدید، برنامه حتی اگر به‌صورت PWA یا APK نصب شده باشد، مستقیم به سرور
                  آنلاین هوش مصنوعی متصل می‌شود و هنگام قطع اینترنت یا محدودیت، بدون هنگ به موتور
                  آفلاین محلی سوئیچ می‌کند.
                </div>
              </div>

              <div className="rounded-2xl bg-[#150F0D] border border-rose-400/25 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-rose-300">
                    اگر تدوین‌بین یا صفحه‌ای به خاطر کش قدیمی باز نشد
                  </div>
                  <p className="text-[11px] text-amber-100/65">
                    این دکمه فقط کش موقت برنامه را پاک می‌کند؛ پروژه‌ها، ویدیوها و خزانه شما کاملاً
                    سالم می‌مانند.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="guide-clear-cache-btn"
                  disabled={clearing}
                  onClick={() => {
                    setClearing(true);
                    void clearAppCachesAndReload();
                  }}
                  className="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-[11px] font-bold text-rose-200 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${clearing ? "animate-spin" : ""}`} />
                  {clearing ? "در حال پاک‌سازی..." : "پاک‌سازی کش و بازگشایی"}
                </button>
              </div>
            </div>
          )}

          {tab === "shortcuts" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#150F0D] border border-amber-200/[0.12] p-3.5 space-y-2.5">
                <h3 className="text-[13px] font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                  <Keyboard className="w-4 h-4" />
                  <span>کلیدهای میانبر کیبورد (دسکتاپ و لپ‌تاپ)</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {GUIDE_SHORTCUTS.filter(
                    (sc) =>
                      !normalizedQuery ||
                      sc.label.toLowerCase().includes(normalizedQuery) ||
                      sc.keys.toLowerCase().includes(normalizedQuery)
                  ).map((sc) => (
                    <div
                      key={sc.keys}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#110C0A] border border-amber-200/[0.09] px-3 py-2"
                    >
                      <span className="text-[11px] text-amber-50/90">{sc.label}</span>
                      <kbd
                        dir="ltr"
                        className="font-mono-num shrink-0 px-2 py-0.5 rounded bg-amber-400/15 border border-amber-300/30 text-[10.5px] font-bold text-amber-200"
                      >
                        {sc.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#150F0D] border border-emerald-400/25 p-3.5 space-y-2.5">
                <h3 className="text-[13px] font-extrabold text-emerald-300 inline-flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>نکات طلایی تدوین، S24 Ultra و خروجی سریع</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {GUIDE_QUICK_TIPS.filter(
                    (tip) =>
                      !normalizedQuery ||
                      tip.title.toLowerCase().includes(normalizedQuery) ||
                      tip.desc.toLowerCase().includes(normalizedQuery) ||
                      tip.keywords.some((k) => k.toLowerCase().includes(normalizedQuery))
                  ).map((tip) => (
                    <div
                      key={tip.id}
                      className="rounded-xl bg-[#110C0A] border border-amber-200/[0.1] p-2.5 space-y-1"
                    >
                      <div className="text-[11.5px] font-bold text-[#FBF4ED]">{tip.title}</div>
                      <p className="text-[10.5px] text-amber-100/65 leading-4.5">{tip.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "updates" && (
            <div className="space-y-4">
              <section
                data-testid="guide-changelog-section"
                className="rounded-2xl bg-gradient-to-l from-amber-500/[0.12] to-[#150F0D] border border-amber-400/30 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>تازه‌های این آپدیت</span>
                  </h3>
                  <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 font-bold">
                    v{APP_GUIDE_VERSION}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {APP_LATEST_UPDATES.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#110C0A]/90 border border-amber-200/[0.1] p-2.5 space-y-1"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-[#140D08]">
                          {item.badge}
                        </span>
                        <span className="text-[11px] font-bold text-[#FBF4ED]">{item.title}</span>
                      </div>
                      <p className="text-[10.5px] text-amber-100/65 leading-4.5">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl bg-[#150F0D] border border-sky-400/25 p-3.5 space-y-2.5">
                <h3 className="text-[13px] font-extrabold text-sky-300 inline-flex items-center gap-1.5">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>لینک نسخه اصلی آنلاین و بکاپ آفلاین</span>
                </h3>
                <p className="text-[10.5px] text-amber-100/65 leading-4.5">
                  حالت فعلی:{" "}
                  <strong className="text-amber-200">
                    {runtimeMode === "offline"
                      ? "بکاپ آفلاین (موتور AI محلی)"
                      : "نسخه اصلی آنلاین"}
                  </strong>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="rounded-xl bg-[#110C0A] border border-emerald-400/25 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-300">
                        ۱. آنلاین اصلی
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyLink("online", onlineUrl)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/18 text-emerald-200 text-[10px] font-bold cursor-pointer"
                      >
                        {copiedKey === "online" ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedKey === "online" ? "کپی شد" : "کپی"}
                      </button>
                    </div>
                    <div dir="ltr" className="text-[10px] font-mono-num text-amber-100/65 truncate">
                      {onlineUrl}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#110C0A] border border-amber-400/30 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-amber-300">
                        ۲. آفلاین بکاپ
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyLink("offline", offlineUrl)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/18 text-amber-200 text-[10px] font-bold cursor-pointer"
                      >
                        {copiedKey === "offline" ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedKey === "offline" ? "کپی شد" : "کپی"}
                      </button>
                    </div>
                    <div dir="ltr" className="text-[10px] font-mono-num text-amber-100/65 truncate">
                      {offlineUrl}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#110C0A] border border-sky-400/30 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-sky-300">
                        ۳. اشتراک با دوستان
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyLink("share", onlineUrl)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/18 text-sky-200 text-[10px] font-bold cursor-pointer"
                      >
                        {copiedKey === "share" ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedKey === "share" ? "کپی شد" : "کپی"}
                      </button>
                    </div>
                    <div dir="ltr" className="text-[10px] font-mono-num text-amber-100/65 truncate">
                      {onlineUrl}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-amber-200/[0.1] bg-[#130E0C] flex items-center justify-between gap-2">
          <span className="text-[10.5px] text-amber-100/55 hidden sm:inline">
            همه بخش‌ها با تم روشن و تیره و موبایل سازگار هستند.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] text-xs font-black cursor-pointer mr-auto"
          >
            متوجه شدم، ادامه بده
          </button>
        </div>
      </div>
    </div>
  );
}
