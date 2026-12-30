import { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  compact?: boolean;
  showGuideWhenUnavailable?: boolean;
  variant?: "dark" | "glass";
}

export function PWAInstallButton({
  compact = false,
  showGuideWhenUnavailable = false,
  variant = "dark",
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const canShowDirect = isInstallable;
  const canShowGuide = isIOS || (showGuideWhenUnavailable && !isInstallable);

  if (!canShowDirect && !canShowGuide) {
    return null;
  }

  const baseClass =
    variant === "glass"
      ? compact
        ? "inline-flex items-center justify-center gap-1 h-9 w-9 sm:w-auto sm:px-3 text-xs font-bold text-[#140D08] bg-gradient-to-l from-amber-300 to-orange-400 hover:from-amber-200 hover:to-orange-300 border border-amber-200/50 backdrop-blur-md rounded-full whitespace-nowrap shrink-0 cursor-pointer shadow-sm transition-colors"
        : "inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold text-[#140D08] bg-gradient-to-l from-amber-300 to-orange-400 hover:from-amber-200 hover:to-orange-300 border border-amber-200/50 backdrop-blur-md rounded-full whitespace-nowrap shrink-0 cursor-pointer shadow-sm transition-colors"
      : compact
        ? "inline-flex items-center gap-1 p-2 text-xs font-medium text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        : "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 rounded-lg whitespace-nowrap shrink-0 cursor-pointer";

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        aria-label={canShowDirect ? "نصب برنامه" : "راهنمای نصب برنامه"}
        onClick={() => {
          if (canShowDirect) {
            void install();
          } else {
            setShowGuide(true);
          }
        }}
        title="نصب برنامه روی گوشی یا کامپیوتر"
        className={baseClass}
      >
        {canShowDirect ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        {compact ? (
          variant === "glass" ? (
            <span className="hidden sm:inline">{canShowDirect ? "نصب برنامه" : "نصب اپ"}</span>
          ) : null
        ) : (
          <span>{canShowDirect ? "نصب برنامه" : "نصب روی گوشی"}</span>
        )}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="راهنمای نصب برنامه روی گوشی"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#1A1310] border border-amber-200/[0.15] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#FBF4ED]">
                نصب «تدوینگر» روی گوشی (PWA / APK)
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <p className="text-xs leading-6 text-slate-300">
                ۱. در مرورگر Safari روی دکمه <strong>Share</strong> بزنید.
                <br />
                ۲. گزینه <strong>Add to Home Screen</strong> را انتخاب کنید تا
                برنامه به‌صورت تمام‌صفحه نصب شود.
              </p>
            ) : (
              <div className="text-xs leading-6 text-slate-300 space-y-2">
                <p>
                  <strong>نصب مستقیم در اندروید (مثل ردمی نوت ۱۴):</strong> در
                  مرورگر Chrome منوی سه‌نقطه بالا را بزنید و گزینه{" "}
                  <strong>«افزودن به صفحه اصلی» یا «نصب برنامه»</strong> را
                  انتخاب کنید. برنامه آفلاین کار می‌کند.
                </p>
                {isAndroid ? null : (
                  <p className="text-slate-400 text-[11px]">
                    برای تبدیل این وب‌اپ به فایل مستقل APK می‌توانید آدرس نسخه
                    منتشرشده را در ابزارهایی مثل <strong>PWABuilder</strong> یا{" "}
                    <strong>Bubblewrap</strong> وارد کنید.
                  </p>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-bold bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] rounded-lg cursor-pointer"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}
