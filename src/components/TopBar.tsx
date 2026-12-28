import { Cloud, Database, Download, Film, Save, Trash2, Upload, UserCheck } from "lucide-react";
import { PWAInstallButton } from "./PWAInstallButton";

interface TopBarProps {
  projectName: string;
  isDemoMode: boolean;
  keptDurationLabel: string;
  sourceDurationLabel: string;
  onUploadClick: () => void;
  onClearVideo?: () => void;
  onUseDemo: () => void;
  onSaveProject: () => void;
  onOpenProjectManager: () => void;
  onOpenAccount: () => void;
  onExportClick: () => void;
  savedNotice: boolean;
  signedInLabel?: string | null;
}

export function TopBar({
  projectName,
  isDemoMode,
  keptDurationLabel,
  sourceDurationLabel,
  onUploadClick,
  onClearVideo,
  onUseDemo,
  onSaveProject,
  onOpenProjectManager,
  onOpenAccount,
  onExportClick,
  savedNotice,
  signedInLabel,
}: TopBarProps) {
  return (
    <header className="h-[52px] shrink-0 flex items-center justify-between gap-3 px-3 sm:px-5 bg-[#0F1219] border-b border-white/[0.08] overflow-hidden">
      {/* Zone 1: Brand */}
      <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
        تدوینگر
      </span>

      {/* Zone 2: Clean single-line actions (desktop) */}
      <nav className="hidden md:flex items-center gap-4 text-[13px] font-medium text-slate-300 min-w-0">
        <button
          type="button"
          onClick={onUploadClick}
          className="inline-flex items-center gap-1.5 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          آپلود ویدیو
        </button>

        {!isDemoMode && onClearVideo && (
          <button
            type="button"
            onClick={onClearVideo}
            className="inline-flex items-center gap-1.5 text-red-300 hover:text-red-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="پاک کردن ویدیوی آپلودشده"
          >
            <Trash2 className="w-4 h-4" />
            پاک کردن ویدیو
          </button>
        )}

        {!isDemoMode && (
          <button
            type="button"
            onClick={onUseDemo}
            className="inline-flex items-center gap-1.5 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Film className="w-4 h-4" />
            نمونه
          </button>
        )}

        <button
          type="button"
          onClick={onSaveProject}
          className="inline-flex items-center gap-1.5 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {savedNotice ? "ذخیره شد" : "ذخیره"}
        </button>

        <button
          type="button"
          onClick={onOpenProjectManager}
          className="inline-flex items-center gap-1.5 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Database className="w-4 h-4" />
          پروژه
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            signedInLabel ? "text-emerald-300 hover:text-emerald-200" : "hover:text-sky-300"
          }`}
        >
          {signedInLabel ? <UserCheck className="w-4 h-4" /> : <Cloud className="w-4 h-4" />}
          <span className="max-w-[110px] truncate">{signedInLabel || "حساب ابری"}</span>
        </button>

        <span className="hidden xl:inline-flex items-center text-xs text-slate-500 whitespace-nowrap shrink-0 truncate max-w-[220px]">
          <span className="truncate">{projectName}</span>
          <span aria-hidden="true" className="mx-2">·</span>
          <span className="font-mono-num text-emerald-400">{keptDurationLabel}</span>
          <span className="mx-1 text-slate-600">/</span>
          <span className="font-mono-num text-slate-400">{sourceDurationLabel}</span>
        </span>
      </nav>

      {/* Zone 3: Mobile-safe compact actions + Install + Export CTA */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden md:flex">
          <PWAInstallButton />
        </div>
        <div className="md:hidden">
          <PWAInstallButton compact />
        </div>
        <button
          type="button"
          onClick={onOpenAccount}
          aria-label="حساب کاربری و پروژه‌های ابری"
          className={`md:hidden inline-flex items-center gap-1 p-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
            signedInLabel
              ? "text-emerald-300 bg-emerald-500/15"
              : "text-slate-200 bg-white/[0.07] hover:bg-white/[0.12]"
          }`}
        >
          {signedInLabel ? <UserCheck className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={onOpenProjectManager}
          aria-label="مدیریت پروژه و بکاپ"
          className="md:hidden inline-flex items-center gap-1 p-2 text-xs font-medium text-slate-200 bg-white/[0.07] hover:bg-white/[0.12] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Database className="w-3.5 h-3.5" />
        </button>
        {!isDemoMode && onClearVideo && (
          <button
            type="button"
            onClick={onClearVideo}
            aria-label="پاک کردن ویدیو"
            className="md:hidden inline-flex items-center gap-1 p-2 text-xs font-medium text-red-300 bg-red-500/15 hover:bg-red-500/25 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            title="پاک کردن ویدیو"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onUploadClick}
          className="md:hidden inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-200 bg-white/[0.07] hover:bg-white/[0.12] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          ویدیو
        </button>
        <button
          type="button"
          onClick={onExportClick}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          خروجی
        </button>
      </div>
    </header>
  );
}
