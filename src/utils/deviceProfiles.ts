import type {
  ExportResolution,
  PerformanceProfile,
  ProxyQuality,
  ProxyResolution,
} from "../types/editor";

export type DeviceFamilyId = "note14" | "s24_ultra";

export interface DeviceFamilyMeta {
  id: DeviceFamilyId;
  label: string;
  shortLabel: string;
  specsSummary: string;
  storageNote: string;
  osNote: string;
}

export interface DeviceProfileMeta {
  id: PerformanceProfile;
  family: DeviceFamilyId;
  label: string;
  shortLabel: string;
  description: string;
  previewScale: number;
  recommendedProxyResolution: ProxyResolution;
  recommendedProxyQuality: ProxyQuality;
  autoRecommendProxyFor8k: boolean;
  defaultExportResolution: ExportResolution;
  thermalTip: string;
}

export const DEVICE_FAMILIES: Record<DeviceFamilyId, DeviceFamilyMeta> = {
  note14: {
    id: "note14",
    label: "شیائومی ردمی نوت ۱۴",
    shortLabel: "نوت ۱۴",
    specsSummary: "۸GB رم · بهینه برای ۱۰۸۰p و ۴K سبک",
    storageNote: "مناسب فایل‌های استاندارد با پروکسی ۴۸۰p یا ۵۴۰p برای جلوگیری از لگ و داغ شدن.",
    osNote: "اندروید / هایپر‌اواس",
  },
  s24_ultra: {
    id: "s24_ultra",
    label: "سامسونگ گلکسی S24 اولترا",
    shortLabel: "S24 اولترا",
    specsSummary: "۸GB رم · ۲۵۶GB حافظه · فیلمبرداری و رندر 8K",
    storageNote:
      "با ۲۵۶ گیگابایت حافظه، قبل از رندر 8K بهتر است حداقل ۳۰ تا ۵۰ گیگابایت فضای خالی داشته باشید و برای کش پروکسی از ۷۲۰p یا ۱۰۸۰p استفاده کنید.",
    osNote: "اندروید ۱۶ · One UI 9",
  },
};

export const DEVICE_PROFILE_META: Record<PerformanceProfile, DeviceProfileMeta> = {
  lite: {
    id: "lite",
    family: "note14",
    label: "سبک (کمترین لگ)",
    shortLabel: "سبک",
    description: "وضوح پیش‌نمایش ۵۰٪ · بدون افت کیفیت خروجی نهایی",
    previewScale: 0.5,
    recommendedProxyResolution: "360p",
    recommendedProxyQuality: "fast",
    autoRecommendProxyFor8k: true,
    defaultExportResolution: "1080p",
    thermalTip: "بهترین انتخاب برای پروژه‌های طولانی، گرمای هوا یا هم‌زمانی چند لایه.",
  },
  balanced: {
    id: "balanced",
    family: "note14",
    label: "متعادل (نوت ۱۴)",
    shortLabel: "متعادل",
    description: "وضوح پیش‌نمایش ۶۷٪ · تعادل روان بودن و شفافیت",
    previewScale: 0.67,
    recommendedProxyResolution: "480p",
    recommendedProxyQuality: "balanced",
    autoRecommendProxyFor8k: true,
    defaultExportResolution: "1080p",
    thermalTip: "پیش‌فرض پایدار برای شیائومی ردمی نوت ۱۴ با رم ۸ گیگابایت.",
  },
  high: {
    id: "high",
    family: "note14",
    label: "کیفیت بالا (نوت ۱۴)",
    shortLabel: "بالا",
    description: "وضوح پیش‌نمایش ۱۰۰٪ · جزئیات کامل روی صفحه",
    previewScale: 1,
    recommendedProxyResolution: "720p",
    recommendedProxyQuality: "sharp",
    autoRecommendProxyFor8k: true,
    defaultExportResolution: "4k",
    thermalTip: "در صورت طولانی شدن ادیت، برای جلوگیری از داغی به حالت متعادل برگردید.",
  },
  s24_eco: {
    id: "s24_eco",
    family: "s24_ultra",
    label: "اقتصادی / خنک (S24 اولترا)",
    shortLabel: "اقتصادی",
    description: "پیش‌نمایش ۵۸٪ + پروکسی سبک ۷۲۰p برای کنترل حرارت و باتری",
    previewScale: 0.58,
    recommendedProxyResolution: "720p",
    recommendedProxyQuality: "fast",
    autoRecommendProxyFor8k: true,
    defaultExportResolution: "4k",
    thermalTip: "ایده‌آل برای تدوین طولانی فایل‌های 8K بدون داغ شدن گوشی و حفظ رم ۸ گیگ.",
  },
  s24_balanced: {
    id: "s24_balanced",
    family: "s24_ultra",
    label: "متعادل پروکسی 8K (S24 اولترا)",
    shortLabel: "پروکسی 8K",
    description: "پیش‌نمایش ۷۸٪ + پروکسی ۱۰۸۰p حین ادیت و رندر اصلی 8K",
    previewScale: 0.78,
    recommendedProxyResolution: "1080p",
    recommendedProxyQuality: "balanced",
    autoRecommendProxyFor8k: true,
    defaultExportResolution: "8k",
    thermalTip: "پیشنهادی برای S24 اولترا (اندروید ۱۶ / One UI 9): ادیت روان با پروکسی و خروجی کامل 8K.",
  },
  s24_ultra_8k: {
    id: "s24_ultra_8k",
    family: "s24_ultra",
    label: "حداکثر دقت و رندر 8K (S24 اولترا)",
    shortLabel: "رندر 8K",
    description: "پیش‌نمایش ۱۰۰٪ + اولویت کامل کیفیت و خروجی سخت‌افزاری 8K",
    previewScale: 1,
    recommendedProxyResolution: "1080p",
    recommendedProxyQuality: "sharp",
    autoRecommendProxyFor8k: true,
    defaultExportResolution: "8k",
    thermalTip:
      "مناسب بررسی دقیق فریم‌ها و رنگ و خروجی 8K؛ در صورت پر شدن حافظه ۲۵۶GB پروکسی‌ها را پاک‌سازی کنید.",
  },
};

export const ALL_PERFORMANCE_PROFILES = Object.keys(DEVICE_PROFILE_META) as PerformanceProfile[];

export function isValidPerformanceProfile(value: unknown): value is PerformanceProfile {
  return typeof value === "string" && value in DEVICE_PROFILE_META;
}

export function isS24Profile(profile: PerformanceProfile): boolean {
  return DEVICE_PROFILE_META[profile].family === "s24_ultra";
}

export function getDeviceFamily(profile: PerformanceProfile): DeviceFamilyId {
  return DEVICE_PROFILE_META[profile].family;
}

export function getProfilesForFamily(family: DeviceFamilyId): DeviceProfileMeta[] {
  return ALL_PERFORMANCE_PROFILES.map((id) => DEVICE_PROFILE_META[id]).filter(
    (meta) => meta.family === family
  );
}

export function getProfileMeta(profile: PerformanceProfile): DeviceProfileMeta {
  return DEVICE_PROFILE_META[profile] ?? DEVICE_PROFILE_META.balanced;
}

export function getPreviewCanvasScale(profile: PerformanceProfile): number {
  return getProfileMeta(profile).previewScale;
}

export function detectSuggestedDeviceProfile(userAgent: string): PerformanceProfile {
  const ua = (userAgent || "").toLowerCase();
  if (/sm-s928|s24\s*ultra|sm-s926|sm-s921/.test(ua)) {
    return "s24_balanced";
  }
  if (/redmi\s*note\s*14|2411|2409/.test(ua)) {
    return "balanced";
  }
  if (/android/.test(ua)) {
    return "balanced";
  }
  return "high";
}

export function is8kSource(width = 0, height = 0): boolean {
  const longSide = Math.max(width, height);
  return longSide >= 7000;
}

export function getRecommended8kWorkflowTip(params: {
  sourceWidth?: number;
  sourceHeight?: number;
  profile: PerformanceProfile;
  freeBytes?: number | null;
}): string | null {
  const { sourceWidth = 0, sourceHeight = 0, profile, freeBytes = null } = params;
  const meta = getProfileMeta(profile);
  const srcIs8k = is8kSource(sourceWidth, sourceHeight);
  const lowFreeSpace = freeBytes !== null && freeBytes < 25 * 1024 * 1024 * 1024;

  if (srcIs8k && lowFreeSpace) {
    return "ویدیوی 8K شناسایی شد و فضای خالی کمتر از ۲۵ گیگابایت است؛ حتماً پروکسی سبک بسازید و بعد از خروجی فایل‌های موقت پروکسی را پاک کنید.";
  }
  if (srcIs8k) {
    return `ویدیوی 8K شناسایی شد! برای تدوین بدون لگ روی رم ۸ گیگ، پروکسی ${meta.recommendedProxyResolution} را فعال کنید؛ خروجی نهایی همچنان از فایل اصلی 8K رندر می‌شود.`;
  }
  if (isS24Profile(profile) && lowFreeSpace) {
    return "فضای خالی دستگاه کمتر از ۲۵ گیگابایت است؛ در S24 اولترا ۲۵۶GB برای رندر بدون خطای 8K بهتر است کش اضافی و پروکسی‌های قدیمی را پاک کنید.";
  }
  return null;
}

export function estimateRecommendedStorageNote(
  freeBytes: number | null | undefined,
  profile: PerformanceProfile
): { status: "ok" | "warn" | "unknown"; message: string } {
  if (freeBytes === null || freeBytes === undefined || !Number.isFinite(freeBytes)) {
    return {
      status: "unknown",
      message: DEVICE_FAMILIES[getDeviceFamily(profile)].storageNote,
    };
  }
  const freeGb = freeBytes / (1024 * 1024 * 1024);
  if (isS24Profile(profile) && freeGb < 25) {
    return {
      status: "warn",
      message: `فضای آزاد فعلی حدود ${freeGb.toFixed(1)} GB است؛ برای رندر مطمئن 8K حداقل ۲۵ تا ۴۰ GB خالی پیشنهاد می‌شود.`,
    };
  }
  if (freeGb < 8) {
    return {
      status: "warn",
      message: `فضای آزاد فعلی حدود ${freeGb.toFixed(1)} GB است؛ بهتر است پروکسی پروژه‌های قدیمی را پاک‌سازی کنید.`,
    };
  }
  return {
    status: "ok",
    message: `فضای آزاد فعلی حدود ${freeGb.toFixed(1)} GB است و برای ادیت با پروکسی وضعیت مناسبی دارد.`,
  };
}
