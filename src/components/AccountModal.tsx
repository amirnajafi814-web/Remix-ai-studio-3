import { useCallback, useEffect, useState } from "react";
import type { AppUser } from "../hooks/useAuth";
import {
  Cloud,
  CloudUpload,
  FolderOpen,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteCloudProject,
  listCloudProjects,
  type CloudProjectSummary,
} from "../utils/cloudProjects";
import { formatTime } from "../utils/time";

interface AccountModalProps {
  open: boolean;
  user: AppUser | null;
  signingIn: boolean;
  authError: string | null;
  currentProjectId: string;
  currentProjectName: string;
  cloudSyncing: boolean;
  cloudLastSavedAt: number | null;
  cloudError: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onLogout: () => void;
  onSyncCurrentToCloud: () => Promise<void>;
  onLoadCloudProject: (projectId: string) => Promise<void>;
}

export function AccountModal({
  open,
  user,
  signingIn,
  authError,
  currentProjectId,
  currentProjectName,
  cloudSyncing,
  cloudLastSavedAt,
  cloudError,
  onClose,
  onSignIn,
  onLogout,
  onSyncCurrentToCloud,
  onLoadCloudProject,
}: AccountModalProps) {
  const [projects, setProjects] = useState<CloudProjectSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refreshList = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    setListError(null);
    try {
      const items = await listCloudProjects(user.uid);
      setProjects(items);
    } catch {
      setListError("دریافت فهرست پروژه‌های ابری انجام نشد.");
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useEffect(() => {
    if (open && user) {
      void refreshList();
    }
  }, [open, user, refreshList]);

  if (!open) return null;

  const handleSaveNow = async () => {
    await onSyncCurrentToCloud();
    if (user) void refreshList();
  };

  const handleDelete = async (projectId: string) => {
    if (!user) return;
    setBusyId(projectId);
    try {
      await deleteCloudProject(user.uid, projectId);
      setProjects((prev) => prev.filter((p) => p.projectId !== projectId));
    } catch {
      setListError("حذف پروژه ابری ناموفق بود.");
    } finally {
      setBusyId(null);
    }
  };

  const handleLoad = async (projectId: string) => {
    setBusyId(projectId);
    try {
      await onLoadCloudProject(projectId);
      onClose();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#11141B] border border-white/[0.1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                حساب کاربری و پروژه‌های ابری
              </h2>
              <p className="text-[11px] text-slate-400">
                اختیاری — ذخیره مستقل پروژه‌ها برای هر کاربر
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {(authError || cloudError || listError) && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-6">
              {authError || cloudError || listError}
            </div>
          )}

          {!user ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#171B24] border border-white/[0.07] space-y-2">
                <p className="text-xs text-slate-200 leading-6">
                  بدون ورود هم تمام ابزارهای تدوین، شورتز و ذخیره خودکار محلی روی همین دستگاه فعال است. اگر می‌خواهی اطلاعات تایم‌لاین و تنظیمات پروژه‌هایت با حساب اختصاصی در فضای ابری همگام و جدا از بقیه کاربران ذخیره شود، با گوگل وارد شو.
                </p>
                <div className="flex items-center gap-2 text-[11px] text-emerald-300 pt-1">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>هیچ کاربری به پروژه‌های خصوصی کاربر دیگر دسترسی ندارد.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                <Cloud className="w-4 h-4" />
                {signingIn ? "در حال اتصال به گوگل..." : "ورود با حساب گوگل"}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Signed-in profile bar */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#171B24] border border-white/[0.08]">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt=""
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/10"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold shrink-0">
                      {(user.displayName || user.email || "U")[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-100 truncate">
                      {user.displayName || "کاربر ریمیکس"}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate font-mono-num">
                      {user.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-slate-300 hover:text-red-300 bg-white/[0.05] hover:bg-red-500/10 rounded-lg cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  خروج
                </button>
              </div>

              {/* Current project sync */}
              <div className="p-3.5 rounded-xl bg-sky-500/5 border border-sky-500/20 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100 truncate">
                    پروژه فعلی: {currentProjectName}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {cloudSyncing
                      ? "در حال همگام‌سازی ابری..."
                      : cloudLastSavedAt
                      ? `آخرین همگام‌سازی: ${new Date(cloudLastSavedAt).toLocaleTimeString("fa-IR")}`
                      : "آماده ذخیره ابری مستقل"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveNow()}
                  disabled={cloudSyncing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B0D11] bg-sky-400 hover:bg-sky-300 rounded-lg cursor-pointer disabled:opacity-60 shrink-0"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  ذخیره در فضای ابری
                </button>
              </div>

              {/* Cloud project list */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">
                    پروژه‌های خصوصی من ({projects.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => void refreshList()}
                    disabled={loadingList}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-amber-300 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? "animate-spin" : ""}`} />
                    بروزرسانی
                  </button>
                </div>

                {loadingList ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    در حال دریافت پروژه‌ها...
                  </p>
                ) : projects.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center rounded-xl bg-[#171B24]/60 border border-dashed border-white/[0.08]">
                    هنوز پروژه‌ای در فضای ابری این حساب ذخیره نشده است.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pl-1">
                    {projects.map((p) => {
                      const isCurrent = p.projectId === currentProjectId;
                      return (
                        <div
                          key={p.projectId}
                          className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                            isCurrent
                              ? "bg-amber-500/10 border-amber-500/35"
                              : "bg-[#171B24] border-white/[0.07]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-100 truncate">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              <span className="font-mono-num">{p.segmentCount}</span> بخش ·{" "}
                              <span className="font-mono-num">{formatTime(p.duration)}</span> ·{" "}
                              <span className="font-mono-num">{p.aspectRatio}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleLoad(p.projectId)}
                              disabled={busyId === p.projectId}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 bg-white/[0.08] hover:bg-amber-500 hover:text-[#0B0D11] rounded-lg cursor-pointer transition-colors"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              باز کردن
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(p.projectId)}
                              disabled={busyId === p.projectId}
                              aria-label="حذف پروژه ابری"
                              className="p-1.5 text-slate-400 hover:text-red-300 rounded-lg hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Honest storage note */}
          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11px] leading-6 text-slate-400">
            <strong className="text-slate-300">نکته شفاف ذخیره‌سازی:</strong>{" "}
            اطلاعات تایم‌لاین، کات‌ها، میم‌ها، زیرنویس‌ها و تنظیمات فیس‌کم به صورت خصوصی در Firestore هر کاربر ذخیره می‌شود. فایل‌های ویدیو و صدای سنگین به دلیل محدودیت حجم سند (۱ مگابایت) به‌صورت محلی در حافظه OPFS مرورگر باقی می‌مانند تا آپلود و خروجی سریع و امن بماند.
          </div>
        </div>
      </div>
    </div>
  );
}
