import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import type {
  PerformanceProfile,
  ProxyMediaRecord,
  ProxyQuality,
  ProxyResolution,
  ProxySettings,
} from "../types/editor";
import { getRecommended8kWorkflowTip } from "../utils/deviceProfiles";
import { formatBytes } from "../utils/exportPlanner";
import {
  estimateProxySizeBytes,
  getMemoryHealthSnapshot,
} from "../utils/multitrackOps";

interface ProxyPanelProps {
  sourceName: string;
  sourceSizeBytes: number;
  sourceDurationSec: number;
  sourceWidth?: number;
  sourceHeight?: number;
  isDemoMode: boolean;
  proxySettings: ProxySettings;
  proxyRecords: ProxyMediaRecord[];
  proxyGenerating: boolean;
  proxyDiskBytes: number;
  activeDecoderCount: number;
  onChangeSettings: (patch: Partial<ProxySettings>) => void;
  onGenerateMainProxy: () => void;
  onCancelProxy: () => void;
  onDeleteProxy: (mediaId: string) => void;
  onClearAllProxies: () => void;
  onRelinkOriginal: () => void;
  performanceProfile?: PerformanceProfile;
  freeBytes?: number | null;
}

const STATUS_LABELS: Record<ProxyMediaRecord["status"], string> = {
  none: "ساخته نشده",
  queued: "در صف",
  generating: "در حال ساخت",
  ready: "آماده استفاده",
  interrupted: "متوقف/ناقص",
  unsupported: "پیش‌نمایش زنده جایگزین",
  error: "خطا",
};

export function ProxyPanel({
  sourceName,
  sourceSizeBytes,
  sourceDurationSec,
  sourceWidth,
  sourceHeight,
  isDemoMode,
  proxySettings,
  proxyRecords,
  proxyGenerating,
  proxyDiskBytes,
  activeDecoderCount,
  onChangeSettings,
  onGenerateMainProxy,
  onCancelProxy,
  onDeleteProxy,
  onClearAllProxies,
  onRelinkOriginal,
  performanceProfile = "balanced",
  freeBytes = null,
}: ProxyPanelProps) {
  const mem = getMemoryHealthSnapshot();
  const estProxyBytes = estimateProxySizeBytes(
    sourceDurationSec,
    proxySettings.resolution,
    proxySettings.quality
  );
  const mainProxy = proxyRecords.find((r) => r.sourceKind === "main_video");
  const workflow8kTip = getRecommended8kWorkflowTip({
    sourceWidth,
    sourceHeight,
    profile: performanceProfile,
    freeBytes,
  });

  return (
    <div className="p-3 rounded-xl bg-[#140F0D] border border-amber-200/[0.1] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
          <Layers className="w-3.5 h-3.5 text-amber-400" />
          سیستم پروکسی و فایل‌های سنگین (۳۰GB+)
        </div>
        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={proxySettings.enabled}
            onChange={(e) => onChangeSettings({ enabled: e.target.checked })}
            className="accent-amber-500"
          />
          پخش با پروکسی
        </label>
      </div>

      {/* Original preservation guarantee */}
      <div className="flex items-start gap-2 p-2 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[10px] text-emerald-200 leading-5">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
        <span>
          فایل اصلی بدون کپی اضافه یا افت کیفیت حفظ می‌شود. خروجی نهایی MP4 همیشه از روی فایل اصلی رندر خواهد شد.
        </span>
      </div>

      {workflow8kTip && (
        <div
          data-testid="proxy-8k-tip"
          className="flex items-start gap-2 p-2.5 rounded-md bg-amber-500/12 border border-amber-400/35 text-[10.5px] text-amber-100 leading-5"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
          <span>{workflow8kTip}</span>
        </div>
      )}

      {/* Resolution & quality config */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="space-y-1">
          <label className="block text-amber-100/70">وضوح پروکسی</label>
          <select
            aria-label="وضوح پروکسی"
            value={proxySettings.resolution}
            onChange={(e) =>
              onChangeSettings({ resolution: e.target.value as ProxyResolution })
            }
            className="w-full px-2 py-1.5 rounded bg-[#1A1310] border border-amber-200/[0.12] text-[#FBF4ED]"
          >
            <option value="360p">360p (فوق‌سبک موبایل)</option>
            <option value="480p">480p (پیشنهادی نوت ۱۴)</option>
            <option value="540p">540p (متعادل)</option>
            <option value="720p">720p (واضح / S24 خنک)</option>
            <option value="1080p">1080p (مخصوص فایل 8K / S24 Ultra)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="block text-slate-400">کیفیت پروکسی</label>
          <select
            aria-label="کیفیت پروکسی"
            value={proxySettings.quality}
            onChange={(e) =>
              onChangeSettings({ quality: e.target.value as ProxyQuality })
            }
            className="w-full px-2 py-1.5 rounded bg-[#171B24] border border-white/10 text-slate-100"
          >
            <option value="fast">سریع و کم‌حجم</option>
            <option value="balanced">متعادل</option>
            <option value="sharp">شفاف‌تر</option>
          </select>
        </div>
      </div>

      {/* Current main source summary + Generate / Relink */}
      <div className="p-2.5 rounded-md bg-[#141822] border border-white/[0.06] space-y-2 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-semibold text-slate-100 truncate">
              {sourceName}
            </div>
            <div className="text-[10px] text-slate-400">
              {isDemoMode ? (
                "ویدیوی نمونه"
              ) : (
                <span dir="ltr" className="font-mono-num inline-block">
                  {formatBytes(sourceSizeBytes)}
                </span>
              )}
              {sourceWidth && sourceHeight ? (
                <>
                  {" · "}
                  <span dir="ltr" className="font-mono-num inline-block">
                    {`${sourceWidth}×${sourceHeight}`}
                  </span>
                </>
              ) : null}
              {" · تخمین پروکسی: "}
              <span dir="ltr" className="font-mono-num inline-block">
                {formatBytes(estProxyBytes)}
              </span>
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${
              mainProxy?.status === "ready"
                ? "bg-emerald-500/20 text-emerald-300"
                : mainProxy?.status === "generating"
                ? "bg-amber-500/20 text-amber-300"
                : mainProxy?.status === "interrupted" || mainProxy?.status === "error"
                ? "bg-red-500/20 text-red-300"
                : "bg-white/[0.06] text-slate-300"
            }`}
          >
            {mainProxy ? STATUS_LABELS[mainProxy.status] : "آماده ساخت"}
          </span>
        </div>

        {mainProxy?.status === "generating" && (
          <div className="space-y-1">
            <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                style={{ width: `${Math.max(3, mainProxy.progress)}%` }}
                className="h-full bg-amber-500 transition-all"
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-amber-200">
              <span className="inline-flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                {mainProxy.message || "در حال ساخت جریانی پروکسی..."}
              </span>
              <span className="font-mono-num">{mainProxy.progress}%</span>
            </div>
          </div>
        )}

        {mainProxy?.message && mainProxy.status !== "generating" && (
          <div
            className={`text-[10px] leading-5 flex items-start gap-1.5 ${
              mainProxy.status === "ready"
                ? "text-emerald-300"
                : mainProxy.status === "unsupported"
                ? "text-sky-300"
                : "text-amber-300"
            }`}
          >
            {mainProxy.status === "ready" ? (
              <CheckCircle2 className="w-3 h-3 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
            )}
            <span>{mainProxy.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {!proxyGenerating ? (
            <button
              type="button"
              onClick={onGenerateMainProxy}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-md cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              {mainProxy?.status === "ready" ? "بازسازی پروکسی" : "ساخت پروکسی پس‌زمینه"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancelProxy}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 rounded-md cursor-pointer"
            >
              <XCircle className="w-3 h-3" />
              توقف امن پروکسی
            </button>
          )}

          <button
            type="button"
            onClick={onRelinkOriginal}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 rounded-md cursor-pointer"
          >
            اتصال مجدد فایل اصلی
          </button>

          {mainProxy?.proxyOpfsKey && (
            <button
              type="button"
              onClick={() => onDeleteProxy(mainProxy.mediaId)}
              aria-label="حذف پروکسی ویدیوی اصلی"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] text-red-300 hover:bg-red-500/15 rounded-md cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              حذف پروکسی
            </button>
          )}
        </div>
      </div>

      {/* Proxy cache storage + Android 8GB RAM monitor */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
        <div className="p-2 rounded bg-[#141822] border border-white/[0.05] space-y-1">
          <div className="flex items-center justify-between text-slate-300">
            <span className="inline-flex items-center gap-1">
              <HardDrive className="w-3 h-3 text-amber-400" />
              کش پروکسی OPFS
            </span>
            <span dir="ltr" className="font-mono-num text-slate-100 inline-block">
              {formatBytes(proxyDiskBytes)}
            </span>
          </div>
          <button
            type="button"
            disabled={proxyDiskBytes <= 0 || proxyGenerating}
            onClick={onClearAllProxies}
            className="text-red-300 hover:text-red-200 disabled:opacity-40 cursor-pointer"
          >
            پاک‌سازی همه پروکسی‌ها
          </button>
        </div>

        <div className="p-2 rounded bg-[#141822] border border-white/[0.05] space-y-1">
          <div className="flex items-center justify-between text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Cpu className="w-3 h-3 text-amber-400" />
              وضعیت رم دستگاه
            </span>
            <span
              dir="ltr"
              className={`font-mono-num inline-block ${
                mem.level === "high"
                  ? "text-red-300"
                  : mem.level === "caution"
                  ? "text-amber-300"
                  : "text-emerald-300"
              }`}
            >
              {mem.jsHeapUsedMB !== null
                ? `${mem.jsHeapUsedMB} MB`
                : mem.deviceMemoryGB
                ? `${mem.deviceMemoryGB} GB RAM`
                : "پایدار"}
            </span>
          </div>
          <div className="text-slate-400 leading-4">
            دیکودر فعال (Lazy): {activeDecoderCount}/{mem.recommendedMaxDecoders}
          </div>
        </div>
      </div>
    </div>
  );
}
