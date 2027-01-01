import {
  Cloud,
  Database,
  Download,
  FolderPlus,
  HelpCircle,
  LogOut,
  Save,
  ScanSearch,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import type { AppThemeId } from "../data/appThemes";
import type { AspectRatio } from "../types/editor";
import { PWAInstallButton } from "./PWAInstallButton";
import { ThemePickerButton } from "./ThemePickerButton";

interface TopBarProps {
  projectName: string;
  isDemoMode: boolean;
  keptDurationLabel: string;
  sourceDurationLabel: string;
  aspectRatio: AspectRatio;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onUploadClick: () => void;
  onMultiUploadClick?: () => void;
  onClearVideo?: () => void;
  onUseDemo: () => void;
  onSaveProject: () => void;
  onExitProject?: () => void;
  onOpenProjectManager: () => void;
  onOpenAccount: () => void;
  onExportClick: () => void;
  onOpenTadvinBin?: () => void;
  onOpenGuide?: () => void;
  hasGuideUpdate?: boolean;
  appThemeId?: AppThemeId;
  onChangeAppTheme?: (id: AppThemeId) => void;
  onOpenStylePicker?: () => void;
  savedNotice: boolean;
  signedInLabel?: string | null;
}

export function TopBar({
  projectName,
  isDemoMode,
  keptDurationLabel,
  sourceDurationLabel,
  aspectRatio,
  onChangeAspectRatio,
  onUploadClick,
  onMultiUploadClick,
  onClearVideo,
  onSaveProject,
  onExitProject,
  onOpenProjectManager,
  onOpenAccount,
  onExportClick,
  onOpenTadvinBin,
  onOpenGuide,
  hasGuideUpdate = false,
  appThemeId = "amber_espresso",
  onChangeAppTheme,
  onOpenStylePicker,
  savedNotice,
  signedInLabel,
}: TopBarProps) {
  return (
    <header className="h-[48px] shrink-0 flex items-center justify-between gap-1.5 sm:gap-3 px-2 sm:px-4 bg-[#140F0D] border-b border-amber-200/[0.09] select-none">
      {/* Zone 1: Exit Current Project + Brand + Clean Project Controls */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
        {onExitProject && (
          <button
            type="button"
            data-testid="exit-project-btn"
            onClick={onExitProject}
            title="ذخیره، بستن کامل و خروج از پروژه فعلی"
            className="inline-flex items-center gap-1.5 h-8 px-2 sm:px-3 text-[11px] sm:text-xs font-bold text-amber-200 bg-amber-500/12 hover:bg-amber-500/22 border border-amber-400/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">خروج از پروژه فعلی</span>
            <span className="sm:hidden">خروج</span>
          </button>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <img
            src="/pwa-192x192.png"
            alt="تدوینگر"
            className="w-7 h-7 rounded-lg shadow-[0_2px_10px_rgba(245,158,11,0.28)] ring-1 ring-amber-300/35 shrink-0 object-cover"
          />
          <span className="hidden sm:inline text-[14px] sm:text-[15px] font-extrabold tracking-tight text-[#FBF4ED] whitespace-nowrap shrink-0">
            تدوینگر
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenProjectManager}
          className="hidden md:inline-flex items-center gap-1.5 text-[12px] text-amber-100/60 hover:text-[#FBF4ED] transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[180px]"
          title="مدیریت پروژه، حافظه و سطل زباله"
        >
          <Database className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{projectName}</span>
        </button>

        <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-mono-num text-amber-100/40 whitespace-nowrap shrink-0">
          <span className="text-amber-100/80">{keptDurationLabel}</span>
          <span>/</span>
          <span>{sourceDurationLabel}</span>
        </span>
      </div>

      {/* Zone 2: Minimal Typography Actions (Desktop) */}
      <nav className="hidden lg:flex items-center gap-3.5 text-[12px] font-medium text-amber-100/75 min-w-0">
        {onOpenTadvinBin && (
          <button
            type="button"
            data-testid="topbar-tadvinbin-btn"
            onClick={onOpenTadvinBin}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 text-[11px] font-bold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="آزمایشگاه تدوین‌بین: تحلیل، کالبدشکافی و ساخت پرامپت هوشمند"
          >
            <ScanSearch className="w-3.5 h-3.5" />
            تدوین‌بین
          </button>
        )}

        {onMultiUploadClick ? (
          <button
            type="button"
            data-testid="topbar-multi-upload-btn"
            onClick={onMultiUploadClick}
            className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="آپلود همزمان عکس، ویدیو، گیف و صدا با ذخیره در خزانه"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            افزودن چند فایل
          </button>
        ) : (
          <button
            type="button"
            onClick={onUploadClick}
            className="inline-flex items-center gap-1.5 hover:text-[#FBF4ED] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            {isDemoMode ? "آپلود ویدیو" : "تغییر ویدیو"}
          </button>
        )}

        {!isDemoMode && onClearVideo && (
          <button
            type="button"
            onClick={onClearVideo}
            className="inline-flex items-center gap-1.5 text-rose-400 hover:text-rose-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="پاک کردن ویدیوی آپلودشده"
          >
            <Trash2 className="w-3.5 h-3.5" />
            پاک کردن ویدیو
          </button>
        )}

        <button
          type="button"
          onClick={onSaveProject}
          className="inline-flex items-center gap-1.5 hover:text-[#FBF4ED] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {savedNotice ? "ذخیره شد" : "ذخیره"}
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            signedInLabel ? "text-emerald-400 hover:text-emerald-300" : "hover:text-amber-200"
          }`}
        >
          {signedInLabel ? <UserCheck className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
          <span className="max-w-[96px] truncate">{signedInLabel || "حساب ابری"}</span>
        </button>
      </nav>

      {/* Zone 3: Ratio + Mobile Actions + Warm Export CTA */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="hidden md:flex items-center bg-[#211915] border border-amber-200/[0.08] rounded-md p-0.5">
          {(["16:9", "9:16", "1:1"] as AspectRatio[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChangeAspectRatio(r)}
              className={`px-2 py-0.5 text-[10px] font-mono-num rounded cursor-pointer transition-colors ${
                aspectRatio === r
                  ? "bg-amber-500/22 text-amber-200 font-semibold"
                  : "text-amber-100/50 hover:text-[#FBF4ED]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {onOpenGuide && (
          <button
            type="button"
            data-testid="topbar-guide-btn"
            onClick={onOpenGuide}
            title="راهنمای کامل برنامه"
            className="relative inline-flex items-center gap-1 h-7 px-2 rounded-md bg-amber-500/14 hover:bg-amber-500/24 border border-amber-300/35 text-[11px] font-bold text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">راهنما</span>
            {hasGuideUpdate && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>
        )}

        {onOpenStylePicker && (
          <button
            type="button"
            data-testid="topbar-style-btn"
            onClick={onOpenStylePicker}
            title="انتخاب سبک پروژه"
            className="hidden xl:inline-flex items-center gap-1 h-7 px-2 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-amber-200/[0.14] text-[11px] font-bold text-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>سبک</span>
          </button>
        )}

        {onChangeAppTheme && (
          <ThemePickerButton
            themeId={appThemeId}
            onChangeTheme={onChangeAppTheme}
            compact
            align="left"
          />
        )}

        <div className="hidden md:flex">
          <PWAInstallButton showGuideWhenUnavailable />
        </div>
        <div className="md:hidden">
          <PWAInstallButton compact showGuideWhenUnavailable />
        </div>

        {onOpenTadvinBin && (
          <button
            type="button"
            onClick={onOpenTadvinBin}
            aria-label="تدوین‌بین"
            title="تدوین‌بین: تحلیل و کالبدشکافی"
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 cursor-pointer"
          >
            <ScanSearch className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onMultiUploadClick || onUploadClick}
          aria-label="آپلود چند فایل"
          className="lg:hidden inline-flex items-center gap-1 h-8 px-2 text-[11px] font-medium text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          title="افزودن همزمان ویدیو، عکس، گیف و صدا"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">فایل‌ها</span>
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          aria-label="حساب ابری"
          className={`lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer ${
            signedInLabel
              ? "text-emerald-300 bg-emerald-500/15"
              : "text-amber-100/75 bg-white/[0.06] hover:bg-white/[0.12]"
          }`}
        >
          {signedInLabel ? <UserCheck className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onExportClick}
          className="inline-flex items-center gap-1.5 h-8 px-3 sm:px-4 text-[12px] font-extrabold text-[#140D08] bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 rounded-lg shadow-[0_2px_12px_rgba(245,158,11,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          خروجی
        </button>
      </div>
    </header>
  );
}

