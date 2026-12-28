import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Flame,
  Loader2,
  Plus,
  Scissors,
  Sparkles,
  Square,
  Zap,
} from "lucide-react";
import type {
  ChannelModeId,
  HookIntroPlan,
  HookSuggestion,
  RealYouTubeAnalyticsInput,
  RetentionBridgePhrase,
  RetentionDropPoint,
  RetentionReport,
  TextOverlay,
  VideoSegment,
} from "../types/editor";
import {
  buildLocalHeuristicReport,
  getHookCategoryLabel,
  getIntroStyleLabel,
  parseYouTubeRetentionInput,
} from "../utils/retentionAnalyzer";
import { formatTime } from "../utils/time";

type InnerTab = "hooks" | "intro" | "retention" | "report";

interface HookRetentionPanelProps {
  projectName: string;
  duration: number;
  channelMode: ChannelModeId;
  segments: VideoSegment[];
  textOverlays: TextOverlay[];
  report: RetentionReport | null;
  onReportChange: (next: RetentionReport) => void;
  onSendHookToShorts: (hookText: string) => void;
  onApplyIntroPlan: (plan: HookIntroPlan) => void;
  onAddBridgeToTimeline: (bridge: RetentionBridgePhrase) => void;
  onApplyDropFix: (drop: RetentionDropPoint) => void;
  onJumpToTime: (t: number) => void;
  captureKeyframes?: () => Promise<Array<{ time: number; dataUrl: string }>>;
}

export function HookRetentionPanel({
  projectName,
  duration,
  channelMode,
  segments,
  textOverlays,
  report,
  onReportChange,
  onSendHookToShorts,
  onApplyIntroPlan,
  onAddBridgeToTimeline,
  onApplyDropFix,
  onJumpToTime,
  captureKeyframes,
}: HookRetentionPanelProps) {
  const [innerTab, setInnerTab] = useState<InnerTab>("hooks");
  const [videoFormat, setVideoFormat] = useState<"long" | "short">("long");
  const [customGoal, setCustomGoal] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyticsRaw, setAnalyticsRaw] = useState("");
  const [manualAvd, setManualAvd] = useState("");
  const [manualApv, setManualApv] = useState("");
  const [manual30s, setManual30s] = useState("");
  const [realAnalytics, setRealAnalytics] = useState<RealYouTubeAnalyticsInput | undefined>(undefined);
  const [analyticsNotice, setAnalyticsNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const localFallback = useMemo(
    () => buildLocalHeuristicReport(segments, duration, realAnalytics),
    [segments, duration, realAnalytics]
  );
  const activeReport = report || localFallback;

  const handleAnalyze = async () => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    try {
      const keyframes = captureKeyframes ? await captureKeyframes().catch(() => []) : [];
      const res = await fetch("/api/ai-hook-retention", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          projectTitle: projectName,
          duration: Math.max(5, duration),
          videoFormat,
          channelMode,
          customGoal,
          realAnalytics,
          segments: segments.map((s) => ({
            start: s.start,
            end: s.end,
            label: s.label,
            category: s.category,
            keep: s.keep,
            effect: s.effect,
          })),
          subtitles: textOverlays.map((t) => ({
            start: t.start,
            end: t.end,
            text: t.text,
          })),
          keyframes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "تحلیل جذب مخاطب ناموفق بود.");
        return;
      }
      onReportChange({
        isEstimated: true,
        overallEstimatedScore: Number(data?.overallEstimatedScore) || 70,
        summary: String(data?.summary || "گزارش تحلیلی آماده شد."),
        criteria: Array.isArray(data?.criteria) ? data.criteria : localFallback.criteria,
        curve: localFallback.curve,
        hooks: Array.isArray(data?.hooks) ? data.hooks : [],
        introPlans: Array.isArray(data?.introPlans) ? data.introPlans : [],
        dropPoints: Array.isArray(data?.dropPoints) ? data.dropPoints : [],
        bridges: Array.isArray(data?.bridges) ? data.bridges : [],
        actionableFixes: Array.isArray(data?.actionableFixes) ? data.actionableFixes : [],
        realAnalytics,
        createdAt: Date.now(),
      });
      setInnerTab("hooks");
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") {
        setError("تحلیل توسط کاربر متوقف شد.");
      } else {
        setError("خطا در ارتباط با سرور هوش مصنوعی.");
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const handleApplyAnalytics = () => {
    const parsed = parseYouTubeRetentionInput(analyticsRaw, {
      averageViewDurationSec: manualAvd ? Number(manualAvd) : undefined,
      averagePercentViewed: manualApv ? Number(manualApv) : undefined,
      first30sRetentionPct: manual30s ? Number(manual30s) : undefined,
    });
    if (!parsed) {
      setAnalyticsNotice("فرمت CSV/JSON یا مقادیر عددی معتبر نیست.");
      return;
    }
    setRealAnalytics(parsed);
    setAnalyticsNotice("داده واقعی YouTube Analytics ثبت شد و در تحلیل بعدی لحاظ می‌شود.");
  };

  const hooks: HookSuggestion[] = activeReport.hooks || [];
  const introPlans: HookIntroPlan[] = activeReport.introPlans || [];
  const dropPoints: RetentionDropPoint[] = activeReport.dropPoints || [];
  const bridges: RetentionBridgePhrase[] = activeReport.bridges || [];

  return (
    <div className="space-y-4 pb-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-rose-400" />
          <h2 className="text-[13px] font-bold text-slate-100">
            Hook &amp; Retention Studio | جذب مخاطب
          </h2>
        </div>
        <p className="text-[11px] leading-5 text-slate-400">
          طراحی قلاب طبیعی، اینترو خودکار، جملات پل و بررسی نقاط افت ریتم متصل به AI Shorts و تایم‌لاین اصلی.
        </p>
      </div>

      {/* Run Analysis Box */}
      <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.07] space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setVideoFormat("long")}
            className={`py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${
              videoFormat === "long"
                ? "bg-amber-500/15 border-amber-500 text-amber-200"
                : "bg-[#0F1219] border-white/[0.08] text-slate-400"
            }`}
          >
            ویدیوی بلند یوتیوب
          </button>
          <button
            type="button"
            onClick={() => setVideoFormat("short")}
            className={`py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${
              videoFormat === "short"
                ? "bg-amber-500/15 border-amber-500 text-amber-200"
                : "bg-[#0F1219] border-white/[0.08] text-slate-400"
            }`}
          >
            YouTube Shorts
          </button>
        </div>

        <input
          type="text"
          value={customGoal}
          onChange={(e) => setCustomGoal(e.target.value)}
          placeholder="هدف یا نکته مهم (مثلاً: نگه داشتن مخاطب تا گل دقیقه ۸۵)..."
          className="w-full px-3 py-2 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400/60"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold bg-rose-500 hover:bg-rose-400 text-white rounded-lg cursor-pointer disabled:opacity-60 min-h-[40px]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                در حال تحلیل قلاب و ریتم...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                تولید قلاب و تحلیل نگه‌داشت
              </>
            )}
          </button>
          {loading && (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-1 px-3 py-2.5 text-xs font-semibold text-red-200 bg-red-500/20 border border-red-500/40 rounded-lg cursor-pointer min-h-[40px]"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 leading-5">
          {error}
        </div>
      )}

      {/* Inner tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0F1219] border border-white/[0.06]">
        {(
          [
            { id: "hooks", label: "قلاب‌ها" },
            { id: "intro", label: "اینترو" },
            { id: "retention", label: "ریتم و پل" },
            { id: "report", label: "گزارش" },
          ] as Array<{ id: InnerTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setInnerTab(t.id)}
            className={`py-1.5 text-[11px] font-semibold rounded-lg cursor-pointer transition-colors ${
              innerTab === t.id
                ? "bg-white/[0.1] text-amber-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Hooks */}
      {innerTab === "hooks" && (
        <div className="space-y-2.5">
          {hooks.length === 0 ? (
            <p className="text-[11px] text-slate-400 leading-6 p-4 rounded-xl bg-[#141822]/60 border border-dashed border-white/[0.08] text-center">
              روی «تولید قلاب و تحلیل نگه‌داشت» بزن تا گزینه‌های قلاب طبیعی فارسی متصل به محتوای واقعی ویدیو ساخته شوند.
            </p>
          ) : (
            hooks.map((h) => (
              <div
                key={h.id}
                className="p-3 rounded-xl bg-[#141822] border border-white/[0.08] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-rose-300 font-semibold">
                    {getHookCategoryLabel(h.category)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToTime(h.sourceTime)}
                    className="font-mono-num text-amber-300 hover:underline cursor-pointer"
                  >
                    {formatTime(h.sourceTime)}
                  </button>
                </div>
                <p className="text-xs font-bold text-slate-100 leading-6">«{h.text}»</p>
                <p className="text-[11px] text-slate-400 leading-5">
                  متن روی تصویر: <span className="text-slate-200">{h.onScreenText}</span>
                </p>
                <p className="text-[10px] text-slate-500 leading-4">{h.groundedReason}</p>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onSendHookToShorts(h.text)}
                    className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 rounded-lg cursor-pointer"
                  >
                    <Scissors className="w-3 h-3" />
                    ارسال به Shorts
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAddBridgeToTimeline({
                        id: `hook_txt_${h.id}`,
                        time: 0,
                        text: h.onScreenText || h.text,
                        paysOffAt: h.sourceTime,
                        reason: h.groundedReason,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    درج در ثانیه ۰
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Auto Intro Plans */}
      {innerTab === "intro" && (
        <div className="space-y-2.5">
          {introPlans.length === 0 ? (
            <p className="text-[11px] text-slate-400 leading-6 p-4 rounded-xl bg-[#141822]/60 border border-dashed border-white/[0.08] text-center">
              پس از اجرای تحلیل، سناریوهای آماده اینترو بدون لو دادن پایان در اینجا نمایش داده می‌شوند.
            </p>
          ) : (
            introPlans.map((plan, idx) => (
              <div
                key={`${plan.hookId}-${idx}`}
                className="p-3 rounded-xl bg-[#141822] border border-white/[0.08] space-y-2"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300">
                    {getIntroStyleLabel(plan.style)}
                  </span>
                  <span className="font-mono-num text-slate-400">
                    {Math.round(plan.totalDuration)}s
                  </span>
                </div>
                <p className="text-xs text-slate-100 leading-5">«{plan.hookText}»</p>
                <p className="text-[11px] text-slate-400">
                  تیتر روی تصویر: <span className="text-slate-200">{plan.onScreenHook}</span>
                </p>
                <div className="space-y-1 pt-1">
                  {plan.beats.slice(0, 4).map((b, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-[#0F1219] text-slate-300"
                    >
                      <span className="truncate">{b.label}</span>
                      <span className="font-mono-num text-slate-400 shrink-0 mr-2">
                        {formatTime(b.start)}–{formatTime(b.end)}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onApplyIntroPlan(plan)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0B0D11] rounded-lg cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  اعمال اینترو روی تایم‌لاین
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Retention Drops & Bridge Phrases */}
      {innerTab === "retention" && (
        <div className="space-y-3">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              نقاط ریسک افت مخاطب ({dropPoints.length})
            </h3>
            {dropPoints.length === 0 ? (
              <p className="text-[11px] text-slate-400 p-3 rounded-xl bg-[#141822]/60 border border-white/[0.06]">
                نقطه افت پرریسکی در ساختار فعلی شناسایی نشد.
              </p>
            ) : (
              dropPoints.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded-xl bg-[#141822] border border-white/[0.08] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className={`font-semibold ${
                        d.severity === "high"
                          ? "text-red-300"
                          : d.severity === "medium"
                          ? "text-amber-300"
                          : "text-slate-300"
                      }`}
                    >
                      ریسک {d.severity === "high" ? "بالا" : d.severity === "medium" ? "متوسط" : "کم"}
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToTime(d.time)}
                      className="font-mono-num text-amber-300 hover:underline cursor-pointer"
                    >
                      {formatTime(d.time)}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-5">{d.reason}</p>
                  <p className="text-[11px] text-slate-400 leading-5">{d.suggestion}</p>
                  <button
                    type="button"
                    onClick={() => onApplyDropFix(d)}
                    className="w-full py-1.5 text-[11px] font-semibold bg-white/[0.07] hover:bg-amber-500 hover:text-[#0B0D11] text-slate-100 rounded-lg cursor-pointer transition-colors"
                  >
                    اعمال پیشنهاد در تایم‌لاین
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.07]">
            <h3 className="text-xs font-semibold text-slate-200">
              جملات پل نگه‌دارنده ({bridges.length})
            </h3>
            {bridges.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                پس از تحلیل هوش مصنوعی، جملات پل طبیعی برای جلوگیری از خروج مخاطب نمایش داده می‌شوند.
              </p>
            ) : (
              bridges.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-[#141822] border border-white/[0.08] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-sky-300">پل کنجکاوی</span>
                    <button
                      type="button"
                      onClick={() => onJumpToTime(b.time)}
                      className="font-mono-num text-amber-300 hover:underline cursor-pointer"
                    >
                      {formatTime(b.time)} ← {formatTime(b.paysOffAt)}
                    </button>
                  </div>
                  <p className="text-xs text-slate-100 leading-5">«{b.text}»</p>
                  <p className="text-[10px] text-slate-500">{b.reason}</p>
                  <button
                    type="button"
                    onClick={() => onAddBridgeToTimeline(b)}
                    className="w-full py-1.5 text-[11px] font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 rounded-lg cursor-pointer"
                  >
                    افزودن متن پل روی تایم‌لاین
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Quality Report & Optional Real YouTube Analytics */}
      {innerTab === "report" && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-amber-400" />
                امتیاز تخمینی ساختار
              </span>
              <span className="font-mono-num text-lg font-black text-amber-400">
                {activeReport.overallEstimatedScore}/100
              </span>
            </div>
            <p className="text-[11px] leading-5 text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2">
              {realAnalytics
                ? "این گزارش تخمینی با داده واقعی YouTube Analytics واردشده توسط شما ترکیب شده است."
                : "تحلیل تخمینی است (بر پایه محتوا و تایم‌لاین) — داده واقعی YouTube Analytics متصل نیست."}
            </p>
            <p className="text-[11px] text-slate-300 leading-5">{activeReport.summary}</p>

            <div className="space-y-2 pt-2">
              {activeReport.criteria.map((c) => (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-200">{c.label}</span>
                    <span className="font-mono-num text-amber-300">{c.score}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(5, Math.min(100, c.score))}%` }}
                      className="h-full bg-amber-400 rounded-full"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">{c.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Real YouTube Analytics Input */}
          <div className="p-3 rounded-xl bg-[#141822] border border-white/[0.08] space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-200">
              ورود اختیاری آمار واقعی YouTube Studio
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="block text-[10px] text-slate-400">AVD (ثانیه)</span>
                <input
                  type="number"
                  value={manualAvd}
                  onChange={(e) => setManualAvd(e.target.value)}
                  placeholder="240"
                  className="w-full px-2 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs font-mono-num text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] text-slate-400">APV (%)</span>
                <input
                  type="number"
                  value={manualApv}
                  onChange={(e) => setManualApv(e.target.value)}
                  placeholder="48"
                  className="w-full px-2 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs font-mono-num text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] text-slate-400">۳۰ ثانیه اول %</span>
                <input
                  type="number"
                  value={manual30s}
                  onChange={(e) => setManual30s(e.target.value)}
                  placeholder="68"
                  className="w-full px-2 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-xs font-mono-num text-slate-100"
                />
              </label>
            </div>
            <textarea
              rows={2}
              value={analyticsRaw}
              onChange={(e) => setAnalyticsRaw(e.target.value)}
              placeholder="CSV یا JSON منحنی Audience Retention (مثلاً: 0,100 در خط اول و 50,54 در خط دوم)..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F1219] border border-white/[0.08] text-[11px] font-mono-num text-slate-100 placeholder:text-slate-500 resize-none"
            />
            <button
              type="button"
              onClick={handleApplyAnalytics}
              className="w-full py-2 text-[11px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 rounded-lg cursor-pointer"
            >
              ثبت داده واقعی یوتیوب
            </button>
            {analyticsNotice && (
              <p className="text-[11px] text-emerald-300 leading-5">{analyticsNotice}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
