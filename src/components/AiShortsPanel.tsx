import { useRef, useState } from "react";
import {
  Check,
  Download,
  Flame,
  Layers,
  Loader2,
  Play,
  Scissors,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import type {
  ChannelModeId,
  ShortsCandidate,
  TextOverlay,
  VideoSegment,
} from "../types/editor";
import {
  getShortsStyleLabel,
  normalizeShortsCandidate,
  trimShortsCandidate,
} from "../utils/shortsPlanner";
import { postAiJson } from "../utils/aiClient";
import { formatTime } from "../utils/time";

interface AiShortsPanelProps {
  duration: number;
  channelMode: ChannelModeId;
  segments: VideoSegment[];
  textOverlays: TextOverlay[];
  injectedHookText: string | null;
  onClearInjectedHook: () => void;
  candidates: ShortsCandidate[];
  onCandidatesChange: (next: ShortsCandidate[]) => void;
  onPreviewRange: (start: number, end: number) => void;
  onTransferShortToTimeline: (candidate: ShortsCandidate) => void;
  onExportShort: (candidate: ShortsCandidate) => void;
  captureKeyframes?: () => Promise<Array<{ time: number; dataUrl: string }>>;
}

export function AiShortsPanel({
  duration,
  channelMode,
  segments,
  textOverlays,
  injectedHookText,
  onClearInjectedHook,
  candidates,
  onCandidatesChange,
  onPreviewRange,
  onTransferShortToTimeline,
  onExportShort,
  captureKeyframes,
}: AiShortsPanelProps) {
  const [count, setCount] = useState(4);
  const [minDur, setMinDur] = useState(15);
  const [maxDur, setMaxDur] = useState(50);
  const [customPrompt, setCustomPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const safeDur = Math.max(5, duration);

  const handleGenerate = async () => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    setSummary(null);

    try {
      const keyframes = captureKeyframes ? await captureKeyframes().catch(() => []) : [];
      const data = await postAiJson<{
        summary?: string;
        shorts?: Partial<ShortsCandidate>[];
      }>(
        "/api/ai-shorts",
        {
          duration: safeDur,
          channelMode,
          count,
          minDurationSec: minDur,
          maxDurationSec: maxDur,
          customPrompt,
          preferredHook: injectedHookText || "",
          segments: segments.map((s) => ({
            start: s.start,
            end: s.end,
            label: s.label,
            category: s.category,
            keep: s.keep,
          })),
          subtitles: textOverlays.map((t) => ({
            start: t.start,
            end: t.end,
            text: t.text,
          })),
          keyframes,
        },
        { signal: ctrl.signal, contextLabel: "شورتز ساز" }
      );
      const list = Array.isArray(data?.shorts)
        ? data.shorts.map((raw: Partial<ShortsCandidate>, i: number) =>
            normalizeShortsCandidate(raw, safeDur, i, Math.min(minDur, safeDur), Math.min(maxDur, safeDur))
          )
        : [];
      if (list.length === 0) {
        setError("مدل هوش مصنوعی ایده‌ای برنگرداند. دوباره امتحان کنید یا توضیح بیشتری بدهید.");
        return;
      }
      onCandidatesChange(list);
      setSummary(String(data?.summary || `${list.length} ایده شورت آماده شد.`));
      setExpandedId(list[0].id);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") {
        setError("تحلیل شورتز توسط کاربر متوقف شد.");
      } else {
        setError(
          err instanceof Error && err.message
            ? err.message
            : "خطا در ارتباط با سرور هوش مصنوعی."
        );
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const updateOne = (id: string, patch: (c: ShortsCandidate) => ShortsCandidate) => {
    onCandidatesChange(candidates.map((c) => (c.id === id ? patch(c) : c)));
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Scissors className="w-4 h-4 text-sky-400" />
          <h2 className="text-[13px] font-bold text-slate-100">
            AI Shorts Maker | سازنده هوشمند شورتز
          </h2>
        </div>
        <p className="text-[11px] leading-5 text-slate-400">
          ویدیو را تحلیل کن و بهترین لحظات را به شورتزهای عمودی ۹:۱۶ قابل پیش‌نمایش، ویرایش، انتقال به تایم‌لاین و خروجی جداگانه MP4 تبدیل کن.
        </p>
      </div>

      {injectedHookText && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-rose-300 flex items-center gap-1">
              <Flame className="w-3 h-3" />
              قلاب متصل از Hook &amp; Retention Studio:
            </p>
            <p className="text-xs text-slate-100 mt-0.5 leading-5">{injectedHookText}</p>
          </div>
          <button
            type="button"
            onClick={onClearInjectedHook}
            className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="حذف قلاب متصل"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Generator Settings */}
      <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.07] space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-1">
            <span className="block text-[10px] text-slate-400">تعداد شورت</span>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full px-2 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs text-slate-100 font-mono-num"
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] text-slate-400">حداقل (ثانیه)</span>
            <input
              type="number"
              min={8}
              max={45}
              value={minDur}
              onChange={(e) => setMinDur(Number(e.target.value))}
              className="w-full px-2 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs text-slate-100 font-mono-num"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] text-slate-400">حداکثر (ثانیه)</span>
            <input
              type="number"
              min={15}
              max={90}
              value={maxDur}
              onChange={(e) => setMaxDur(Number(e.target.value))}
              className="w-full px-2 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs text-slate-100 font-mono-num"
            />
          </label>
        </div>

        <textarea
          rows={2}
          value={customPrompt}
          onChange={(e) => setCustomPrompt(e.target.value)}
          placeholder="تمرکز دلخواه (مثلاً: لحظات خنده‌دار دونفره، گل‌های آخر یا واکنش‌های شوک)..."
          className="w-full px-3 py-2 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none focus:border-sky-400/60"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold bg-sky-500 hover:bg-sky-400 text-[#0B0D11] rounded-lg transition-colors cursor-pointer disabled:opacity-60 min-h-[40px]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                در حال کشف بهترین شورتز...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                تحلیل و ساخت پیشنهاد شورتز
              </>
            )}
          </button>
          {loading && (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1 px-3 py-2.5 text-xs font-semibold text-red-200 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg cursor-pointer min-h-[40px]"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              توقف
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-6">
          {error}
        </div>
      )}

      {summary && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-200 leading-5">
          {summary}
        </div>
      )}

      {/* Candidates list */}
      {candidates.length === 0 ? (
        <div className="p-5 rounded-xl bg-[#141822]/60 border border-dashed border-white/[0.1] text-center space-y-1.5">
          <p className="text-xs font-medium text-slate-300">هنوز شورت پیشنهادی ساخته نشده</p>
          <p className="text-[11px] text-slate-500 leading-5">
            روی دکمه تحلیل کلیک کن تا هوش مصنوعی بر اساس پلان‌ها، زیرنویس‌ها و فریم‌های ویدیو چند ایده متنوع بسازد.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {candidates.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  item.status === "approved"
                    ? "bg-emerald-500/[0.06] border-emerald-500/40"
                    : item.status === "rejected"
                    ? "bg-[#11141B] border-white/[0.05] opacity-60"
                    : "bg-[#141822] border-white/[0.08]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                  className="w-full p-3 text-right cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-slate-100 truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {getShortsStyleLabel(item.style)} ·{" "}
                        <span className="font-mono-num text-amber-300">
                          {formatTime(item.start)}–{formatTime(item.end)}
                        </span>{" "}
                        (<span className="font-mono-num">{Math.round(item.targetDuration)}s</span>)
                      </p>
                    </div>
                    <span className="text-[11px] font-mono-num font-bold text-sky-300 shrink-0">
                      تخمین {item.estimatedScore}
                    </span>
                  </div>
                </button>

                {expanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-white/[0.06] space-y-3">
                    <p className="text-[11px] text-slate-300 leading-5">{item.reason}</p>

                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">متن قلاب شروع شورت</span>
                      <input
                        type="text"
                        value={item.hookLine}
                        onChange={(e) =>
                          updateOne(item.id, (c) => ({ ...c, hookLine: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs text-slate-100"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-400">شروع</span>
                          <span className="font-mono-num text-amber-300">{formatTime(item.start)}</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, safeDur - 3)}
                          step={0.5}
                          value={item.start}
                          onChange={(e) =>
                            updateOne(item.id, (c) =>
                              trimShortsCandidate(c, Number(e.target.value), c.end, safeDur)
                            )
                          }
                          className="w-full studio-slider"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-400">پایان</span>
                          <span className="font-mono-num text-amber-300">{formatTime(item.end)}</span>
                        </div>
                        <input
                          type="range"
                          min={Math.min(safeDur, item.start + 3)}
                          max={safeDur}
                          step={0.5}
                          value={item.end}
                          onChange={(e) =>
                            updateOne(item.id, (c) =>
                              trimShortsCandidate(c, c.start, Number(e.target.value), safeDur)
                            )
                          }
                          className="w-full studio-slider"
                        />
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-400">
                      موزیک پیشنهادی: <span className="text-slate-200">{item.musicMood}</span> ·{" "}
                      کپشن: <span className="font-mono-num">{item.captions.length}</span> · میم:{" "}
                      <span className="font-mono-num">{item.memes.length}</span> · SFX:{" "}
                      <span className="font-mono-num">{item.sfx.length}</span>
                    </p>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPreviewRange(item.start, item.end)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-100 rounded-lg cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        پیش‌نمایش
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateOne(item.id, (c) => ({ ...c, status: "approved" }))
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 rounded-lg cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        تأیید
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateOne(item.id, (c) => ({ ...c, status: "rejected" }))
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium bg-red-500/10 hover:bg-red-500/20 text-red-300 rounded-lg cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        رد
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onTransferShortToTimeline(item)}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        انتقال به تایم‌لاین ۹:۱۶
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportShort(item)}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-2 text-[11px] font-bold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-500/40 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        خروجی MP4 شورت
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
