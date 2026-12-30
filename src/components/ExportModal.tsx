import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Film,
  Gauge,
  HardDrive,
  Loader2,
  Scale,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import type {
  AspectRatio,
  ExportCapabilities,
  ExportCodec,
  ExportFormat,
  ExportFps,
  ExportMode,
  ExportProgressInfo,
  ExportQuality,
  ExportResolution,
  ExportResultInfo,
  ExportSettings,
  ExportTargetSizeGb,
  PerformanceProfile,
} from "../types/editor";
import { getProfileMeta, is8kSource, isS24Profile } from "../utils/deviceProfiles";
import {
  AUDIO_BITRATE_OPTIONS_KBPS,
  TARGET_SIZE_OPTIONS_GB,
  computeOutputDimensions,
  formatBytes,
  formatEta,
  getRecommendedVideoBitrate,
  resolveEffectiveExportBitrates,
  validateStorageForExport,
} from "../utils/exportPlanner";
import { formatTimecode } from "../utils/time";

interface ExportModalProps {
  open: boolean;
  aspectRatio: AspectRatio;
  keptDuration: number;
  sourceSize?: { width: number; height: number } | null;
  sourceFileBytes?: number | null;
  capabilities: ExportCapabilities | null;
  probing: boolean;
  settings: ExportSettings;
  onChangeSettings: (patch: Partial<ExportSettings>) => void;
  exporting: boolean;
  progress: ExportProgressInfo | null;
  result: ExportResultInfo | null;
  error: string | null;
  onClose: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
  onExportSrt: () => void;
  subtitlesCount: number;
  performanceProfile?: PerformanceProfile;
}

const QUALITY_LABELS: Record<ExportQuality, string> = {
  standard: "استاندارد",
  high: "بالا (پیشنهادی)",
  ultra: "حداکثر کیفیت",
  source_match: "هم‌تراز با فایل اصلی",
  custom: "دستی (تنظیم بیت‌ریت)",
};

export function ExportModal({
  open,
  aspectRatio,
  keptDuration,
  sourceSize = null,
  sourceFileBytes = null,
  capabilities,
  probing,
  settings,
  onChangeSettings,
  exporting,
  progress,
  result,
  error,
  onClose,
  onStartExport,
  onCancelExport,
  onExportSrt,
  subtitlesCount,
  performanceProfile = "balanced",
}: ExportModalProps) {
  if (!open) return null;
  const profileMeta = getProfileMeta(performanceProfile);
  const srcIs8k = is8kSource(sourceSize?.width, sourceSize?.height);

  const activeCodec: ExportCodec = settings.codec ?? "auto";
  const activeMode: ExportMode = settings.mode ?? "quality";
  const activeTargetGb: ExportTargetSizeGb = settings.targetSizeGb ?? 4;
  const activeAudioKbps = settings.audioBitrateKbps ?? 160;

  const { width, height } = computeOutputDimensions(
    aspectRatio,
    settings.resolution,
    sourceSize
  );

  const resolvedRates = resolveEffectiveExportBitrates({
    durationSec: keptDuration,
    width,
    height,
    resolution: settings.resolution,
    fps: settings.fps,
    quality: settings.quality,
    codec: activeCodec,
    mode: activeMode,
    targetSizeGb: activeTargetGb,
    customVideoBitrateMbps: settings.customVideoBitrateMbps,
    audioBitrateKbps: activeAudioKbps,
    includeAudio: settings.includeAudio,
    sourceSize,
  });

  const videoBitrate = resolvedRates.videoBitrateBps;
  const audioBitrate = resolvedRates.audioBitrateBps;
  const estBytes = resolvedRates.estimatedBytes;
  const storageCheck = validateStorageForExport(
    estBytes,
    capabilities?.storageFreeBytes ?? null
  );

  const mp4Supported = Boolean(
    capabilities?.webCodecsVideo || capabilities?.mediaRecorderMp4
  );
  const webmSupported = Boolean(capabilities?.mediaRecorderWebm);

  const resMeta = (res: ExportResolution) =>
    capabilities?.resolutions.find((r) => r.resolution === res);

  const activeResMeta = resMeta(settings.resolution);
  const can60 =
    settings.format === "webm"
      ? true
      : activeCodec === "hevc"
      ? Boolean(activeResMeta?.hevcFps60)
      : activeCodec === "h264"
      ? Boolean(activeResMeta?.h264Fps60 ?? activeResMeta?.fps60)
      : activeResMeta
      ? activeResMeta.fps60
      : true;
  const can120 =
    settings.format === "webm"
      ? false
      : activeCodec === "hevc"
      ? Boolean(activeResMeta?.hevcFps120)
      : activeCodec === "h264"
      ? Boolean(activeResMeta?.h264Fps120 ?? activeResMeta?.fps120)
      : activeResMeta
      ? Boolean(activeResMeta.fps120)
      : false;

  const hevcAvailable = Boolean(capabilities?.hevcSupported);
  const h264Available = Boolean(capabilities?.h264Supported ?? capabilities?.webCodecsVideo);

  const sliderMinMbps = Math.max(
    0.5,
    Math.floor((resolvedRates.limits.minAcceptableBps / 1_000_000 / 1.5) * 2) / 2
  );
  const sliderMaxMbps = Math.max(
    12,
    Math.min(240, Math.round(resolvedRates.limits.maxUsefulBps / 1_000_000))
  );
  const currentVideoMbps = Number((videoBitrate / 1_000_000).toFixed(1));

  const engineLabel = !capabilities
    ? "در حال بررسی..."
    : settings.format === "mp4" && capabilities.webCodecsVideo
    ? `WebCodecs MP4 (${
        capabilities.webCodecsAudioAac
          ? "AAC"
          : capabilities.webCodecsAudioOpus
          ? "Opus"
          : "بدون صدا"
      })`
    : settings.format === "mp4" && capabilities.mediaRecorderMp4
    ? "MediaRecorder MP4 (سازگاری مرورگر)"
    : "MediaRecorder WebM (جایگزین مرورگر)";

  const storageRatio =
    capabilities?.storageFreeBytes && capabilities.storageFreeBytes > 0
      ? Math.min(100, (estBytes / capabilities.storageFreeBytes) * 100)
      : 0;

  const applyRecommendation = () => {
    const patch: Partial<ExportSettings> = {};
    if (resolvedRates.feasibility === "too_high") {
      patch.mode = "quality";
    } else if (resolvedRates.recommendedTargetGb) {
      patch.targetSizeGb = resolvedRates.recommendedTargetGb as ExportTargetSizeGb;
    } else if (resolvedRates.recommendedResolution) {
      patch.resolution = resolvedRates.recommendedResolution;
    }
    if (resolvedRates.recommendedCodec === "hevc" && hevcAvailable) {
      patch.codec = "hevc";
    }
    if (Object.keys(patch).length > 0) {
      onChangeSettings(patch);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="خروجی نهایی ویدیو"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-[#131720] border border-white/[0.1] rounded-xl p-4 sm:p-5 space-y-3.5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-base font-bold text-slate-50 truncate">
              خروجی نهایی ویدیو
            </h2>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            aria-label="بستن پنجره خروجی"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Engine & Hardware Capability Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0D1016] border border-white/[0.07] text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            {probing ? "در حال بررسی توان دستگاه..." : engineLabel}
          </span>
          <span dir="ltr" className="font-mono-num text-amber-300 inline-block">
            {width}×{height} · {settings.fps}fps · {activeCodec === "hevc" ? "H.265" : activeCodec === "h264" ? "H.264" : "AUTO"}
          </span>
        </div>

        {/* Settings Panel */}
        <div className={`space-y-3 ${exporting ? "opacity-60 pointer-events-none" : ""}`}>
          {/* Format & Audio */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-400">
                فرمت کانتینر
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(["mp4", "webm"] as ExportFormat[]).map((fmt) => {
                  const supported = fmt === "mp4" ? mp4Supported : webmSupported;
                  const active = settings.format === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      disabled={Boolean(capabilities && !supported)}
                      onClick={() => onChangeSettings({ format: fmt })}
                      className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        active
                          ? "bg-amber-500 text-[#0B0D11] border-amber-400"
                          : "bg-[#171B24] border-white/[0.08] text-slate-200 hover:border-white/25"
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-400">
                صدا و میکس تایم‌لاین
              </label>
              <button
                type="button"
                onClick={() =>
                  onChangeSettings({ includeAudio: !settings.includeAudio })
                }
                className={`w-full py-2 px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                  settings.includeAudio
                    ? "bg-emerald-500/18 border-emerald-500/40 text-emerald-200"
                    : "bg-[#171B24] border-white/[0.08] text-slate-400"
                }`}
              >
                {settings.includeAudio ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    فعال (میکس کامل)
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 shrink-0" />
                    بدون صدا
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Codec Selector (MP4 only) */}
          {settings.format === "mp4" && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label className="inline-flex items-center gap-1 font-medium text-slate-400">
                  <Cpu className="w-3.5 h-3.5 text-slate-500" />
                  کدک فشرده‌سازی ویدیو
                </label>
                {capabilities && !hevcAvailable && (
                  <span className="text-[10px] text-slate-500">
                    H.265 در این مرورگر فعال نیست
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "auto" as ExportCodec, label: "خودکار", sub: "سازگاری کامل", ok: true },
                    { id: "h264" as ExportCodec, label: "H.264", sub: h264Available || !capabilities ? "AVC استاندارد" : "ناموجود", ok: !capabilities || h264Available },
                    { id: "hevc" as ExportCodec, label: "H.265", sub: hevcAvailable ? "HEVC کم‌حجم" : "پشتیبانی نمی‌شود", ok: hevcAvailable },
                  ]
                ).map((c) => {
                  const active = activeCodec === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={Boolean(capabilities && !c.ok)}
                      onClick={() => onChangeSettings({ codec: c.id })}
                      className={`py-1.5 px-1.5 rounded-lg border text-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        active
                          ? "bg-amber-500/18 border-amber-500 text-amber-200"
                          : "bg-[#171B24] border-white/[0.08] text-slate-300 hover:border-white/25"
                      }`}
                    >
                      <div className="text-[11px] font-bold">{c.label}</div>
                      <div className="text-[9.5px] text-slate-400 truncate">{c.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Resolution */}
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-slate-400">
              وضوح تصویر (رندر از فایل اصلی، نه پروکسی)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {(["source", "720p", "1080p", "4k", "8k"] as ExportResolution[]).map((res) => {
                const info = resMeta(res);
                const dims = computeOutputDimensions(aspectRatio, res, sourceSize);
                const supported =
                  settings.format === "webm" || !capabilities?.webCodecsVideo
                    ? res !== "8k"
                    : activeCodec === "hevc"
                    ? Boolean(info?.hevcFps30 || info?.hevcFps60 || info?.hevcFps120)
                    : info
                    ? Boolean(info.fps30 || info.fps60 || info.fps120)
                    : true;
                const active = settings.resolution === res;
                return (
                  <button
                    key={res}
                    type="button"
                    disabled={Boolean(capabilities && !supported)}
                    onClick={() => {
                      const allow60 =
                        activeCodec === "hevc"
                          ? info?.hevcFps60
                          : info?.fps60;
                      const allow120 =
                        activeCodec === "hevc"
                          ? info?.hevcFps120
                          : info?.fps120;
                      let nextFps: ExportFps = settings.fps;
                      if (nextFps === 120 && info && !allow120) {
                        nextFps = allow60 ? 60 : 30;
                      } else if (nextFps === 60 && info && !allow60) {
                        nextFps = 30;
                      }
                      onChangeSettings({ resolution: res, fps: nextFps });
                    }}
                    className={`py-2 px-1.5 rounded-lg border text-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                      active
                        ? "bg-amber-500/18 border-amber-500 text-amber-200"
                        : "bg-[#171B24] border-white/[0.08] text-slate-300 hover:border-white/25"
                    }`}
                  >
                    <div className="text-[11px] font-bold">
                      {res === "source" ? "اصلی" : res.toUpperCase()}
                    </div>
                    <div dir="ltr" className="text-[9.5px] font-mono-num text-slate-400 inline-block">
                      {dims.width}×{dims.height}
                    </div>
                  </button>
                );
              })}
            </div>
            {(isS24Profile(performanceProfile) || srcIs8k || settings.resolution === "8k") && (
              <div className="mt-1.5 rounded-lg bg-amber-500/10 border border-amber-400/30 px-2.5 py-2 text-[10.5px] text-amber-100 leading-5">
                <span className="font-bold text-amber-300">حالت {profileMeta.label}: </span>
                {srcIs8k
                  ? "ویدیوی ورودی 8K است؛ در حین ادیت از پروکسی استفاده می‌شود و اینجا خروجی نهایی مستقیماً از فایل اصلی 8K رندر خواهد شد."
                  : "برای رندر 8K روی S24 اولترا (۲۵۶GB حافظه / ۸GB رم)، حداقل ۲۵ تا ۴۰ گیگ فضای خالی نگه دارید و کدک H.265 را انتخاب کنید."}
              </div>
            )}
            {capabilities && !resMeta("8k")?.fps30 && !resMeta("8k")?.fps60 && (
              <p className="text-[10px] text-amber-100/50 leading-4 pt-0.5">
                رمزگذاری سخت‌افزاری 8K (7680×4320) روی مرورگر/کارت‌گرافیک فعلی غیرفعال است؛ روی گوشی/سیستم‌های مجهز به رمزگذار H.265/VP9/AV1 سطح 6.x (مثل S24 اولترا) فعال می‌شود.
              </p>
            )}
          </div>

          {/* FPS & Priority Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-400">
                نرخ فریم (FPS)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {([30, 60, 120] as ExportFps[]).map((fps) => {
                  const disabled =
                    (fps === 60 && Boolean(capabilities && !can60)) ||
                    (fps === 120 && Boolean(!capabilities || !can120));
                  const active = settings.fps === fps;
                  return (
                    <button
                      key={fps}
                      type="button"
                      disabled={disabled}
                      onClick={() => onChangeSettings({ fps })}
                      className={`py-2 text-[11px] font-mono-num font-semibold rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        active
                          ? "bg-amber-500/18 border-amber-500 text-amber-200"
                          : "bg-[#171B24] border-white/[0.08] text-slate-300"
                      }`}
                    >
                      <span dir="ltr" className="inline-block">{fps} FPS</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-400">
                اولویت خروجی
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeSettings({ mode: "quality" })}
                  className={`py-2 px-2 inline-flex items-center justify-center gap-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                    activeMode === "quality"
                      ? "bg-amber-500/18 border-amber-500 text-amber-200"
                      : "bg-[#171B24] border-white/[0.08] text-slate-300"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  اولویت کیفیت
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSettings({ mode: "target_size" })}
                  className={`py-2 px-2 inline-flex items-center justify-center gap-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                    activeMode === "target_size"
                      ? "bg-amber-500/18 border-amber-500 text-amber-200"
                      : "bg-[#171B24] border-white/[0.08] text-slate-300"
                  }`}
                >
                  <Scale className="w-3.5 h-3.5 shrink-0" />
                  حجم هدف
                </button>
              </div>
            </div>
          </div>

          {/* Quality-Priority Controls */}
          {activeMode === "quality" ? (
            <div className="space-y-2.5 p-3 rounded-lg bg-[#0D1016]/80 border border-white/[0.06]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-400">
                    پروفیل کیفیت
                  </label>
                  <select
                    value={settings.quality}
                    onChange={(e) => {
                      const nextQ = e.target.value as ExportQuality;
                      if (nextQ === "custom") {
                        const rec = getRecommendedVideoBitrate(
                          settings.resolution,
                          settings.fps,
                          "high",
                          sourceSize,
                          activeCodec === "hevc" ? "hevc" : "h264"
                        );
                        onChangeSettings({
                          quality: "custom",
                          customVideoBitrateMbps: Number((rec / 1_000_000).toFixed(1)),
                        });
                      } else {
                        onChangeSettings({ quality: nextQ });
                      }
                    }}
                    aria-label="کیفیت و بیت‌ریت"
                    className="w-full h-[36px] px-2.5 text-xs bg-[#171B24] border border-white/[0.08] rounded-lg text-slate-100 focus:outline-none focus:border-amber-500/70"
                  >
                    {(Object.keys(QUALITY_LABELS) as ExportQuality[]).map((q) => (
                      <option key={q} value={q}>
                        {QUALITY_LABELS[q]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-400">
                    بیت‌ریت صدا
                  </label>
                  <select
                    value={activeAudioKbps}
                    disabled={!settings.includeAudio}
                    onChange={(e) =>
                      onChangeSettings({ audioBitrateKbps: Number(e.target.value) })
                    }
                    aria-label="بیت‌ریت صدا"
                    className="w-full h-[36px] px-2.5 text-xs bg-[#171B24] border border-white/[0.08] rounded-lg text-slate-100 focus:outline-none focus:border-amber-500/70 disabled:opacity-40"
                  >
                    {AUDIO_BITRATE_OPTIONS_KBPS.map((kbps) => (
                      <option key={kbps} value={kbps}>
                        {`\u2066${kbps} kbps\u2069`}{kbps === 160 ? " (پیشنهادی)" : kbps >= 256 ? " (استودیویی)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Gauge className="w-3.5 h-3.5 text-amber-400" />
                    بیت‌ریت ویدیو
                  </span>
                  <span dir="ltr" className="font-mono-num text-amber-300 inline-block">
                    {currentVideoMbps.toFixed(1)} Mbps
                  </span>
                </div>
                <input
                  type="range"
                  min={sliderMinMbps}
                  max={sliderMaxMbps}
                  step={0.5}
                  value={Math.min(sliderMaxMbps, Math.max(sliderMinMbps, currentVideoMbps))}
                  aria-label="تنظیم دستی بیت‌ریت ویدیو"
                  onChange={(e) =>
                    onChangeSettings({
                      quality: "custom",
                      customVideoBitrateMbps: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span dir="ltr" className="font-mono-num inline-block">{sliderMinMbps} Mbps</span>
                  <span>
                    پیشنهاد:{" "}
                    <span dir="ltr" className="font-mono-num inline-block">
                      {(resolvedRates.limits.recommendedBps / 1_000_000).toFixed(1)} Mbps
                    </span>
                  </span>
                  <span dir="ltr" className="font-mono-num inline-block">{sliderMaxMbps} Mbps</span>
                </div>
              </div>
            </div>
          ) : (
            /* Target File-Size Priority Controls */
            <div className="space-y-2.5 p-3 rounded-lg bg-[#0D1016]/80 border border-white/[0.06]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-400">
                    حجم هدف تقریبی
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {TARGET_SIZE_OPTIONS_GB.map((gb) => {
                      const active = activeTargetGb === gb;
                      return (
                        <button
                          key={gb}
                          type="button"
                          onClick={() => onChangeSettings({ targetSizeGb: gb })}
                          className={`py-2 text-[11px] font-mono-num font-bold rounded-lg border cursor-pointer ${
                            active
                              ? "bg-amber-500 text-[#0B0D11] border-amber-400"
                              : "bg-[#171B24] border-white/[0.08] text-slate-200 hover:border-white/25"
                          }`}
                        >
                          <span dir="ltr" className="inline-block">{gb} GB</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-400">
                    بیت‌ریت صدا
                  </label>
                  <select
                    value={activeAudioKbps}
                    disabled={!settings.includeAudio}
                    onChange={(e) =>
                      onChangeSettings({ audioBitrateKbps: Number(e.target.value) })
                    }
                    aria-label="بیت‌ریت صدا"
                    className="w-full h-[36px] px-2.5 text-xs bg-[#171B24] border border-white/[0.08] rounded-lg text-slate-100 focus:outline-none focus:border-amber-500/70 disabled:opacity-40"
                  >
                    {AUDIO_BITRATE_OPTIONS_KBPS.map((kbps) => (
                      <option key={kbps} value={kbps}>
                        {`\u2066${kbps} kbps\u2069`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">بیت‌ریت محاسبه‌شده برای ویدیو</span>
                <span dir="ltr" className="font-mono-num text-amber-300 inline-block">
                  {currentVideoMbps.toFixed(1)} Mbps
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bitrate / Target-Size Honest Feasibility Warning */}
        {resolvedRates.warning && (
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 text-[11px] leading-5 rounded-lg border ${
              resolvedRates.feasibility === "too_low"
                ? "text-red-200 bg-red-500/12 border-red-500/30"
                : "text-amber-200 bg-amber-500/10 border-amber-500/25"
            }`}
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{resolvedRates.warning}</span>
            </div>
            {(resolvedRates.feasibility === "too_high" ||
              resolvedRates.recommendedTargetGb ||
              resolvedRates.recommendedResolution ||
              (resolvedRates.recommendedCodec === "hevc" && hevcAvailable)) &&
              !exporting && (
                <button
                  type="button"
                  onClick={applyRecommendation}
                  className="px-2.5 py-1.5 text-[10.5px] font-semibold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {resolvedRates.feasibility === "too_high" ? "حالت اولویت کیفیت" : "اعمال پیشنهاد"}
                </button>
              )}
          </div>
        )}

        {/* Metrics & Storage Summary */}
        <div className="space-y-2 text-xs text-slate-300 bg-[#0D1016] border border-white/[0.07] rounded-lg p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">مدت ویدیوی نهایی</span>
            <span dir="ltr" className="font-mono-num text-emerald-400 inline-block">
              {formatTimecode(keptDuration)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">بیت‌ریت هدف</span>
            <span dir="ltr" className="font-mono-num text-slate-200 inline-block">
              {currentVideoMbps.toFixed(1)} Mbps
              {settings.includeAudio ? ` + ${Math.round(audioBitrate / 1000)} kbps` : ""}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">حجم تخمینی خروجی</span>
            <span dir="ltr" className="font-mono-num text-amber-300 inline-block">
              ~{formatBytes(estBytes)}
            </span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-slate-400">
                <HardDrive className="w-3.5 h-3.5" />
                فضای آزاد مرورگر
              </span>
              <span dir="ltr" className="font-mono-num text-slate-300 inline-block">
                {capabilities?.storageFreeBytes != null
                  ? formatBytes(capabilities.storageFreeBytes)
                  : "نامشخص"}
              </span>
            </div>
            {capabilities?.storageFreeBytes != null && (
              <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  style={{ width: `${Math.max(2, storageRatio)}%` }}
                  className={`h-full transition-[width] ${
                    !storageCheck.ok
                      ? "bg-red-500"
                      : storageRatio > 50
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                />
              </div>
            )}
          </div>
          <p className="text-[10px] text-slate-500 leading-4 pt-0.5">
            حجم واقعی بسته به تحرک تصویر و کدک مرورگر کمی متفاوت خواهد بود؛ خروجی نهایی فشرده‌شده است و ادعای بی‌افت مطلق (Lossless) نمی‌شود.
          </p>
        </div>

        {/* Device & Long-Form Advisories */}
        {(settings.resolution === "8k" || settings.fps === 120) && (
          <div className="flex items-start gap-2 p-2.5 text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-lg leading-5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
            <span>
              رندر {settings.resolution === "8k" ? "8K (7680×4320)" : settings.resolution.toUpperCase()} با {settings.fps} FPS نیاز به رم و کارت‌گرافیک قدرتمند دارد و فایل خروجی بسیار سنگین خواهد شد.
            </span>
          </div>
        )}

        {capabilities?.isAndroid && (settings.resolution === "4k" || settings.resolution === "8k") && (
          <div className="flex items-start gap-2 p-2.5 text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-lg">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
            <span>
              روی مرورگرهای اندروید، خروجی {settings.resolution.toUpperCase()} ممکن است رم زیادی مصرف کند یا متوقف شود؛ در صورت خطا از 1080p یا 720p استفاده کنید.
            </span>
          </div>
        )}

        {((sourceFileBytes && sourceFileBytes > 2 * 1024 * 1024 * 1024) || keptDuration > 1800) && (
          <div className="flex items-start gap-2 p-2.5 text-[11px] text-sky-200 bg-sky-500/10 border border-sky-500/25 rounded-lg leading-5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-400" />
            <span>
              پروژه‌های بالای ۳۰ دقیقه یا فایل‌های بالای ۲ گیگابایت به‌صورت جریانی روی OPFS نوشته می‌شوند؛ برای ثبات بیشتر در مرورگر، پروژه‌های بسیار طولانی را در بخش‌های حداکثر ۳۰ دقیقه‌ای خروجی بگیرید.
            </span>
          </div>
        )}

        {keptDuration > 300 && keptDuration <= 1800 && capabilities?.opfsWritable && (
          <div className="flex items-start gap-2 p-2.5 text-[11px] text-emerald-200 bg-emerald-500/8 border border-emerald-500/20 rounded-lg">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
            <span>
              خروجی طولانی ({Math.round(keptDuration / 60)} دقیقه) به‌صورت جریانی مستقیم روی حافظه OPFS ذخیره می‌شود تا رم مرورگر پر نشود.
            </span>
          </div>
        )}

        {storageCheck.warning && (
          <div
            className={`flex items-start gap-2 p-2.5 text-[11px] rounded-lg border ${
              storageCheck.ok
                ? "text-amber-200 bg-amber-500/10 border-amber-500/25"
                : "text-red-200 bg-red-500/12 border-red-500/30"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{storageCheck.warning}</span>
          </div>
        )}

        {/* Real Export Progress */}
        {exporting && progress && (
          <div className="space-y-2 p-3 rounded-lg bg-[#0D1016] border border-amber-500/30">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="inline-flex items-center gap-1.5 text-amber-300 truncate">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                {progress.message}
              </span>
              <span dir="ltr" className="font-mono-num text-slate-100 shrink-0 inline-block">
                {Math.round(progress.percent)}%
              </span>
            </div>
            <div className="w-full h-2 bg-white/[0.08] rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.min(100, Math.max(2, progress.percent))}%` }}
                className="h-full bg-amber-500 transition-[width] duration-150"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10.5px] text-slate-400">
              <span>
                فریم{" "}
                <span dir="ltr" className="font-mono-num inline-block">
                  {progress.renderedFrames} / {progress.totalFrames}
                </span>
              </span>
              <span dir="ltr" className="font-mono-num inline-block">
                {progress.speedFps ? `${progress.speedFps.toFixed(1)} fps` : "--"}
                {typeof progress.bytesWritten === "number" && progress.bytesWritten > 0
                  ? ` · ${formatBytes(progress.bytesWritten)}`
                  : ""}
              </span>
              <span>
                {progress.etaSec !== null && progress.etaSec >= 0 ? (
                  <>
                    باقیمانده:{" "}
                    <span dir="ltr" className="font-mono-num inline-block">
                      ~{formatEta(progress.etaSec)}
                    </span>
                  </>
                ) : (
                  <>
                    گذشته:{" "}
                    <span dir="ltr" className="font-mono-num inline-block">
                      {formatEta(progress.elapsedSec)}
                    </span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[10px] text-slate-500">
              تا پایان رندر این تب را نبندید. در صورت لغو یا خطا، پروژه اصلی بدون تغییر می‌ماند.
            </p>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 p-3 text-xs text-red-200 bg-red-500/12 border border-red-500/30 rounded-lg">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Verified Export Result + Structured Validation Checklist + Inline Playback */}
        {result && !exporting && (
          <div className="space-y-3 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-emerald-200 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {result.verificationNote}
                  </div>
                  <div dir="ltr" className="text-[10px] text-emerald-300/80 font-mono-num inline-block">
                    {result.format.toUpperCase()} · {result.width}×{result.height} ·{" "}
                    {result.fps}fps · {formatBytes(result.sizeBytes)} ·{" "}
                    {result.videoCodec} / {result.audioCodec}
                  </div>
                </div>
              </div>
              <a
                href={result.url}
                download={result.filename}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] rounded-lg whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                دانلود
              </a>
            </div>

            {result.validationReport && result.validationReport.checks.length > 0 && (
              <div className="space-y-1 p-2.5 rounded-lg bg-[#0D1016]/80 border border-white/[0.06] text-[10.5px]">
                {result.validationReport.checks.map((chk) => (
                  <div key={chk.id} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-300 min-w-0">
                      {chk.passed ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-3 h-3 text-red-400 shrink-0" />
                      )}
                      <span className="truncate">{chk.label}</span>
                    </span>
                    <span className="text-slate-400 shrink-0 text-[10px]">
                      {chk.detail}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {result.warning && (
              <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-md px-2.5 py-1.5">
                {result.warning}
              </p>
            )}
            <video
              src={result.url}
              controls
              playsInline
              className="w-full max-h-48 rounded-lg bg-black border border-white/[0.1]"
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-1">
          {exporting ? (
            <button
              type="button"
              onClick={onCancelExport}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 rounded-lg transition-colors cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              لغو رندر
            </button>
          ) : (
            <button
              type="button"
              disabled={probing || !storageCheck.ok}
              onClick={onStartExport}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#0B0D11] rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {result
                ? `رندر دوباره ${settings.format.toUpperCase()}`
                : `شروع رندر واقعی ${settings.format.toUpperCase()}`}
            </button>
          )}

          {subtitlesCount > 0 && (
            <button
              type="button"
              disabled={exporting}
              onClick={onExportSrt}
              className="py-2.5 px-3 text-xs font-medium bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
            >
              دانلود SRT
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
