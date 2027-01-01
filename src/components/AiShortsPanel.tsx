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
  WifiOff,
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
import {
  buildOfflineShortsCandidates,
  isOfflineOrQuotaError,
} from "../utils/offlineAiEngine";
import { formatTime } from "../utils/time";

interface AiShortsPanelProps {
  duration: number;
  channelMode: ChannelModeId;
  segments: VideoSegment[];
  textOverlays: TextOverlay[];
  injectedHookText: string | null;
  offlineMode?: boolean;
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
  offlineMode = false,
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
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const safeDur = Math.max(5, duration);

  const runOfflineShortsFallback = (note: string) => {
    const list = buildOfflineShortsCandidates({
      duration: safeDur,
      count,
      minDur: Math.min(minDur, safeDur),
      maxDur: Math.min(maxDur, safeDur),
      segments,
      topic: topic.trim(),
      description: description.trim(),
    });
    // Add transitions & styled caption defaults for Shorts polish
    const enriched: ShortsCandidate[] = list.map((item, idx) => ({
      ...item,
      captions: item.captions.map((c, ci) => ({
        ...c,
        style: ci === 0 ? "bold_pop" : "neon_glow",
        customColor: ci % 2 === 0 ? "#FBBF24" : "#F8FAFC",
        fontFamily: ci === 0 ? "Lalezar" : "Vazirmatn",
        scale: ci === 0 ? 1.18 : 1.04,
        animIn: ci === 0 ? "elastic_pop" : "whip_zoom",
        animOut: "fade",
      })),
      transitions: [
        {
          timeOffset: Number(Math.max(1, item.targetDuration * 0.35).toFixed(2)),
          transition: idx % 2 === 0 ? "zoom_punch" : "neon_sweep",
          label: idx % 2 === 0 ? "زوم پانچ" : "جاروب نئون",
        },
        {
          timeOffset: Number(Math.max(2, item.targetDuration * 0.72).toFixed(2)),
          transition: "whip_left",
          label: "ویپ سریع",
        },
      ],
    }));
    onCandidatesChange(enriched);
    setExpandedId(enriched[0]?.id || null);
    setOfflineNote(note);
    setSummary(`${enriched.length} شورت وایرال با میم جدید، صداگذاری، ترنزیشن و متن استایل‌دار آماده شد.`);
  };

  const handleGenerate = async () => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    setOfflineNote(null);
    setSummary(null);

    if (offlineMode) {
      runOfflineShortsFallback(
        "حالت بکاپ آفلاین فعال است — شورت‌ها با موتور محلی و میم‌های جدید ساخته شدند."
      );
      setLoading(false);
      return;
    }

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
          topic: topic.trim(),
          description: description.trim(),
          customPrompt: description.trim(),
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
        runOfflineShortsFallback("پاسخی از سرور دریافت نشد — با موتور محلی شورت‌ها آماده شدند.");
        return;
      }
      onCandidatesChange(list);
      setSummary(String(data?.summary || `${list.length} ایده شورت آماده شد.`));
      setExpandedId(list[0].id);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") {
        setError("تحلیل شورتز توسط کاربر متوقف شد.");
      } else if (isOfflineOrQuotaError(err)) {
        runOfflineShortsFallback(
          "اتصال ابری در دسترس نبود — به‌طور خودکار با موتور محلی و میم‌های جدید ساخته شد."
        );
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
    <div className="p-2.5 space-y-2.5 pb-6 text-amber-50/90" data-testid="ai-shorts-panel">
      {/* Compact Header */}
      <div className="rounded-xl px-2.5 py-2 bg-gradient-to-br from-[#2B1A14] to-[#1A120E] border border-orange-400/25 flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-orange-500/20 border border-orange-400/40 flex items-center justify-center shrink-0">
          <Scissors className="w-4 h-4 text-orange-300" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xs font-extrabold text-[#FBF4ED] truncate">
            استودیوی شورتز ساز هوشمند ۹:۱۶
          </h2>
          <p className="text-[10px] leading-4 text-amber-100/65 truncate">
            با میم‌های جدید، سوند افکت، ترنزیشن و متن رنگی استایل‌دار.
          </p>
        </div>
      </div>

      {injectedHookText && (
        <div className="p-2 rounded-xl bg-rose-500/12 border border-rose-400/30 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-rose-300 flex items-center gap-1">
              <Flame className="w-3 h-3" />
              قلاب متصل:
            </p>
            <p className="text-[11px] text-amber-50 mt-0.5 leading-4">{injectedHookText}</p>
          </div>
          <button
            type="button"
            onClick={onClearInjectedHook}
            className="p-1 text-amber-100/50 hover:text-white cursor-pointer shrink-0"
            aria-label="حذف قلاب متصل"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Generator Settings + Topic & Description */}
      <div className="p-2.5 rounded-xl bg-[#1B130F] border border-amber-200/12 space-y-2">
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-amber-200">موضوع اصلی شورتز</span>
          <input
            type="text"
            data-testid="shorts-topic-input"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="مثلاً: لحظات خنده‌دار بازی یا نکته طلایی موبایل"
            className="w-full h-9 px-2.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-orange-400/70"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-amber-100/80">توضیحات، سبک متن و میم</span>
          <textarea
            data-testid="shorts-desc-input"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="مثلاً: ریتم تند، میم شوک ایرانی و انگلیسی، تیتر زرد بزرگ لاله‌زار و ترنزیشن پانچ..."
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 resize-none focus:outline-none focus:border-orange-400/70"
          />
        </label>

        <div className="grid grid-cols-3 gap-1.5">
          <label className="space-y-0.5">
            <span className="block text-[10px] text-amber-100/60">تعداد</span>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full px-2 py-1 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] font-mono-num"
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-0.5">
            <span className="block text-[10px] text-amber-100/60">حداقل (ث)</span>
            <input
              type="number"
              min={8}
              max={45}
              value={minDur}
              onChange={(e) => setMinDur(Number(e.target.value))}
              className="w-full px-2 py-1 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] font-mono-num"
            />
          </label>
          <label className="space-y-0.5">
            <span className="block text-[10px] text-amber-100/60">حداکثر (ث)</span>
            <input
              type="number"
              min={15}
              max={90}
              value={maxDur}
              onChange={(e) => setMaxDur(Number(e.target.value))}
              className="w-full px-2 py-1 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] font-mono-num"
            />
          </label>
        </div>

        <div className="flex items-center gap-1.5 pt-0.5">
          <button
            type="button"
            data-testid="shorts-generate-btn"
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-extrabold bg-gradient-to-l from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-[#140D08] rounded-lg transition-colors cursor-pointer disabled:opacity-60 min-h-[42px]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                در حال ساخت شورتز...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {offlineMode ? "ساخت شورت با هوش محلی" : "تحلیل و ساخت شورتز هوشمند"}
              </>
            )}
          </button>
          {loading && (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1 px-2.5 py-2.5 text-xs font-semibold text-red-200 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg cursor-pointer min-h-[42px]"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          )}
        </div>
      </div>

      {offlineNote && (
        <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-500/12 border border-amber-400/30 text-[10px] text-amber-100 leading-4">
          <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
          <span>{offlineNote}</span>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-xl bg-red-500/12 border border-red-500/30 text-xs text-red-200 leading-5">
          {error}
        </div>
      )}

      {summary && (
        <div className="p-2 rounded-xl bg-emerald-500/12 border border-emerald-400/25 text-[11px] text-emerald-200 leading-5">
          {summary}
        </div>
      )}

      {/* Candidates list */}
      {candidates.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#1A130F]/70 border border-dashed border-amber-200/[0.14] text-center space-y-1">
          <p className="text-xs font-semibold text-amber-100/85">هنوز شورت پیشنهادی ساخته نشده</p>
          <p className="text-[10px] text-amber-100/50 leading-5">
            موضوع و توضیحات را بنویس و دکمه ساخت را بزن تا چند شورت با میم، سوند افکت، ترنزیشن و متن رنگی آماده شود.
          </p>
        </div>
      ) : (
        <div className="space-y-2" data-testid="shorts-candidates-list">
          {candidates.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  item.status === "approved"
                    ? "bg-emerald-500/[0.06] border-emerald-500/40"
                    : item.status === "rejected"
                    ? "bg-[#150F0C] border-white/[0.05] opacity-60"
                    : "bg-[#1C1410] border-amber-200/[0.12]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                  className="w-full p-2.5 text-right cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-[#FBF4ED] truncate">{item.title}</p>
                      <p className="text-[10px] text-amber-100/60">
                        {getShortsStyleLabel(item.style)} ·{" "}
                        <span className="font-mono-num text-amber-300">
                          {formatTime(item.start)}–{formatTime(item.end)}
                        </span>{" "}
                        (<span className="font-mono-num">{Math.round(item.targetDuration)}s</span>)
                      </p>
                    </div>
                    <span className="text-[10px] font-mono-num font-bold text-orange-300 shrink-0">
                      تخمین {item.estimatedScore}
                    </span>
                  </div>
                </button>

                {expanded && (
                  <div className="px-2.5 pb-2.5 pt-2 border-t border-amber-200/[0.08] space-y-2.5">
                    <p className="text-[10px] text-amber-100/75 leading-4">{item.reason}</p>

                    <label className="block space-y-0.5">
                      <span className="text-[10px] text-amber-100/55">متن قلاب شروع شورت</span>
                      <input
                        type="text"
                        value={item.hookLine}
                        onChange={(e) =>
                          updateOne(item.id, (c) => ({ ...c, hookLine: e.target.value }))
                        }
                        className="w-full px-2 py-1.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED]"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-0.5">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-amber-100/60">شروع</span>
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
                      <div className="space-y-0.5">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-amber-100/60">پایان</span>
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

                    <p className="text-[10px] text-amber-100/65 leading-4">
                      کپشن استایل‌دار: <span className="font-mono-num text-amber-200">{item.captions.length}</span> · میم:{" "}
                      <span className="font-mono-num text-amber-200">{item.memes.length}</span> · SFX:{" "}
                      <span className="font-mono-num text-amber-200">{item.sfx.length}</span> · ترنزیشن:{" "}
                      <span className="font-mono-num text-amber-200">{item.transitions?.length || 0}</span>
                    </p>

                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => onPreviewRange(item.start, item.end)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 text-[10px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-[#FBF4ED] rounded-lg cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        پیش‌نمایش
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateOne(item.id, (c) => ({ ...c, status: "approved" }))
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 text-[10px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 rounded-lg cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        تأیید
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateOne(item.id, (c) => ({ ...c, status: "rejected" }))
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 text-[10px] font-medium bg-red-500/10 hover:bg-red-500/20 text-red-300 rounded-lg cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        رد
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onTransferShortToTimeline(item)}
                        className="inline-flex items-center justify-center gap-1 py-2 px-2 text-[10px] font-bold bg-amber-500 hover:bg-amber-400 text-[#120C08] rounded-lg cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        انتقال به تایم‌لاین ۹:۱۶
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportShort(item)}
                        className="inline-flex items-center justify-center gap-1 py-2 px-2 text-[10px] font-bold bg-orange-500/20 hover:bg-orange-500/30 text-orange-200 border border-orange-400/40 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        خروجی MP4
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
