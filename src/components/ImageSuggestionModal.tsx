import { useState } from "react";
import {
  Check,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type { ImageSuggestion, PhotoAsset } from "../types/editor";
import { formatCompactClock } from "../utils/time";

interface ImageSuggestionModalProps {
  open: boolean;
  suggestions: ImageSuggestion[];
  photoAssets: PhotoAsset[];
  suggestLoading: boolean;
  suggestError: string | null;
  onClose: () => void;
  onRequestNewSuggestions: (note: string) => void;
  onApproveSuggestion: (suggestion: ImageSuggestion) => void;
  onRejectSuggestion: (id: string) => void;
  onUpdateSuggestion: (id: string, patch: Partial<ImageSuggestion>) => void;
  onUploadHostPhoto: (role: "host" | "friend") => void;
}

export function ImageSuggestionModal({
  open,
  suggestions,
  photoAssets,
  suggestLoading,
  suggestError,
  onClose,
  onRequestNewSuggestions,
  onApproveSuggestion,
  onRejectSuggestion,
  onUpdateSuggestion,
  onUploadHostPhoto,
}: ImageSuggestionModalProps) {
  const [topicNote, setTopicNote] = useState("");
  if (!open) return null;

  const hasHost = photoAssets.some((p) => p.role === "host");
  const hasFriend = photoAssets.some((p) => p.role === "friend");
  const activeList = suggestions.filter((s) => s.status !== "rejected");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs"
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="img-sug-modal-title"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#121620] border border-white/[0.1] rounded-xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0E121A] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ImagePlus className="w-4 h-4 text-amber-400 shrink-0" />
            <h2
              id="img-sug-modal-title"
              className="text-sm sm:text-base font-bold text-slate-50 truncate"
            >
              پیشنهاد عکس هوشمند (نیازمند اجازه شما)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره پیشنهاد عکس"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <p className="text-xs leading-6 text-slate-300">
            من هیچ عکسی را بدون اجازه شما نمی‌سازم و روی ویدیو نمی‌گذارم. هر پیشنهادی را که دوست داشتی تأیید کن تا ساخته و روی همان لحظه در تایم‌لاین قرار بگیره.
          </p>

          {/* Host / Friend quick reference photo strip */}
          <div className="p-3 rounded-lg bg-[#0D1016] border border-white/[0.07] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-200">
                عکس مرجع شما و دوستتون برای ساخت عکس‌های بامزه
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUploadHostPhoto("host")}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white/[0.07] hover:bg-white/[0.12] text-slate-100 rounded-md cursor-pointer"
                >
                  <Upload className="w-3 h-3 text-amber-400" />
                  {hasHost ? "تغییر عکس من" : "آپلود عکس من"}
                </button>
                <button
                  type="button"
                  onClick={() => onUploadHostPhoto("friend")}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white/[0.07] hover:bg-white/[0.12] text-slate-100 rounded-md cursor-pointer"
                >
                  <Upload className="w-3 h-3 text-sky-400" />
                  {hasFriend ? "تغییر عکس رفیقم" : "آپلود عکس رفیقم"}
                </button>
              </div>
            </div>
            {photoAssets.filter((p) => p.role !== "topic").length > 0 && (
              <div className="flex items-center gap-2 pt-1 overflow-x-auto">
                {photoAssets
                  .filter((p) => p.role !== "topic")
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-1.5 bg-[#171B24] border border-white/[0.08] rounded-md px-2 py-1 shrink-0"
                    >
                      <img
                        src={p.dataUrl}
                        alt={p.label}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded object-cover"
                      />
                      <span className="text-[11px] text-slate-200">{p.label}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Ask for new suggestions */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (suggestLoading) return;
              onRequestNewSuggestions(topicNote.trim());
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={topicNote}
              onChange={(e) => setTopicNote(e.target.value)}
              placeholder="موضوع دلخواه (مثلاً: لحظه‌ای که سر خرید با رفیقم کل‌کل می‌کنیم)..."
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#171B24] border border-white/[0.09] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
            />
            <button
              type="submit"
              disabled={suggestLoading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-500/18 hover:bg-amber-500/28 border border-amber-500/40 text-amber-200 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {suggestLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              پیشنهاد جدید بگیر
            </button>
          </form>

          {suggestError && (
            <div className="p-2.5 text-xs text-red-200 bg-red-500/12 border border-red-500/30 rounded-lg">
              {suggestError}
            </div>
          )}

          {/* Suggestions list */}
          {activeList.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-lg border border-dashed border-white/[0.1] bg-[#0D1016] space-y-1.5">
              <p className="text-xs font-medium text-slate-300">
                فعلاً پیشنهاد بازی در صف نیست
              </p>
              <p className="text-[11px] text-slate-500">
                می‌تونی بالا یک موضوع بنویسی و «پیشنهاد جدید بگیر» را بزنی یا از دستیار هوشمند بخواهی برای ویدیو ایده عکس بدهد.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeList.map((sug) => {
                const isGenerating = sug.status === "generating";
                const isAdded = sug.status === "added";
                return (
                  <div
                    key={sug.id}
                    className={`p-3.5 rounded-lg border space-y-2.5 ${
                      isAdded
                        ? "bg-emerald-500/10 border-emerald-500/35"
                        : "bg-[#171B24] border-white/[0.08]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-bold text-slate-100">
                          {sug.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          زمان نمایش:{" "}
                          <span className="font-mono-num text-amber-300">
                            {formatCompactClock(sug.time)}
                          </span>{" "}
                          · مدت:{" "}
                          <span className="font-mono-num">{sug.duration}s</span>
                        </div>
                      </div>
                      {isAdded && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          به تایم‌لاین اضافه شد
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-300 leading-5">
                      {sug.reason}
                    </p>

                    <div className="space-y-1.5">
                      <label className="block text-[10px] text-slate-400">
                        کپشن فارسی زیر عکس
                      </label>
                      <input
                        type="text"
                        value={sug.caption}
                        disabled={isGenerating || isAdded}
                        onChange={(e) =>
                          onUpdateSuggestion(sug.id, { caption: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-[#0D1016] border border-white/[0.08] rounded-md text-slate-100"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[10px] text-slate-400">
                        شرح تصویر (قابل ویرایش قبل از ساخت)
                      </label>
                      <textarea
                        rows={2}
                        dir="ltr"
                        disabled={isGenerating || isAdded}
                        value={sug.visualPrompt}
                        onChange={(e) =>
                          onUpdateSuggestion(sug.id, {
                            visualPrompt: e.target.value,
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-[11px] font-mono-num bg-[#0D1016] border border-white/[0.08] rounded-md text-slate-200 resize-none"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sug.includeHosts}
                        disabled={isGenerating || isAdded}
                        onChange={(e) =>
                          onUpdateSuggestion(sug.id, {
                            includeHosts: e.target.checked,
                          })
                        }
                        className="accent-amber-500 rounded"
                      />
                      <span>
                        استفاده از عکس من و رفیقم (در صورت آپلود) به‌عنوان مرجع چهره
                      </span>
                    </label>

                    {sug.error && (
                      <div className="p-2 text-[11px] text-red-200 bg-red-500/12 border border-red-500/30 rounded-md">
                        {sug.error}
                      </div>
                    )}

                    {!isAdded && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => onApproveSuggestion(sug)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#0B0D11] rounded-lg cursor-pointer"
                        >
                          {isGenerating ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              در حال ساخت تصویر...
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              اجازه می‌دم، بساز و اضافه کن
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => onRejectSuggestion(sug.id)}
                          className="py-2 px-3 text-xs font-medium bg-white/[0.06] hover:bg-red-500/20 text-slate-300 hover:text-red-200 rounded-lg cursor-pointer"
                        >
                          فعلاً نه
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/[0.08] bg-[#0E121A] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 rounded-lg cursor-pointer"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
