import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Download,
  Loader2,
  MinusCircle,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  buildComparisonMarkdown,
  computeCraftScore,
} from "../../shared/youtube";
import type {
  CraftAssessment,
  DeepComparisonReport,
  SavedAnalysis,
  StructuredAnalysisReport,
} from "../../shared/youtube";
import { postAiJson } from "../../utils/aiClient";

interface CompareViewProps {
  items: SavedAnalysis[];
  initialSelectedIds?: string[];
  savedComparisons: DeepComparisonReport[];
  onSaveComparison: (report: DeepComparisonReport) => void;
  onOpenReport: (item: SavedAnalysis) => void;
  onStartNew: () => void;
}

function AssessmentBadge({ value }: { value?: CraftAssessment }) {
  if (!value) {
    return <span className="text-xs text-[#847364]">—</span>;
  }
  if (value === "قوی") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4ADE80] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>قوی</span>
      </span>
    );
  }
  if (value === "نیازمند بهبود") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#F87171] whitespace-nowrap">
        <AlertCircle className="h-3.5 w-3.5" />
        <span>نیازمند بهبود</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#FBBF24] whitespace-nowrap">
      <MinusCircle className="h-3.5 w-3.5" />
      <span>متعادل</span>
    </span>
  );
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function CompareView({
  items,
  initialSelectedIds,
  savedComparisons,
  onSaveComparison,
  onOpenReport,
  onStartNew,
}: CompareViewProps) {
  const structuredItems = useMemo(
    () =>
      items.filter(
        (it): it is SavedAnalysis & { report: StructuredAnalysisReport } =>
          it.report.kind === "structured"
      ),
    [items]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialSelectedIds && initialSelectedIds.length >= 2) {
      return initialSelectedIds.slice(0, 4);
    }
    return structuredItems.slice(0, 2).map((i) => i.id);
  });

  const [deepReport, setDeepReport] = useState<DeepComparisonReport | null>(
    savedComparisons[0] ?? null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSelectedIds && initialSelectedIds.length >= 2) {
      const valid = initialSelectedIds.filter((id) =>
        structuredItems.some((i) => i.id === id)
      );
      if (valid.length >= 2) {
        setSelectedIds(valid.slice(0, 4));
      }
    }
  }, [initialSelectedIds, structuredItems]);

  const selectedItems = selectedIds
    .map((id) => structuredItems.find((i) => i.id === id))
    .filter((i): i is SavedAnalysis & { report: StructuredAnalysisReport } => Boolean(i));

  function toggleVideo(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 2 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  }

  async function handleRunDeepCompare() {
    if (selectedItems.length < 2 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await postAiJson<{ comparison?: DeepComparisonReport }>(
        "/api/analysis/compare",
        {
          items: selectedItems.map((it) => ({
            id: it.id,
            title: it.versionLabel
              ? `${it.metadata.title} (${it.versionLabel})`
              : it.metadata.title,
            report: it.report,
          })),
        },
        { timeoutMs: 110_000, contextLabel: "مقایسه حرفه‌ای ویدیوها" }
      );
      if (!data.comparison) {
        throw new Error("خطا در مقایسه حرفه‌ای ویدیوها.");
      }
      setDeepReport(data.comparison);
      onSaveComparison(data.comparison);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  }

  if (structuredItems.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
        <ArrowLeftRight className="h-10 w-10 text-[#615145]" />
        <h2 className="text-lg font-semibold text-[#FBF4ED]">
          برای مقایسه، حداقل ۲ گزارش ساختاریافته نیاز است
        </h2>
        <p className="max-w-md text-sm leading-7 text-[#AD9B8B]">
          یک ویدیوی دیگر یا نسخه اصلاح‌شده همین ویدیو را بازرسی کنید تا بتوانید ۲ تا ۴ ویدیو را بر اساس شواهد واقعی کنار هم مقایسه کنید.
        </p>
        <button
          type="button"
          onClick={onStartNew}
          className="rounded-md bg-[#D62839] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#BE2030] cursor-pointer"
        >
          تحلیل ویدیوی جدید
        </button>
      </div>
    );
  }

  const rowKeys: Array<{ key: string; title: string }> = [];
  const seen = new Set<string>();
  for (const item of selectedItems) {
    for (const cat of item.report.categories) {
      const k = cat.key || cat.title;
      if (!seen.has(k)) {
        seen.add(k);
        rowKeys.push({ key: k, title: cat.title });
      }
    }
  }

  return (
    <div className="space-y-7">
      <div className="border-b border-white/[0.08] pb-5 space-y-1.5">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[#FBF4ED]">
          <ArrowLeftRight className="h-5 w-5 text-[#D62839]" />
          <span>مقایسه حرفه‌ای ویدیوها (۲ تا ۴ ویدیو)</span>
        </h2>
        <p className="text-sm text-[#AD9B8B]">
          مقایسه مستقیم بر اساس شواهد واقعی هر گزارش در ۷ معیار تخصصی — بدون امتیازهای بدون دلیل
        </p>
      </div>

      {/* Multi-select Picker */}
      <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#EDE2D6]">
            ویدیوهای موردنظر را انتخاب کنید ({selectedItems.length} از حداکثر ۴):
          </span>
          <button
            type="button"
            onClick={handleRunDeepCompare}
            disabled={loading || selectedItems.length < 2}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#D62839] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE2030] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>در حال تحلیل مقایسه‌ای...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>تحلیل مقایسه‌ای عمیق با شواهد</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {structuredItems.map((it) => {
            const active = selectedIds.includes(it.id);
            const score = computeCraftScore(it.report).score;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => toggleVideo(it.id)}
                className={`flex items-start justify-between gap-2 rounded-md border px-3 py-2.5 text-right text-xs transition-colors cursor-pointer ${
                  active
                    ? "border-[#D62839]/70 bg-[#D62839]/10 text-[#FBF4ED]"
                    : "border-white/[0.08] bg-[#0E0B0A] text-[#AD9B8B] hover:text-[#EDE2D6]"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-medium truncate">
                    {it.metadata.title}
                  </p>
                  <p className="text-[11px] text-[#7A8499]">
                    {it.versionLabel ? `${it.versionLabel} · ` : ""}
                    {it.metadata.authorName}
                  </p>
                </div>
                <span className="tabular-time font-semibold shrink-0">{score}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Deep Evidence-Based Comparison Report */}
      {deepReport && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-[#FBF4ED]">نتیجه مقایسه تحلیلی با شواهد</h3>
              <p className="text-xs text-[#AD9B8B] mt-0.5">{deepReport.videoTitles.join(" • ")}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    buildComparisonMarkdown(deepReport),
                    `tadvinbin-compare-${Date.now()}.md`,
                    "text/markdown;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.12] px-3 py-1.5 text-xs text-[#EDE2D6] hover:bg-white/[0.06] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>خروجی MD</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    JSON.stringify(deepReport, null, 2),
                    `tadvinbin-compare-${Date.now()}.json`,
                    "application/json;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.12] px-3 py-1.5 text-xs text-[#EDE2D6] hover:bg-white/[0.06] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <p className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 text-sm leading-7 text-[#E0D4C7]">
            {deepReport.executiveSummary}
          </p>

          <div className="space-y-3">
            {deepReport.criteria.map((c) => (
              <div
                key={c.key}
                className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#FBF4ED]">{c.title}</h4>
                  <span className="rounded bg-[#4ADE80]/15 px-2.5 py-1 text-xs font-medium text-[#86EFAC]">
                    برتر: {c.winnerLabel}
                  </span>
                </div>
                <p className="text-xs leading-6 text-[#CEC0B1]">{c.summary}</p>
                {c.evidence.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                    {c.evidence.map((ev, i) => (
                      <div key={i} className="rounded bg-[#17110E] p-2.5 text-xs leading-6">
                        <span className="font-semibold text-[#FBF4ED]">{ev.videoTitle}: </span>
                        <span className="text-[#B8A695]">{ev.observation}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-6">
            <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-1.5">
              <h4 className="text-sm font-semibold text-[#FBF4ED]">تفاوت‌های سبکی</h4>
              <p className="text-[#CEC0B1]">{deepReport.styleDifferences}</p>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 space-y-1.5">
              <h4 className="text-sm font-semibold text-[#FBF4ED]">پیشنهادهای ترکیبی</h4>
              <ul className="list-disc list-inside space-y-1 text-[#CEC0B1]">
                {deepReport.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>

          {deepReport.limitationsNote && (
            <p className="rounded-md border border-[#FBBF24]/25 bg-[#FBBF24]/[0.06] px-4 py-2.5 text-xs leading-6 text-[#FDE68A]">
              <strong>محدودیت‌های مقایسه: </strong>
              {deepReport.limitationsNote}
            </p>
          )}
        </section>
      )}

      {/* Deterministic Matrix Table */}
      <section className="space-y-3">
        <h3 className="text-base font-bold text-[#FBF4ED]">ماتریس سریع ۱۲ محور</h3>
        <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#1A1310]">
          <table className="w-full min-w-[560px] text-xs">
            <thead className="border-b border-white/[0.08] bg-[#17110E] text-[#AD9B8B]">
              <tr>
                <th className="py-3 px-4 text-right font-medium">محور ارزیابی</th>
                {selectedItems.map((it) => (
                  <th key={it.id} className="py-3 px-3 text-center font-medium">
                    <button
                      type="button"
                      onClick={() => onOpenReport(it)}
                      className="max-w-[160px] truncate hover:text-white underline-offset-4 hover:underline cursor-pointer"
                    >
                      {it.versionLabel || it.metadata.title}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              <tr className="bg-white/[0.015]">
                <td className="py-3 px-4 font-semibold text-[#FBF4ED]">قلاب شروع</td>
                {selectedItems.map((it) => (
                  <td key={it.id} className="py-3 px-3 text-center">
                    <AssessmentBadge value={it.report.hookAnalysis.assessment} />
                  </td>
                ))}
              </tr>
              {rowKeys.map((row) => (
                <tr key={row.key} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 text-[#EDE2D6]">{row.title}</td>
                  {selectedItems.map((it) => {
                    const cat = it.report.categories.find(
                      (c) => (c.key || c.title) === row.key
                    );
                    return (
                      <td key={it.id} className="py-3 px-3 text-center">
                        <AssessmentBadge value={cat?.assessment} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
