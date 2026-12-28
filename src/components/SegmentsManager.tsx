import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Lock,
  LockOpen,
  Play,
  Plus,
  RefreshCw,
  Rewind,
  RotateCcw,
  Snowflake,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  CATEGORY_LABELS as ALL_CATEGORY_LABELS,
  getCategoriesForMode,
} from "../data/channelModes";
import type {
  CameraMode,
  ChannelModeId,
  SegmentCategory,
  VideoSegment,
} from "../types/editor";
import { getOrderedSegments } from "../utils/exportPlanner";
import { getSegmentSpeedSummary } from "../utils/speedRamp";
import {
  formatCompactClock,
  getKeptDuration,
  parseTimeInput,
} from "../utils/time";

export const CATEGORY_LABELS: Record<SegmentCategory, string> = ALL_CATEGORY_LABELS;

export const CAM_MODE_LABELS: Record<CameraMode, string> = {
  pip: "تصویر + فیس‌کم",
  pip_zoom: "فیس‌کم بزرگ",
  facecam_full: "فیس‌کم تمام",
  gameplay_full: "فقط تصویر اصلی",
};

interface SegmentsManagerProps {
  channelMode: ChannelModeId;
  duration: number;
  targetMinutes: number;
  segments: VideoSegment[];
  selectedSegmentId: string | null;
  onSelectSegment: (id: string) => void;
  onSeekAndPlay: (time: number) => void;
  onToggleKeep: (id: string) => void;
  onRestoreAll: () => void;
  onAddManualRange: (
    fromSec: number,
    toSec: number,
    mode: "remove" | "keep",
    label: string,
    category: SegmentCategory
  ) => void;
  onUpdateCategory: (id: string, category: SegmentCategory) => void;
  onUpdateCamMode: (id: string, camMode: CameraMode) => void;
  onOpenSpeedRamp?: (id: string) => void;
  onToggleProtect?: (id: string) => void;
  onMoveSegment?: (id: string, direction: "up" | "down") => void;
  onDuplicateSegment?: (id: string) => void;
  onFreezeFrameSegment?: (id: string) => void;
  onToggleReverseSegment?: (id: string) => void;
  onReplaceSegmentMedia?: (id: string) => void;
  onRippleDeleteSegment?: (id: string) => void;
}

type StatusFilter = "all" | "kept" | "removed";

export function SegmentsManager({
  channelMode,
  duration,
  targetMinutes,
  segments,
  selectedSegmentId,
  onSelectSegment,
  onSeekAndPlay,
  onToggleKeep,
  onRestoreAll,
  onAddManualRange,
  onUpdateCategory,
  onUpdateCamMode,
  onOpenSpeedRamp,
  onToggleProtect,
  onMoveSegment,
  onDuplicateSegment,
  onFreezeFrameSegment,
  onToggleReverseSegment,
  onReplaceSegmentMedia,
  onRippleDeleteSegment,
}: SegmentsManagerProps) {
  const modeCategories = useMemo(
    () => getCategoriesForMode(channelMode),
    [channelMode]
  );
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [fromStr, setFromStr] = useState("00:00");
  const [toStr, setToStr] = useState("00:30");
  const [rangeLabel, setRangeLabel] = useState("");
  const [rangeCat, setRangeCat] = useState<SegmentCategory>("other");
  const [rangeErr, setRangeErr] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const keptSec = useMemo(() => getKeptDuration(segments), [segments]);
  const keptCount = useMemo(
    () => segments.filter((s) => s.keep).length,
    [segments]
  );
  const removedCount = segments.length - keptCount;

  const orderedSegments = useMemo(() => getOrderedSegments(segments), [segments]);
  const visible = useMemo(() => {
    if (filter === "kept") return orderedSegments.filter((s) => s.keep);
    if (filter === "removed") return orderedSegments.filter((s) => !s.keep);
    return orderedSegments;
  }, [filter, orderedSegments]);

  const targetSec = Math.max(60, targetMinutes * 60);
  const targetRatio = Math.min(100, (keptSec / targetSec) * 100);

  const handleApplyRange = (mode: "remove" | "keep") => {
    const from = parseTimeInput(fromStr);
    const to = parseTimeInput(toStr);
    if (from === null || to === null) {
      setRangeErr("زمان را مثل 01:12:30 یا 05:20 یا ثانیه وارد کنید.");
      return;
    }
    if (Math.abs(to - from) < 1) {
      setRangeErr("بازه انتخاب‌شده باید حداقل ۱ ثانیه باشد.");
      return;
    }
    const start = Math.min(duration, Math.min(from, to));
    const end = Math.min(duration, Math.max(from, to));
    if (end <= start) {
      setRangeErr("زمان واردشده خارج از مدت ویدیو است.");
      return;
    }
    setRangeErr(null);
    onAddManualRange(
      start,
      end,
      mode,
      rangeLabel.trim() || CATEGORY_LABELS[rangeCat],
      rangeCat
    );
    setShowAddForm(false);
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#0D1016]">
      {/* Summary & Target bar */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.07] bg-[#11141B] space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-white/[0.04] p-0.5 rounded-lg">
            {(
              [
                { id: "all", label: `همه (${segments.length})` },
                { id: "kept", label: `نگه‌داشته (${keptCount})` },
                { id: "removed", label: `حذف‌شده (${removedCount})` },
              ] as Array<{ id: StatusFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? tab.id === "removed"
                      ? "bg-red-500/20 text-red-200"
                      : "bg-amber-500 text-[#0B0D11] font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {removedCount > 0 && (
              <button
                type="button"
                onClick={onRestoreAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 bg-emerald-500/12 hover:bg-emerald-500/20 rounded-md cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                برگرداندن همه
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 bg-amber-500/12 hover:bg-amber-500/22 border border-amber-500/30 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              بازه دقیق
            </button>
          </div>
        </div>

        {/* Target duration bar */}
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="whitespace-nowrap">
            خروجی:{" "}
            <strong className="font-mono-num text-emerald-400">
              {formatCompactClock(keptSec)}
            </strong>{" "}
            / هدف{" "}
            <span className="font-mono-num text-slate-300">
              {targetMinutes}:00
            </span>
          </span>
          <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden min-w-[60px]">
            <div
              style={{ width: `${targetRatio}%` }}
              className={`h-full transition-[width] duration-200 ${
                keptSec > targetSec * 1.15 ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
          </div>
        </div>

        {/* Collapsible manual time range input */}
        {showAddForm && (
          <div className="pt-2 border-t border-white/[0.07] space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="space-y-1">
                <label className="block text-[10px] text-slate-400">
                  از (مثلاً 01:12:00)
                </label>
                <input
                  type="text"
                  value={fromStr}
                  onChange={(e) => setFromStr(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono-num bg-[#171B24] border border-white/[0.1] rounded-lg text-slate-100"
                  placeholder="00:00"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] text-slate-400">
                  تا (مثلاً 01:14:30)
                </label>
                <input
                  type="text"
                  value={toStr}
                  onChange={(e) => setToStr(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono-num bg-[#171B24] border border-white/[0.1] rounded-lg text-slate-100"
                  placeholder="00:30"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] text-slate-400">دسته‌بندی</label>
                <select
                  value={rangeCat}
                  onChange={(e) => setRangeCat(e.target.value as SegmentCategory)}
                  className="w-full px-2 py-2 text-xs bg-[#171B24] border border-white/[0.1] rounded-lg text-slate-100"
                >
                  {(modeCategories.includes(rangeCat)
                    ? modeCategories
                    : [...modeCategories, rangeCat]
                  ).map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] text-slate-400">عنوان</label>
                <input
                  type="text"
                  value={rangeLabel}
                  onChange={(e) => setRangeLabel(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-[#171B24] border border-white/[0.1] rounded-lg text-slate-100"
                  placeholder="گل دوم..."
                />
              </div>
            </div>
            {rangeErr && (
              <p className="text-[11px] text-red-300">{rangeErr}</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleApplyRange("keep")}
                className="py-2 text-xs font-semibold rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/35 text-emerald-200 cursor-pointer"
              >
                نگه داشتن این بازه
              </button>
              <button
                type="button"
                onClick={() => handleApplyRange("remove")}
                className="py-2 text-xs font-semibold rounded-lg bg-red-500/18 hover:bg-red-500/28 border border-red-500/35 text-red-200 cursor-pointer"
              >
                حذف کردن این بازه
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Segment List */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
        {visible.length === 0 ? (
          <div className="py-8 px-4 text-center text-xs text-slate-500">
            {filter === "removed"
              ? "هیچ بخش حذف‌شده‌ای وجود ندارد."
              : "بخشی با این فیلتر پیدا نشد."}
          </div>
        ) : (
          visible.map((seg) => {
            const isSelected = seg.id === selectedSegmentId;
            const cat = seg.category || "other";
            const dur = Math.max(0, seg.end - seg.start);

            return (
              <div
                key={seg.id}
                onClick={() => onSelectSegment(seg.id)}
                className={`px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                  !seg.keep
                    ? "bg-red-950/15 hover:bg-red-950/25"
                    : isSelected
                    ? "bg-amber-500/10"
                    : "hover:bg-white/[0.03]"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-xs font-semibold truncate ${
                        seg.keep ? "text-slate-100" : "text-red-200/80 line-through"
                      }`}
                    >
                      {seg.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="font-mono-num text-slate-300">
                      {formatCompactClock(seg.start)}–{formatCompactClock(seg.end)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{formatCompactClock(dur)}</span>
                    <span aria-hidden="true">·</span>
                    <select
                      value={cat}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateCategory(seg.id, e.target.value as SegmentCategory)
                      }
                      className="bg-transparent text-amber-300/90 text-[11px] focus:outline-none cursor-pointer"
                    >
                      {(modeCategories.includes(cat)
                        ? modeCategories
                        : [...modeCategories, cat]
                      ).map((c) => (
                        <option
                          key={c}
                          value={c}
                          className="bg-[#131720] text-slate-100"
                        >
                          {CATEGORY_LABELS[c]}
                        </option>
                      ))}
                    </select>
                    <span aria-hidden="true">·</span>
                    <select
                      value={seg.camMode || "pip"}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateCamMode(seg.id, e.target.value as CameraMode)
                      }
                      className="bg-transparent text-sky-300/90 text-[11px] focus:outline-none cursor-pointer"
                    >
                      {(Object.keys(CAM_MODE_LABELS) as CameraMode[]).map(
                        (cm) => (
                          <option
                            key={cm}
                            value={cm}
                            className="bg-[#131720] text-slate-100"
                          >
                            {CAM_MODE_LABELS[cm]}
                          </option>
                        )
                      )}
                    </select>
                    {seg.speedRamp?.enabled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">
                          رمپ{" "}
                          <span className="font-mono-num">
                            {getSegmentSpeedSummary(seg)}
                          </span>
                        </span>
                      </>
                    )}
                    {seg.freezeFrame && (
                      <span className="px-1 py-0.2 rounded bg-cyan-500/20 text-cyan-200 text-[10px]">
                        فریز
                      </span>
                    )}
                    {seg.reversed && (
                      <span className="px-1 py-0.2 rounded bg-fuchsia-500/20 text-fuchsia-200 text-[10px]">
                        معکوس
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onMoveSegment && (
                    <div className="hidden sm:flex flex-col gap-0.5">
                      <button
                        type="button"
                        disabled={orderedSegments[0]?.id === seg.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveSegment(seg.id, "up");
                        }}
                        aria-label={`بالا بردن ${seg.label}`}
                        title="جابجایی به جلو در خروجی"
                        className="p-0.5 text-slate-400 hover:text-amber-300 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={orderedSegments[orderedSegments.length - 1]?.id === seg.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveSegment(seg.id, "down");
                        }}
                        aria-label={`پایین آوردن ${seg.label}`}
                        title="جابجایی به عقب در خروجی"
                        className="p-0.5 text-slate-400 hover:text-amber-300 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {onToggleProtect && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleProtect(seg.id);
                      }}
                      aria-label={seg.protected ? `باز کردن قفل ${seg.label}` : `محافظت از ${seg.label}`}
                      title={
                        seg.protected
                          ? "محافظت‌شده (تدوین هوشمند نمی‌تواند این بخش را حذف کند)"
                          : "قفل کردن در برابر حذف خودکار هوش مصنوعی"
                      }
                      className={`p-2 rounded-lg cursor-pointer transition-colors ${
                        seg.protected
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-white/[0.05] text-slate-400 hover:text-amber-300 hover:bg-white/[0.1]"
                      }`}
                    >
                      {seg.protected ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <LockOpen className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  {onOpenSpeedRamp && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenSpeedRamp(seg.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-2 text-[11px] font-mono-num rounded-lg cursor-pointer transition-colors ${
                        seg.speedRamp?.enabled
                          ? "bg-amber-500/18 text-amber-300 border border-amber-500/35"
                          : "bg-white/[0.05] text-slate-300 hover:text-amber-300 hover:bg-white/[0.1]"
                      }`}
                      title="تنظیم سرعت تدریجی (Speed Ramp)"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        {getSegmentSpeedSummary(seg)}
                      </span>
                    </button>
                  )}

                  {onDuplicateSegment && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateSegment(seg.id);
                      }}
                      className="hidden md:inline-flex p-2 text-slate-300 hover:text-amber-300 bg-white/[0.05] hover:bg-white/[0.1] rounded-lg cursor-pointer"
                      title="کپی / تکثیر این بخش"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {onFreezeFrameSegment && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onFreezeFrameSegment(seg.id);
                      }}
                      className={`hidden md:inline-flex p-2 rounded-lg cursor-pointer ${
                        seg.freezeFrame
                          ? "bg-cyan-500/25 text-cyan-200 border border-cyan-500/40"
                          : "bg-white/[0.05] text-slate-300 hover:text-cyan-300 hover:bg-white/[0.1]"
                      }`}
                      title="فریز فریم"
                    >
                      <Snowflake className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {onToggleReverseSegment && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleReverseSegment(seg.id);
                      }}
                      className={`hidden md:inline-flex p-2 rounded-lg cursor-pointer ${
                        seg.reversed
                          ? "bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-500/40"
                          : "bg-white/[0.05] text-slate-300 hover:text-fuchsia-300 hover:bg-white/[0.1]"
                      }`}
                      title="پخش معکوس (Reverse)"
                    >
                      <Rewind className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {onReplaceSegmentMedia && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReplaceSegmentMedia(seg.id);
                      }}
                      className="hidden lg:inline-flex p-2 text-slate-300 hover:text-sky-300 bg-white/[0.05] hover:bg-white/[0.1] rounded-lg cursor-pointer"
                      title="جایگزینی عنوان/منبع"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {onRippleDeleteSegment && segments.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRippleDeleteSegment(seg.id);
                      }}
                      className="hidden lg:inline-flex p-2 text-red-300/80 hover:text-red-200 bg-red-500/10 hover:bg-red-500/20 rounded-lg cursor-pointer"
                      title="حذف کامل (Ripple Delete)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeekAndPlay(seg.start);
                    }}
                    className="p-2 text-slate-300 hover:text-amber-300 bg-white/[0.05] hover:bg-white/[0.1] rounded-lg cursor-pointer"
                    title="پخش از اینجا"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleKeep(seg.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
                      seg.keep
                        ? "bg-white/[0.06] hover:bg-red-500/20 text-slate-200 hover:text-red-200"
                        : "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/35"
                    }`}
                  >
                    {seg.keep ? (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        بازگردانی
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
