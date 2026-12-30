import {
  BookmarkCheck,
  BookOpenCheck,
  Lightbulb,
  Link2,
  Loader2,
  RefreshCw,
  ScanSearch,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { postAiJson } from "../utils/aiClient";
import { buildStyleHintFromBridge, type ActiveStyleBridge } from "../utils/referenceLinks";

const COACH_ENABLED_KEY = "tadvingar_ai_coach_enabled";

interface CoachSuggestion {
  id: string;
  title: string;
  reason: string;
  prompt: string;
}

interface StyleBridgeBannerProps {
  activeStyleBridge?: ActiveStyleBridge | null;
  onClearActiveStyleBridge?: () => void;
  onApplyBridgePrompt: (prompt: string) => void;
  onOpenTadvinBin?: (tab?: "analyze" | "guide" | "references") => void;
}

export function StyleBridgeBanner({
  activeStyleBridge,
  onClearActiveStyleBridge,
  onApplyBridgePrompt,
  onOpenTadvinBin,
}: StyleBridgeBannerProps) {
  if (activeStyleBridge) {
    return (
      <div
        data-testid="active-style-bridge-banner"
        className="rounded-xl border border-amber-400/40 bg-gradient-to-l from-amber-500/15 via-[#1A1310] to-[#1A1310] p-3 space-y-2"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
              <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
              مرجع سبک فعال از تدوین‌بین
              {activeStyleBridge.platformLabel ? ` (${activeStyleBridge.platformLabel})` : ""}
            </span>
            <p className="text-xs font-bold text-[#FBF4ED] truncate mt-0.5">
              {activeStyleBridge.title}
            </p>
          </div>
          {onClearActiveStyleBridge && (
            <button
              type="button"
              onClick={onClearActiveStyleBridge}
              aria-label="حذف مرجع فعال"
              className="p-1 rounded-md text-amber-100/55 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <p className="text-[11px] leading-5 text-amber-100/70 line-clamp-2">
          {activeStyleBridge.summary}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onApplyBridgePrompt(activeStyleBridge.promptTemplate)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#140D08] text-[10px] font-bold cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            درج پرامپت این مرجع
          </button>
          {onOpenTadvinBin && (
            <button
              type="button"
              onClick={() => onOpenTadvinBin("references")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100/[0.07] hover:bg-amber-100/[0.14] text-amber-100 text-[10px] font-semibold cursor-pointer"
            >
              تغییر مرجع
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!onOpenTadvinBin) return null;

  return (
    <div
      data-testid="tadvinbin-quick-connect"
      className="rounded-xl border border-amber-200/[0.1] bg-[#140F0D] p-2.5 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-amber-200/90 flex items-center gap-1.5">
          <ScanSearch className="w-3.5 h-3.5 text-rose-400" />
          متصل به تدوین‌بین
        </span>
        <span className="text-[10px] text-amber-100/45">مرجع سبک انتخاب نشده</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => onOpenTadvinBin("analyze")}
          className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-amber-100/[0.06] hover:bg-amber-100/[0.12] text-[10px] font-semibold text-amber-100 cursor-pointer"
        >
          <ScanSearch className="w-3 h-3 text-rose-300" />
          تحلیلگر
        </button>
        <button
          type="button"
          onClick={() => onOpenTadvinBin("references")}
          className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-amber-100/[0.06] hover:bg-amber-100/[0.12] text-[10px] font-semibold text-amber-100 cursor-pointer"
        >
          <Link2 className="w-3 h-3 text-amber-300" />
          لینک مرجع
        </button>
        <button
          type="button"
          onClick={() => onOpenTadvinBin("guide")}
          className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-amber-100/[0.06] hover:bg-amber-100/[0.12] text-[10px] font-semibold text-amber-100 cursor-pointer"
        >
          <BookOpenCheck className="w-3 h-3 text-emerald-300" />
          راهنمای تولید
        </button>
      </div>
    </div>
  );
}

interface AiCoachCardProps {
  projectName: string;
  duration: number;
  aspectRatio: string;
  channelMode: string;
  segmentCount: number;
  textCount: number;
  memeCount: number;
  sfxCount: number;
  fxCount: number;
  lastPrompt?: string;
  activeStyleBridge?: ActiveStyleBridge | null;
  onUseSuggestion: (prompt: string) => void;
}

export function AiCoachCard({
  projectName,
  duration,
  aspectRatio,
  channelMode,
  segmentCount,
  textCount,
  memeCount,
  sfxCount,
  fxCount,
  lastPrompt,
  activeStyleBridge,
  onUseSuggestion,
}: AiCoachCardProps) {
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(COACH_ENABLED_KEY);
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const [greeting, setGreeting] = useState<string>("");
  const [suggestions, setSuggestions] = useState<CoachSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleEnabled = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COACH_ENABLED_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const fetchSuggestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await postAiJson<{
        greeting?: string;
        suggestions?: CoachSuggestion[];
      }>(
        "/api/ai-coach-suggest",
        {
          projectName,
          duration,
          aspectRatio,
          channelMode,
          segmentCount,
          textCount,
          memeCount,
          sfxCount,
          fxCount,
          lastPrompt: lastPrompt || "",
          activeStyleTitle: activeStyleBridge?.title || "",
          activeStyleHint: buildStyleHintFromBridge(activeStyleBridge).slice(0, 1000),
        },
        { timeoutMs: 45_000, contextLabel: "هم‌فکر خلاق" }
      );
      setGreeting(
        resp.greeting ||
          "سلام! وضعیت تایم‌لاین رو دیدم — این ایده‌ها می‌تونن ویدیوت رو جذاب‌تر کنن:"
      );
      setSuggestions(Array.isArray(resp.suggestions) ? resp.suggestions.slice(0, 3) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت پیشنهاد هوشمند.");
    } finally {
      setLoading(false);
    }
  }, [
    projectName,
    duration,
    aspectRatio,
    channelMode,
    segmentCount,
    textCount,
    memeCount,
    sfxCount,
    fxCount,
    lastPrompt,
    activeStyleBridge,
  ]);

  useEffect(() => {
    // Only refresh when toggled on & no cached suggestions yet
    if (enabled && suggestions.length === 0 && !loading && !error) {
      // Keep initial load gentle: avoid firing heavy background calls before user clicks refresh
      setGreeting(
        activeStyleBridge
          ? `سلام! الان مرجع «${activeStyleBridge.title}» فعاله. هر وقت خواستی بزن «پیشنهاد جدید» تا ۳ ایده تازه متناسب با همین سبک و تایم‌لاینت بدم.`
          : "سلام! من هم‌فکر خلاق توام — جدا از اجرای دستورات، می‌تونم وضعیت ویدیوت رو نگاه کنم و ۳ ایده جذاب پیشنهاد بدم."
      );
    }
  }, [enabled, activeStyleBridge, suggestions.length, loading, error]);

  return (
    <div
      data-testid="ai-coach-card"
      className="rounded-xl border border-amber-200/[0.1] bg-[#140F0D] p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
          <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>هم‌فکر خلاق (پیشنهاد هوشمند)</span>
        </div>
        <button
          type="button"
          onClick={toggleEnabled}
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
            enabled
              ? "bg-amber-500/20 text-amber-200 border border-amber-400/35"
              : "bg-white/[0.06] text-amber-100/45 border border-white/[0.08]"
          }`}
        >
          {enabled ? "روشن" : "خاموش"}
        </button>
      </div>

      {enabled && (
        <>
          {greeting && (
            <p className="text-[11px] leading-5 text-amber-50/85 bg-[#1D1511] border border-amber-200/[0.07] rounded-lg px-2.5 py-2">
              {greeting}
            </p>
          )}

          {suggestions.length > 0 && (
            <div className="space-y-2">
              {suggestions.map((sug) => (
                <div
                  key={sug.id}
                  className="rounded-lg border border-amber-200/[0.08] bg-[#1A1310] p-2.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#FBF4ED] leading-4">
                      {sug.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUseSuggestion(sug.prompt)}
                      className="px-2 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      بگذار در پرامپت
                    </button>
                  </div>
                  {sug.reason && (
                    <p className="text-[10px] leading-4 text-amber-100/60">{sug.reason}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          {error && <p className="text-[10px] text-red-300 leading-4">{error}</p>}

          <button
            type="button"
            onClick={() => void fetchSuggestions()}
            disabled={loading}
            data-testid="ai-coach-refresh-btn"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-[11px] font-bold disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                در حال فکر کردن روی تایم‌لاین...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                {suggestions.length > 0 ? "پیشنهاد جدید بده" : "دریافت ۳ ایده هوشمند"}
              </>
            )}
          </button>
        </>
      )}
    </div>
  );
}
