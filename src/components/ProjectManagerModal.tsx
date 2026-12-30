import { useRef, useState } from "react";
import {
  Clock,
  Cpu,
  Database,
  Download,
  HardDrive,
  History,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  WifiOff,
  X,
} from "lucide-react";
import type {
  PerformanceProfile,
  ProjectSnapshot,
  ProxyMediaRecord,
  ProxySettings,
  StoredMediaRef,
} from "../types/editor";
import { formatBytes } from "../utils/exportPlanner";
import {
  DEVICE_FAMILIES,
  estimateRecommendedStorageNote,
  getDeviceFamily,
  getProfileMeta,
  getProfilesForFamily,
  type DeviceFamilyId,
} from "../utils/deviceProfiles";
import type { StorageEstimateInfo } from "../utils/projectStorage";
import { formatTimecode } from "../utils/time";
import { ProxyPanel } from "./ProxyPanel";
import { PWAInstallButton } from "./PWAInstallButton";

interface ProjectManagerModalProps {
  open: boolean;
  projectName: string;
  lastSavedAt: number | null;
  storageInfo: StorageEstimateInfo | null;
  snapshots: ProjectSnapshot[];
  mediaRefs: {
    mainVideo?: StoredMediaRef;
    facecamVideo?: StoredMediaRef;
    audioClips?: StoredMediaRef[];
  };
  onClose: () => void;
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: ProjectSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onDownloadBackup: () => void;
  onImportBackup: (file: File) => void;
  onAddAudioTrack: () => void;
  performanceProfile: PerformanceProfile;
  onChangePerformanceProfile: (p: PerformanceProfile) => void;
  isOnline: boolean;
  oversizedSourceNotice?: string | null;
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
  onChangeProxySettings: (patch: Partial<ProxySettings>) => void;
  onGenerateMainProxy: () => void;
  onCancelProxy: () => void;
  onDeleteProxy: (mediaId: string) => void;
  onClearAllProxies: () => void;
  onRelinkOriginal: () => void;
  onRequestPersistentStorage?: () => void;
  onApplyDevicePreset?: (profile: PerformanceProfile) => void;
}

const REASON_LABELS: Record<ProjectSnapshot["reason"], string> = {
  manual: "نقطه ذخیره دستی",
  pre_ai: "قبل از تدوین هوشمند",
  pre_export: "قبل از خروجی",
  recovery: "بازیابی خودکار",
};

function formatPersianTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export function ProjectManagerModal({
  open,
  projectName,
  lastSavedAt,
  storageInfo,
  snapshots,
  mediaRefs,
  onClose,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onDownloadBackup,
  onImportBackup,
  onAddAudioTrack,
  performanceProfile,
  onChangePerformanceProfile,
  isOnline,
  oversizedSourceNotice,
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
  onChangeProxySettings,
  onGenerateMainProxy,
  onCancelProxy,
  onDeleteProxy,
  onClearAllProxies,
  onRelinkOriginal,
  onRequestPersistentStorage,
  onApplyDevicePreset,
}: ProjectManagerModalProps) {
  const [snapLabel, setSnapLabel] = useState("");
  const backupInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const activeFamily: DeviceFamilyId = getDeviceFamily(performanceProfile);
  const activeMeta = getProfileMeta(performanceProfile);
  const familyInfo = DEVICE_FAMILIES[activeFamily];
  const familyProfiles = getProfilesForFamily(activeFamily);
  const storageAdvice = estimateRecommendedStorageNote(
    storageInfo?.freeBytes ?? null,
    performanceProfile
  );

  const usagePct =
    storageInfo?.quotaBytes && storageInfo.usageBytes != null
      ? Math.min(100, (storageInfo.usageBytes / storageInfo.quotaBytes) * 100)
      : 0;

  const linkedMedia = [
    mediaRefs.mainVideo,
    mediaRefs.facecamVideo,
    ...(mediaRefs.audioClips || []),
  ].filter((m): m is StoredMediaRef => Boolean(m));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مدیریت پروژه و ذخیره محلی"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#131720] border border-white/[0.1] rounded-xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-amber-400" />
            <h2 className="text-base font-bold text-slate-50">
              پروژه، ذخیره محلی و نسخه‌های بازیابی
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن مدیریت پروژه"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Storage & Auto-save Status */}
        <div className="p-3.5 rounded-lg bg-[#0D1016] border border-white/[0.07] space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200 truncate">{projectName}</span>
            <span className="text-[11px] text-emerald-300 whitespace-nowrap">
              {lastSavedAt
                ? `ذخیره خودکار: ${formatPersianTime(lastSavedAt)}`
                : "ذخیره خودکار فعال"}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-amber-400" />
              حافظه IndexedDB / OPFS (سقف هدف 30 GB)
            </span>
            <span className="font-mono-num text-slate-200">
              {storageInfo?.usageBytes != null && storageInfo?.quotaBytes != null
                ? `${formatBytes(storageInfo.usageBytes)} / ${formatBytes(storageInfo.quotaBytes)}`
                : storageInfo?.opfsAvailable
                ? "پشتیبانی‌شده"
                : "ذخیره پایه"}
            </span>
          </div>
          {storageInfo?.quotaBytes ? (
            <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                style={{ width: `${Math.max(1, usagePct)}%` }}
                className={`h-full ${usagePct > 85 ? "bg-red-400" : "bg-amber-500"}`}
              />
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className={`text-[10.5px] ${storageInfo?.isPersisted ? "text-emerald-300" : "text-slate-400"}`}>
              {storageInfo?.isPersisted
                ? "✓ حافظه پایدار فعال است"
                : "سقف واقعی تابع فضای آزاد دیسک و مرورگر است"}
            </span>
            {onRequestPersistentStorage && !storageInfo?.isPersisted && (
              <button
                type="button"
                onClick={onRequestPersistentStorage}
                className="px-2.5 py-1 text-[10.5px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 rounded-md cursor-pointer"
              >
                فعال‌سازی حافظه پایدار
              </button>
            )}
          </div>
          <p className="text-[10px] text-slate-500 leading-5">
            فایل‌های تا ۸ گیگابایت در OPFS مرورگر (نه localStorage) به‌صورت جریانی ذخیره می‌شوند تا با رفرش یا قطع اینترنت حفظ شوند؛ سقف هدف استودیو ۳۰ گیگابایت است اما مقدار واقعی را مرورگر بر اساس فضای خالی دستگاه تعیین می‌کند.
          </p>
          {oversizedSourceNotice && (
            <div className="text-[11px] text-sky-200 bg-sky-500/10 border border-sky-500/25 rounded-md px-2.5 py-1.5 leading-5">
              {oversizedSourceNotice}
            </div>
          )}
          <div className="flex items-center justify-between pt-1 border-t border-white/[0.06] text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <WifiOff className={`w-3.5 h-3.5 ${isOnline ? "text-emerald-400" : "text-amber-400"}`} />
              {isOnline ? "آنلاین · ذخیره آفلاین آماده" : "آفلاین · ذخیره محلی فعال"}
            </span>
            <PWAInstallButton showGuideWhenUnavailable />
          </div>
        </div>

        {/* Dual-Device Performance Profile: Xiaomi Redmi Note 14 & Samsung Galaxy S24 Ultra (8K) */}
        <div
          data-testid="device-profile-panel"
          className="p-3 rounded-xl bg-[#140F0D] border border-amber-200/[0.1] space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#FBF4ED]">
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              پروفایل سخت‌افزاری دستگاه
            </div>
            <span className="text-[10px] text-amber-300/90 font-medium">
              {familyInfo.osNote}
            </span>
          </div>

          {/* Device Family Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0E0B0A] border border-amber-200/[0.08]">
            {(["note14", "s24_ultra"] as DeviceFamilyId[]).map((famId) => {
              const info = DEVICE_FAMILIES[famId];
              const isSelected = activeFamily === famId;
              return (
                <button
                  key={famId}
                  type="button"
                  data-testid={`device-family-${famId}`}
                  onClick={() => {
                    const target = famId === "s24_ultra" ? "s24_balanced" : "balanced";
                    onChangePerformanceProfile(target);
                  }}
                  className={`py-2 px-2 rounded-md text-center cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-amber-500 text-[#140D08] font-bold"
                      : "text-amber-100/65 hover:text-[#FBF4ED] hover:bg-amber-100/[0.05]"
                  }`}
                >
                  <div className="text-[11px] font-bold leading-4">{info.shortLabel}</div>
                  <div
                    className={`text-[9.5px] leading-4 truncate ${
                      isSelected ? "text-[#140D08]/80" : "text-amber-100/45"
                    }`}
                  >
                    {famId === "s24_ultra" ? "۸GB · ۲۵۶GB · 8K" : "۸GB · 1080p/4K"}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="text-[10px] text-amber-100/70 leading-4">
            {familyInfo.specsSummary}
          </div>

          {/* 3 Dedicated Tiers for the Selected Device */}
          <div className="grid grid-cols-3 gap-1.5">
            {familyProfiles.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`perf-tier-${opt.id}`}
                onClick={() => onChangePerformanceProfile(opt.id)}
                className={`py-2 px-1.5 text-[10px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                  performanceProfile === opt.id
                    ? "bg-amber-500/20 border-amber-400 text-amber-100"
                    : "bg-[#1A1310] border-amber-200/[0.08] text-amber-100/60 hover:text-[#FBF4ED]"
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>

          <div className="rounded-lg bg-[#1A1310] border border-amber-200/[0.07] p-2.5 space-y-1.5 text-[10.5px]">
            <div className="font-bold text-amber-200">{activeMeta.label}</div>
            <p className="text-amber-100/75 leading-4">{activeMeta.description}</p>
            <p className="text-amber-100/50 leading-4">{activeMeta.thermalTip}</p>
            <p
              className={`leading-4 ${
                storageAdvice.status === "warn" ? "text-amber-300 font-semibold" : "text-emerald-300/85"
              }`}
            >
              {storageAdvice.message}
            </p>
            {onApplyDevicePreset && (
              <button
                type="button"
                data-testid="apply-device-preset-btn"
                onClick={() => onApplyDevicePreset(performanceProfile)}
                className="w-full mt-1 py-1.5 rounded-md bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/35 text-amber-200 text-[10.5px] font-bold cursor-pointer"
              >
                اعمال خودکار پروکسی ({activeMeta.recommendedProxyResolution}) و تنظیم خروجی ({activeMeta.defaultExportResolution.toUpperCase()})
              </button>
            )}
          </div>
        </div>

        {/* Proxy Media & Original Preservation */}
        <ProxyPanel
          sourceName={projectName}
          sourceSizeBytes={sourceSizeBytes}
          sourceDurationSec={sourceDurationSec}
          sourceWidth={sourceWidth}
          sourceHeight={sourceHeight}
          isDemoMode={isDemoMode}
          proxySettings={proxySettings}
          proxyRecords={proxyRecords}
          proxyGenerating={proxyGenerating}
          proxyDiskBytes={proxyDiskBytes}
          activeDecoderCount={activeDecoderCount}
          performanceProfile={performanceProfile}
          freeBytes={storageInfo?.freeBytes ?? null}
          onChangeSettings={onChangeProxySettings}
          onGenerateMainProxy={onGenerateMainProxy}
          onCancelProxy={onCancelProxy}
          onDeleteProxy={onDeleteProxy}
          onClearAllProxies={onClearAllProxies}
          onRelinkOriginal={onRelinkOriginal}
        />

        {/* Backup / Restore / Extra Audio */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onDownloadBackup}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            دانلود بکاپ JSON
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-white/[0.07] hover:bg-white/[0.12] text-slate-100 rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            بازیابی از بکاپ
          </button>
          <button
            type="button"
            onClick={onAddAudioTrack}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            افزودن فایل صوتی
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) onImportBackup(f);
            }}
          />
        </div>

        {/* Create Snapshot */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreateSnapshot(snapLabel.trim() || "نسخه ذخیره دستی");
            setSnapLabel("");
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={snapLabel}
            onChange={(e) => setSnapLabel(e.target.value)}
            placeholder="نام نسخه جدید (مثلاً: قبل از کوتاه‌سازی دوم)..."
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#171B24] border border-white/[0.1] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-200 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            ثبت نسخه
          </button>
        </form>

        {/* Version Snapshots List */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <History className="w-3.5 h-3.5 text-amber-400" />
            نسخه‌های بازیابی ({snapshots.length})
          </div>
          {snapshots.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-500 bg-[#0D1016] rounded-lg border border-white/[0.05]">
              هنوز نسخه‌ای ثبت نشده است. قبل از هر تدوین هوشمند به صورت خودکار یک نسخه ساخته می‌شود.
            </p>
          ) : (
            <div className="max-h-48 overflow-y-auto divide-y divide-white/[0.06] bg-[#0D1016] rounded-lg border border-white/[0.07]">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-medium text-slate-100 truncate">
                      {snap.label}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                      <span className="text-amber-300/90">
                        {REASON_LABELS[snap.reason]}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5 font-mono-num">
                        <Clock className="w-2.5 h-2.5" />
                        {formatPersianTime(snap.createdAt)}
                      </span>
                      <span>·</span>
                      <span className="font-mono-num text-emerald-400">
                        {formatTimecode(snap.keptDurationSec)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreSnapshot(snap)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-emerald-500/18 hover:bg-emerald-500/28 text-emerald-200 rounded-md cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      بازگردانی
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label={`حذف نسخه ${snap.label}`}
                      className="p-1.5 text-slate-400 hover:text-red-300 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Linked Local Media */}
        {linkedMedia.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
            <div className="text-[11px] font-semibold text-slate-300">
              فایل‌های رسانه‌ای ذخیره‌شده در مرورگر (محافظت‌شده)
            </div>
            <div className="space-y-1">
              {linkedMedia.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#0D1016] text-[11px] text-slate-300"
                >
                  <span className="truncate">{m.name}</span>
                  <span className="font-mono-num text-slate-400 shrink-0">
                    {formatBytes(m.sizeBytes)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
