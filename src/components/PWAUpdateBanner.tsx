import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

export function PWAUpdateBanner() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const onReady = () => setUpdateReady(true);
    window.addEventListener("tadvingar:sw-update-ready", onReady);
    return () => {
      window.removeEventListener("tadvingar:sw-update-ready", onReady);
    };
  }, []);

  if (!updateReady) return null;

  const handleApplyUpdate = async () => {
    try {
      const fn = (window as unknown as { __tadvingarApplySwUpdate?: () => Promise<void> })
        .__tadvingarApplySwUpdate;
      if (fn) {
        await fn();
        return;
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cleanup failures
    }
    window.location.reload();
  };

  return (
    <div
      dir="rtl"
      role="status"
      data-testid="pwa-update-banner"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-1.5rem)] max-w-md rounded-xl bg-[#1A120E]/95 border border-amber-400/50 shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-[#FBF4ED]"
    >
      <div className="min-w-0 text-[11.5px] leading-5">
        <strong className="text-amber-300 font-bold">نسخه جدید تدوینگر آماده است!</strong>
        <p className="text-[10.5px] text-amber-100/70">
          برای دریافت تغییرات تازه و رفع باگ‌ها به‌روزرسانی کنید.
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => void handleApplyUpdate()}
          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-gradient-to-l from-amber-400 to-orange-500 text-[#140D08] text-[11px] font-black cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          به‌روزرسانی
        </button>
        <button
          type="button"
          aria-label="بستن اعلان نسخه جدید"
          onClick={() => setUpdateReady(false)}
          className="w-7 h-7 rounded-lg text-amber-100/60 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
