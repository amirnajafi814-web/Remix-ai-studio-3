export type AppRuntimeMode = "online" | "offline";

/**
 * Resolves whether the app was launched in its primary Online mode (default)
 * or the dedicated Offline Emergency Backup mode (`?mode=offline` / `?offline=1`).
 */
export function resolveAppRuntimeMode(search: string): AppRuntimeMode {
  try {
    const params = new URLSearchParams(search || "");
    const mode = (params.get("mode") || "").trim().toLowerCase();
    const offlineFlag = (params.get("offline") || "").trim().toLowerCase();
    if (mode === "offline" || offlineFlag === "1" || offlineFlag === "true") {
      return "offline";
    }
    return "online";
  } catch {
    return "online";
  }
}

export function buildModeUrl(originAndPath: string, mode: AppRuntimeMode): string {
  try {
    const url = new URL(originAndPath, "https://example.invalid");
    url.searchParams.delete("offline");
    if (mode === "offline") {
      url.searchParams.set("mode", "offline");
    } else {
      url.searchParams.delete("mode");
    }
    const qs = url.searchParams.toString();
    if (/^https?:\/\//i.test(originAndPath)) {
      return `${url.origin}${url.pathname}${qs ? `?${qs}` : ""}`;
    }
    return `${url.pathname}${qs ? `?${qs}` : ""}`;
  } catch {
    return mode === "offline" ? "/?mode=offline" : "/";
  }
}

export function getModeBadgeMeta(mode: AppRuntimeMode): {
  label: string;
  shortLabel: string;
  description: string;
} {
  if (mode === "offline") {
    return {
      label: "نسخه بکاپ آفلاین (هوش مصنوعی محلی فعال)",
      shortLabel: "بکاپ آفلاین",
      description:
        "این نسخه حتی بدون اینترنت کار می‌کند و تمام دستورهای تدوین، شورتز، موشن و زیرنویس با موتور هوش مصنوعی محلی روی دستگاه اجرا می‌شوند.",
    };
  }
  return {
    label: "نسخه اصلی آنلاین (هوش مصنوعی کامل + همگام‌سازی ابری)",
    shortLabel: "نسخه آنلاین",
    description:
      "نسخه اصلی با تمام مدل‌های هوشمند ابری، تحلیل ویدیو و ذخیره همگام ابری؛ اگر اینترنت قطع شود، به‌طور خودکار به موتور محلی سوئیچ می‌کند.",
  };
}
