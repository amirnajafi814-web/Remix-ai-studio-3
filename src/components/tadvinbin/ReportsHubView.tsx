import {
  ArrowLeftRight,
  Clapperboard,
  Code2,
  FileBarChart2,
  FileText,
  ListChecks,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  ANALYSIS_MODE_META,
  buildComparisonMarkdown,
  buildIssuesListExport,
  buildMarkdownExport,
  computeCraftScore,
} from "../../shared/youtube";
import type {
  DeepComparisonReport,
  ProjectRecord,
  SavedAnalysis,
} from "../../shared/youtube";

interface ReportsHubViewProps {
  items: SavedAnalysis[];
  projects: ProjectRecord[];
  comparisons: DeepComparisonReport[];
  onOpenReport: (item: SavedAnalysis) => void;
  onOpenPrompts: (analysisId: string) => void;
  onDeleteComparison: (generatedAt: string) => void;
  onStartNew: () => void;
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

export function ReportsHubView({
  items,
  projects,
  comparisons,
  onOpenReport,
  onOpenPrompts,
  onDeleteComparison,
  onStartNew,
}: ReportsHubViewProps) {
  const projectMap = new Map(projects.map((p) => [p.id, p.name]));

  const urgentIssues: Array<{
    analysisId: string;
    videoTitle: string;
    timestamp: string;
    title: string;
    priority: string;
  }> = [];

  for (const item of items) {
    if (item.report.kind !== "structured") continue;
    const doneSet = new Set(item.completedChecks ?? []);
    item.report.weaknesses.forEach((wk, idx) => {
      if (doneSet.has(`wk-${idx}`)) return;
      if (wk.priority === "فوری" || urgentIssues.length < 12) {
        urgentIssues.push({
          analysisId: item.id,
          videoTitle: item.metadata.title,
          timestamp: wk.timestamp,
          title: wk.title,
          priority: wk.priority || "مهم",
        });
      }
    });
  }

  if (items.length === 0 && comparisons.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
        <FileBarChart2 className="h-10 w-10 text-[#4B5364]" />
        <h2 className="text-lg font-semibold text-[#F1F3F6]">مرکز گزارش‌ها هنوز خالی است</h2>
        <p className="max-w-md text-sm leading-7 text-[#9BA3B4]">
          پس از اولین تحلیل، تمامی گزارش‌های کامل، نقشه‌های تدوین، بسته‌های پرامپت، گزارش‌های مقایسه‌ای و فهرست اصلاحات اولویت‌بندی‌شده در این صفحه قابل دانلود هستند.
        </p>
        <button
          type="button"
          onClick={onStartNew}
          className="rounded-md bg-[#D62839] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#BE2030] cursor-pointer"
        >
          شروع اولین تحلیل
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-5 space-y-1.5">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[#F1F3F6]">
          <FileBarChart2 className="h-5 w-5 text-[#D62839]" />
          <span>مرکز گزارش‌ها و خروجی‌ها</span>
        </h2>
        <p className="text-sm text-[#9BA3B4]">
          دسترسی متمرکز به PDF، JSON، Markdown، فهرست اصلاحات زمان‌بندی‌شده، نقشه‌های تدوین و مقایسه‌های ذخیره‌شده
        </p>
      </div>

      {/* Analysis Reports */}
      {items.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-[#F1F3F6]">
            گزارش‌های تحلیل ویدیو ({items.length})
          </h3>
          <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#141820]">
            {items.map((item) => {
              const score =
                item.report.kind === "structured"
                  ? computeCraftScore(item.report).score
                  : null;
              const projName = item.projectId ? projectMap.get(item.projectId) : null;
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => onOpenReport(item)}
                      className="text-right text-sm font-semibold text-[#F1F3F6] hover:text-[#FCA5A5] truncate block max-w-full cursor-pointer"
                    >
                      {item.metadata.title}
                    </button>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8C95A8]">
                      <span>{ANALYSIS_MODE_META[item.mode].shortLabel}</span>
                      {projName && <span>· پروژه: {projName}</span>}
                      {score !== null && <span className="tabular-time">· امتیاز: {score}/100</span>}
                      {item.blueprint && (
                        <span className="inline-flex items-center gap-1 text-[#86EFAC]">
                          <Clapperboard className="h-3 w-3" /> نقشه تدوین
                        </span>
                      )}
                      {item.prompts && (
                        <span className="inline-flex items-center gap-1 text-[#93C5FD]">
                          <Wand2 className="h-3 w-3" /> پرامپت
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        downloadFile(
                          buildMarkdownExport(item),
                          `tadvinbin-${item.metadata.videoId}.md`,
                          "text/markdown;charset=utf-8"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-white/[0.1] px-2.5 py-1 text-xs text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer"
                    >
                      <FileText className="h-3 w-3" />
                      <span>MD</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadFile(
                          JSON.stringify(item, null, 2),
                          `tadvinbin-${item.metadata.videoId}.json`,
                          "application/json;charset=utf-8"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-white/[0.1] px-2.5 py-1 text-xs text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer"
                    >
                      <Code2 className="h-3 w-3" />
                      <span>JSON</span>
                    </button>
                    {item.report.kind === "structured" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            downloadFile(
                              buildIssuesListExport(item),
                              `tadvinbin-fixes-${item.metadata.videoId}.txt`,
                              "text/plain;charset=utf-8"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded border border-white/[0.1] px-2.5 py-1 text-xs text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer"
                        >
                          <ListChecks className="h-3 w-3" />
                          <span>اصلاحات</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPrompts(item.id)}
                          className="inline-flex items-center gap-1 rounded border border-[#D62839]/35 bg-[#D62839]/10 px-2.5 py-1 text-xs text-[#FCA5A5] hover:bg-[#D62839]/20 cursor-pointer"
                        >
                          <Wand2 className="h-3 w-3" />
                          <span>پرامپت</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Comparisons */}
      {comparisons.length > 0 && (
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#F1F3F6]">
            <ArrowLeftRight className="h-4 w-4 text-[#D62839]" />
            <span>گزارش‌های مقایسه‌ای ذخیره‌شده ({comparisons.length})</span>
          </h3>
          <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#141820]">
            {comparisons.map((cmp) => (
              <div
                key={cmp.generatedAt}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-semibold text-[#F1F3F6] truncate">
                    {cmp.videoTitles.join(" • ")}
                  </p>
                  <p className="text-xs text-[#9BA3B4] line-clamp-1">
                    {cmp.executiveSummary}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        buildComparisonMarkdown(cmp),
                        `tadvinbin-compare-${cmp.generatedAt.slice(0, 10)}.md`,
                        "text/markdown;charset=utf-8"
                      )
                    }
                    className="rounded border border-white/[0.1] px-2.5 py-1 text-xs text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer"
                  >
                    دانلود MD
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        JSON.stringify(cmp, null, 2),
                        `tadvinbin-compare-${cmp.generatedAt.slice(0, 10)}.json`,
                        "application/json;charset=utf-8"
                      )
                    }
                    className="rounded border border-white/[0.1] px-2.5 py-1 text-xs text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer"
                  >
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteComparison(cmp.generatedAt)}
                    className="rounded p-1.5 text-[#7A8499] hover:bg-[#DC2626]/15 hover:text-[#F87171] cursor-pointer"
                    aria-label="حذف مقایسه"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Prioritized Open Issues Across Reports */}
      {urgentIssues.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-[#F1F3F6]">
            فهرست مشکلات اولویت‌بندی‌شده انجام‌نشده
          </h3>
          <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#141820]">
            {urgentIssues.slice(0, 15).map((issue, idx) => {
              const target = items.find((i) => i.id === issue.analysisId);
              return (
                <button
                  key={`${issue.analysisId}-${idx}`}
                  type="button"
                  onClick={() => target && onOpenReport(target)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right text-xs hover:bg-white/[0.02] cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-semibold text-[#F1F3F6] truncate">{issue.title}</p>
                    <p className="text-[#8C95A8] truncate">{issue.videoTitle}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[#9BA3B4] tabular-time">
                      {issue.timestamp}
                    </span>
                    <span
                      className={`font-semibold ${
                        issue.priority === "فوری" ? "text-[#F87171]" : "text-[#FBBF24]"
                      }`}
                    >
                      {issue.priority}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
