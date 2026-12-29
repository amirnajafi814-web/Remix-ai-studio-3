import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  Code2,
  Copy,
  FileText,
  ListChecks,
  Loader2,
  MinusCircle,
  Printer,
  RotateCcw,
  Sparkles,
  Subtitles,
  Volume2,
  Wand2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { copyTextSafely } from "../../lib/clipboard";
import {
  ANALYSIS_MODE_META,
  buildIssuesListExport,
  buildMarkdownExport,
  buildPlainTextExport,
  buildSrtMarkersExport,
  buildYouTubeChapters,
  computeCraftScore,
} from "../../shared/youtube";
import type {
  ConfidenceLevel,
  CraftAssessment,
  EditingBlueprint,
  EvidenceBasis,
  SavedAnalysis,
} from "../../shared/youtube";
import { RichTextWithTimestamps, TimestampButton } from "./RichTextWithTimestamps";

type ReportTab =
  | "all"
  | "hook"
  | "scenes"
  | "audio"
  | "categories"
  | "sw"
  | "timeline"
  | "blueprint";

type AssessmentFilter = "all" | CraftAssessment;

interface AnalysisReportViewProps {
  analysis: SavedAnalysis;
  keyframes?: Record<number, string>;
  onSeek: (seconds: number) => void;
  onReanalyze: () => void;
  onInspectSegment?: (startTime: string, endTime: string) => void;
  onToggleCheck?: (checkId: string) => void;
  onGenerateBlueprint?: (goal: string) => Promise<void>;
  isGeneratingBlueprint?: boolean;
  blueprintError?: string | null;
  onOpenPrompts?: () => void;
  onUpdateNotes?: (notes: string) => void;
  isReanalyzing: boolean;
}

function AssessmentLabel({ value }: { value: CraftAssessment }) {
  if (value === "قوی") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4ADE80] whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>قوی</span>
      </span>
    );
  }
  if (value === "نیازمند بهبود") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#F87171] whitespace-nowrap shrink-0">
        <AlertCircle className="h-3.5 w-3.5" />
        <span>نیازمند بهبود</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#FBBF24] whitespace-nowrap shrink-0">
      <MinusCircle className="h-3.5 w-3.5" />
      <span>متعادل</span>
    </span>
  );
}

function MetaBadge({
  basis,
  confidence,
}: {
  basis?: EvidenceBasis;
  confidence?: ConfidenceLevel;
}) {
  if (!basis && !confidence) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px]">
      {basis && (
        <span
          className={`rounded px-1.5 py-0.5 border ${
            basis === "مشاهده‌شده"
              ? "border-[#4ADE80]/25 bg-[#4ADE80]/[0.07] text-[#86EFAC]"
              : basis === "پیشنهاد اجرایی"
              ? "border-[#60A5FA]/25 bg-[#60A5FA]/[0.07] text-[#93C5FD]"
              : "border-[#FBBF24]/25 bg-[#FBBF24]/[0.07] text-[#FDE68A]"
          }`}
        >
          {basis}
        </span>
      )}
      {confidence && (
        <span className="rounded border border-white/[0.1] bg-white/[0.03] px-1.5 py-0.5 text-[#9BA3B4]">
          اطمینان: {confidence}
        </span>
      )}
    </span>
  );
}

function priorityTextColor(priority: "فوری" | "مهم" | "پیشنهادی"): string {
  if (priority === "فوری") return "text-[#F87171]";
  if (priority === "مهم") return "text-[#FBBF24]";
  return "text-[#9BA3B4]";
}

function scoreColorClass(score: number): string {
  if (score >= 80) return "text-[#4ADE80]";
  if (score >= 60) return "text-[#FBBF24]";
  return "text-[#F87171]";
}

function triggerDownload(content: string, filename: string, mime: string) {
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

function findClosestKeyframe(
  keyframes: Record<number, string> | undefined,
  sec: number
): string | null {
  if (!keyframes) return null;
  if (keyframes[sec]) return keyframes[sec];
  const keys = Object.keys(keyframes).map(Number);
  if (keys.length === 0) return null;
  let best = keys[0];
  let bestDiff = Math.abs(best - sec);
  for (const k of keys) {
    const diff = Math.abs(k - sec);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = k;
    }
  }
  return bestDiff <= 15 ? keyframes[best] : null;
}

export function AnalysisReportView({
  analysis,
  keyframes,
  onSeek,
  onReanalyze,
  onInspectSegment,
  onToggleCheck,
  onGenerateBlueprint,
  isGeneratingBlueprint = false,
  blueprintError = null,
  onOpenPrompts,
  onUpdateNotes,
  isReanalyzing,
}: AnalysisReportViewProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>("all");
  const [assessmentFilter, setAssessmentFilter] = useState<AssessmentFilter>("all");
  const [copiedKey, setCopiedKey] = useState<"md" | "text" | "chapters" | "issues" | null>(
    null
  );
  const [segStart, setSegStart] = useState("");
  const [segEnd, setSegEnd] = useState("");
  const [blueprintGoal, setBlueprintGoal] = useState("");

  const completedSet = useMemo(
    () => new Set(analysis.completedChecks ?? []),
    [analysis.completedChecks]
  );

  async function copyText(key: "md" | "text" | "chapters" | "issues", text: string) {
    if (!text) return;
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  }

  function handleDownloadJson() {
    triggerDownload(
      JSON.stringify(analysis, null, 2),
      `tadvinbin-${analysis.metadata.videoId}.json`,
      "application/json;charset=utf-8"
    );
  }

  function handleDownloadMarkdown() {
    triggerDownload(
      buildMarkdownExport(analysis),
      `tadvinbin-${analysis.metadata.videoId}.md`,
      "text/markdown;charset=utf-8"
    );
  }

  function handleDownloadSrt() {
    const srt = buildSrtMarkersExport(analysis);
    if (!srt) return;
    triggerDownload(
      srt,
      `tadvinbin-markers-${analysis.metadata.videoId}.srt`,
      "text/plain;charset=utf-8"
    );
  }

  function handleDownloadIssues() {
    const issues = buildIssuesListExport(analysis);
    if (!issues) return;
    triggerDownload(
      issues,
      `tadvinbin-fixes-${analysis.metadata.videoId}.txt`,
      "text/plain;charset=utf-8"
    );
  }

  const isStructured = analysis.report.kind === "structured";

  const exportBar = (
    <div className="no-print flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => copyText("text", buildPlainTextExport(analysis))}
        className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
      >
        {copiedKey === "text" ? (
          <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
        <span>{copiedKey === "text" ? "متن کپی شد" : "کپی متن"}</span>
      </button>
      {isStructured && (
        <button
          type="button"
          onClick={() =>
            analysis.report.kind === "structured" &&
            copyText("chapters", buildYouTubeChapters(analysis.report))
          }
          className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
        >
          {copiedKey === "chapters" ? (
            <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
          ) : (
            <ListChecks className="h-3.5 w-3.5" />
          )}
          <span>{copiedKey === "chapters" ? "چپتر کپی شد" : "چپتر یوتیوب"}</span>
        </button>
      )}
      <button
        type="button"
        onClick={handleDownloadJson}
        title="خروجی ساختاریافته JSON برای انتقال به هوش مصنوعی دیگر"
        className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
      >
        <Code2 className="h-3.5 w-3.5" />
        <span>JSON</span>
      </button>
      <button
        type="button"
        onClick={handleDownloadMarkdown}
        className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
      >
        <FileText className="h-3.5 w-3.5" />
        <span>MD</span>
      </button>
      {isStructured && (
        <>
          <button
            type="button"
            onClick={handleDownloadSrt}
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            <Subtitles className="h-3.5 w-3.5" />
            <span>SRT</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadIssues}
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>فهرست اصلاحات</span>
          </button>
        </>
      )}
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
      >
        <Printer className="h-3.5 w-3.5" />
        <span>PDF</span>
      </button>
      <button
        type="button"
        onClick={onReanalyze}
        disabled={isReanalyzing}
        className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-[#E2E6EE] hover:bg-white/[0.06] disabled:opacity-50 cursor-pointer whitespace-nowrap"
      >
        <RotateCcw className={`h-3.5 w-3.5 ${isReanalyzing ? "animate-spin" : ""}`} />
        <span>بازبینی مجدد</span>
      </button>
    </div>
  );

  if (analysis.report.kind === "custom") {
    const custom = analysis.report;
    return (
      <div className="space-y-6">
        <div className="space-y-3 border-b border-white/[0.08] pb-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9BA3B4]">
            <span>{ANALYSIS_MODE_META.custom.label}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-time">{analysis.metadata.videoId}</span>
          </div>
          <h2 className="text-xl font-bold text-[#F1F3F6] leading-snug text-balance">
            {custom.question}
          </h2>
          {exportBar}
        </div>

        <RichTextWithTimestamps
          text={custom.answer}
          onSeek={onSeek}
          className="text-[15px] leading-8"
        />

        {custom.keyTimestamps.length > 0 && (
          <section className="border-t border-white/[0.08] pt-6">
            <h3 className="mb-3 text-sm font-semibold text-[#F1F3F6]">
              تایم‌کدهای اشاره‌شده
            </h3>
            <div className="divide-y divide-white/[0.06]">
              {custom.keyTimestamps.map((ts, idx) => (
                <div
                  key={`${ts.seconds}-${idx}`}
                  className="flex items-start gap-3 py-2.5 text-sm"
                >
                  <TimestampButton
                    timestamp={ts.timestamp}
                    seconds={ts.seconds}
                    onSeek={onSeek}
                  />
                  <p className="text-[#C6CCD8] leading-6 min-w-0 flex-1">
                    {ts.observation}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const r = analysis.report;
  const scorecard = computeCraftScore(r);
  const blueprint: EditingBlueprint | undefined = analysis.blueprint;

  const totalChecklistItems = r.weaknesses.length + r.actionPlan.length;
  const doneChecklistCount =
    r.weaknesses.filter((_, idx) => completedSet.has(`wk-${idx}`)).length +
    r.actionPlan.filter((_, idx) => completedSet.has(`ap-${idx}`)).length;

  const filteredCategories =
    assessmentFilter === "all"
      ? r.categories
      : r.categories.filter((c) => c.assessment === assessmentFilter);

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: "all", label: "همه بخش‌ها" },
    { id: "hook", label: "قلاب و نگه‌داشت" },
    { id: "scenes", label: `صحنه‌ها${r.scenes?.length ? ` (${r.scenes.length})` : ""}` },
    { id: "audio", label: "تحلیل صدا" },
    { id: "categories", label: `محورهای تخصصی (${r.categories.length})` },
    { id: "sw", label: "قوت، ضعف و چک‌لیست" },
    { id: "timeline", label: "تایم‌لاین" },
    { id: "blueprint", label: blueprint ? "نقشه تدوین ✓" : "نقشه تدوین" },
  ];

  const showHook = activeTab === "all" || activeTab === "hook";
  const showScenes = activeTab === "all" || activeTab === "scenes";
  const showAudio = activeTab === "all" || activeTab === "audio";
  const showCategories = activeTab === "all" || activeTab === "categories";
  const showSW = activeTab === "all" || activeTab === "sw";
  const showTimeline = activeTab === "all" || activeTab === "timeline";
  const showBlueprint = activeTab === "all" || activeTab === "blueprint";

  const strongPct = scorecard.total > 0 ? (scorecard.strong / scorecard.total) * 100 : 0;
  const balancedPct = scorecard.total > 0 ? (scorecard.balanced / scorecard.total) * 100 : 0;
  const weakPct = scorecard.total > 0 ? (scorecard.weak / scorecard.total) * 100 : 0;

  return (
    <div className="space-y-7">
      {/* Header & Actions */}
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9BA3B4]">
            <span>{r.videoGenre}</span>
            <span aria-hidden="true">·</span>
            <span>{ANALYSIS_MODE_META[r.mode].label}</span>
            {r.estimatedDurationLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-time">{r.estimatedDurationLabel}</span>
              </>
            )}
            {analysis.versionLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="rounded border border-white/[0.12] px-1.5 py-0.5 text-[#E2E6EE]">
                  {analysis.versionLabel}
                </span>
              </>
            )}
            {r.segmentLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F87171]">بازه: {r.segmentLabel}</span>
              </>
            )}
          </div>
          <h2 className="text-2xl font-bold text-[#F1F3F6] leading-snug text-balance">
            گزارش تحلیل هوشمند ویدیو
          </h2>
        </div>

        {/* Primary Production CTAs */}
        <div className="no-print flex flex-wrap items-center gap-2">
          {onGenerateBlueprint && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("blueprint");
                if (!blueprint) onGenerateBlueprint(blueprintGoal);
              }}
              disabled={isGeneratingBlueprint}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#D62839] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#BE2030] disabled:opacity-55 cursor-pointer whitespace-nowrap"
            >
              {isGeneratingBlueprint ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Clapperboard className="h-3.5 w-3.5" />
              )}
              <span>{blueprint ? "مشاهده نقشه تدوین" : "ساخت نقشه تدوین"}</span>
            </button>
          )}
          {onOpenPrompts && (
            <button
              type="button"
              onClick={onOpenPrompts}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D62839]/45 bg-[#D62839]/10 px-3.5 py-2 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#D62839]/20 cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>دستیار ساخت ویدیو (پرامپت)</span>
            </button>
          )}
        </div>

        {exportBar}

        {/* Scorecard */}
        <div className="rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-3.5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <span className="block text-xs text-[#9BA3B4]">
                شاخص ترکیبی محورهای بررسی‌شده
              </span>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-3xl font-bold tabular-time ${scoreColorClass(
                    scorecard.score
                  )}`}
                >
                  {scorecard.score}
                </span>
                <span className="text-xs text-[#6B7487] tabular-time">/ 100</span>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  { id: "all", label: `همه (${scorecard.total})`, activeClass: "bg-[#242A36] text-white" },
                  { id: "قوی", label: `قوی (${scorecard.strong})`, activeClass: "bg-[#4ADE80]/20 text-[#4ADE80]" },
                  { id: "متعادل", label: `متعادل (${scorecard.balanced})`, activeClass: "bg-[#FBBF24]/20 text-[#FBBF24]" },
                  { id: "نیازمند بهبود", label: `نیازمند بهبود (${scorecard.weak})`, activeClass: "bg-[#F87171]/20 text-[#F87171]" },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setAssessmentFilter(chip.id);
                    if (chip.id !== "all" && activeTab !== "all" && activeTab !== "categories") {
                      setActiveTab("categories");
                    }
                  }}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    assessmentFilter === chip.id
                      ? chip.activeClass
                      : "text-[#8C95A8] hover:bg-white/[0.05] hover:text-[#E2E6EE]"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex h-2 w-full overflow-hidden rounded-full bg-[#242A36]"
            aria-hidden="true"
          >
            {strongPct > 0 && (
              <div className="h-full bg-[#4ADE80]" style={{ width: `${strongPct}%` }} />
            )}
            {balancedPct > 0 && (
              <div className="h-full bg-[#FBBF24]" style={{ width: `${balancedPct}%` }} />
            )}
            {weakPct > 0 && (
              <div className="h-full bg-[#F87171]" style={{ width: `${weakPct}%` }} />
            )}
          </div>

          {totalChecklistItems > 0 && onToggleCheck && (
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-xs">
              <span className="text-[#9BA3B4]">پیشرفت چک‌لیست اصلاح تدوین:</span>
              <span className="font-medium text-[#F1F3F6] tabular-time">
                {doneChecklistCount} از {totalChecklistItems} انجام شده
              </span>
            </div>
          )}
        </div>

        <p className="text-[15px] leading-8 text-[#D8DDE6]">{r.summary}</p>

        {/* Honest Reliability Note */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9BA3B4] border-y border-white/[0.06] py-2.5">
          <MetaBadge basis="مشاهده‌شده" />
          <span>مواردی که مستقیماً در تصویر/صدا دیده شده</span>
          <span aria-hidden="true">·</span>
          <MetaBadge basis="تخمین تحلیلی" />
          <span>استنباط و ریتم‌سنجی تحلیلی</span>
          <span aria-hidden="true">·</span>
          <MetaBadge basis="پیشنهاد اجرایی" />
          <span>ایده اصلاحی برای نسخه بعدی</span>
        </div>

        {onInspectSegment && analysis.metadata.sourceType !== "upload" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!segStart.trim() && !segEnd.trim()) return;
              onInspectSegment(segStart.trim(), segEnd.trim());
            }}
            className="no-print flex flex-wrap items-center gap-2.5 rounded-md border border-white/[0.08] bg-[#141820] px-3.5 py-2.5 text-xs"
          >
            <span className="text-[#9BA3B4] shrink-0">بازرسی دقیق‌تر یک بازه زمانی:</span>
            <input
              type="text"
              dir="ltr"
              value={segStart}
              onChange={(e) => setSegStart(e.target.value)}
              placeholder="00:00"
              className="w-20 rounded border border-white/[0.12] bg-[#0B0D11] px-2 py-1 text-center font-mono text-[#F1F3F6] placeholder-[#5A6376] focus:border-[#D62839] focus:outline-none"
            />
            <span className="text-[#6B7487]">تا</span>
            <input
              type="text"
              dir="ltr"
              value={segEnd}
              onChange={(e) => setSegEnd(e.target.value)}
              placeholder="05:00"
              className="w-20 rounded border border-white/[0.12] bg-[#0B0D11] px-2 py-1 text-center font-mono text-[#F1F3F6] placeholder-[#5A6376] focus:border-[#D62839] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isReanalyzing || (!segStart.trim() && !segEnd.trim())}
              className="rounded bg-[#242A36] px-3 py-1.5 font-medium text-[#F1F3F6] hover:bg-[#D62839] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              بررسی همین بازه
            </button>
          </form>
        )}

        {onUpdateNotes && (
          <details className="no-print rounded-md border border-white/[0.08] bg-[#141820]">
            <summary className="flex cursor-pointer items-center justify-between px-4 py-2.5 text-xs font-medium text-[#C6CCD8] hover:text-white">
              <span>یادداشت‌های شخصی این گزارش {analysis.notes?.trim() ? "•" : ""}</span>
              <ChevronDown className="h-4 w-4 text-[#8C95A8]" />
            </summary>
            <div className="border-t border-white/[0.06] p-3">
              <textarea
                rows={2}
                value={analysis.notes ?? ""}
                onChange={(e) => onUpdateNotes(e.target.value)}
                placeholder="یادداشت برای خودتان یا تدوینگر (خودکار در این دستگاه ذخیره می‌شود)..."
                className="w-full rounded-md border border-white/[0.1] bg-[#0B0D11] px-3 py-2 text-xs leading-6 text-[#F1F3F6] placeholder-[#5A6376] focus:border-[#D62839] focus:outline-none"
              />
            </div>
          </details>
        )}

        {r.limitationsNote && (
          <div className="rounded-md border border-[#FBBF24]/25 bg-[#FBBF24]/[0.06] px-4 py-3 text-xs leading-6 text-[#FDE68A]">
            <span className="font-semibold">محدودیت‌های تحلیل: </span>
            {r.limitationsNote}
          </div>
        )}
      </div>

      {/* Scrollable Tabs */}
      <div className="no-print flex items-center gap-4 sm:gap-5 overflow-x-auto border-b border-white/[0.08] pb-px">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`relative pb-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? "text-[#F1F3F6]"
                : "text-[#8C95A8] hover:text-[#D8DDE6]"
            }`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <span className="absolute bottom-0 right-0 left-0 h-0.5 bg-[#D62839]" />
            )}
          </button>
        ))}
      </div>

      {/* B) Hook & Retention Audit */}
      {showHook && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[#F1F3F6]">تحلیل قلاب و نگه‌داشت مخاطب</h3>
            {r.hookAudit && <MetaBadge confidence={r.hookAudit.confidence} />}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F1F3F6]">
                  سه ثانیه اول و قلاب شروع
                </h4>
                <AssessmentLabel
                  value={r.hookAudit?.firstThreeSecondsAssessment ?? r.hookAnalysis.assessment}
                />
              </div>
              <p className="text-sm leading-7 text-[#C6CCD8]">
                {r.hookAudit?.firstThreeSecondsDetail ?? r.hookAnalysis.detail}
              </p>
              <div className="pt-1 flex items-center gap-2">
                <TimestampButton
                  timestamp={r.hookAudit?.mainHookTimestamp ?? r.hookAnalysis.timestamp}
                  seconds={r.hookAudit?.mainHookSeconds ?? r.hookAnalysis.seconds}
                  onSeek={onSeek}
                />
                <span className="text-xs text-[#9BA3B4]">
                  {r.hookAudit?.mainHookDescription || "لحظه قلاب اصلی"}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-2">
              <h4 className="text-sm font-semibold text-[#F1F3F6]">جمع‌بندی کلی و عوامل نگهداشت</h4>
              <p className="text-sm leading-7 text-[#C6CCD8]">{r.overallImpression}</p>
              {r.hookAudit?.retentionTriggers && r.hookAudit.retentionTriggers.length > 0 && (
                <ul className="pt-1 list-disc list-inside space-y-1 text-xs text-[#AAB3C4]">
                  {r.hookAudit.retentionTriggers.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {r.hookAudit && r.hookAudit.dropOffRisks.length > 0 && (
            <div className="rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-3">
              <h4 className="text-sm font-semibold text-[#F87171]">
                نقاط خطر خروج مخاطب و بخش‌های کند / کم‌اثر
              </h4>
              <div className="divide-y divide-white/[0.06]">
                {r.hookAudit.dropOffRisks.map((risk, idx) => (
                  <div key={idx} className="py-3 first:pt-1 space-y-1.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <TimestampButton
                          timestamp={risk.timestamp}
                          seconds={risk.seconds}
                          onSeek={onSeek}
                        />
                        <span className="text-xs font-semibold text-[#E2E6EE]">
                          {risk.type}
                        </span>
                      </div>
                      <span className={`text-xs font-semibold ${priorityTextColor(risk.priority)}`}>
                        اولویت: {risk.priority}
                      </span>
                    </div>
                    <p className="text-xs leading-6 text-[#B8C0CF]">{risk.reason}</p>
                    <p className="text-xs leading-6 text-[#E2E6EE] bg-[#0F131A] rounded px-3 py-1.5">
                      <span className="font-semibold">راهکار: </span>
                      {risk.fix}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {r.hookAudit && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-md border border-white/[0.08] bg-[#141820] p-3.5 space-y-1.5">
                <span className="font-semibold text-[#F1F3F6]">بهبود شروع</span>
                <p className="leading-6 text-[#AAB3C4]">{r.hookAudit.introRecommendation}</p>
              </div>
              <div className="rounded-md border border-white/[0.08] bg-[#141820] p-3.5 space-y-1.5">
                <span className="font-semibold text-[#F1F3F6]">بهبود میانه</span>
                <p className="leading-6 text-[#AAB3C4]">{r.hookAudit.midRecommendation}</p>
              </div>
              <div className="rounded-md border border-white/[0.08] bg-[#141820] p-3.5 space-y-1.5">
                <span className="font-semibold text-[#F1F3F6]">بهبود پایان</span>
                <p className="leading-6 text-[#AAB3C4]">{r.hookAudit.outroRecommendation}</p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* A) Scene Breakdown + Real Keyframes (uploaded videos) */}
      {showScenes && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-bold text-[#F1F3F6]">تقسیم صحنه‌ها و نماها</h3>
            <span className="text-xs text-[#8C95A8]">
              {analysis.metadata.sourceType === "upload"
                ? "فریم‌های واقعی از فایل آپلودشده استخراج می‌شوند"
                : "برای لینک‌های یوتیوب به‌دلیل محدودیت مرورگر، پخش‌کننده مستقیم روی هر تایم‌کد باز می‌شود"}
            </span>
          </div>

          {!r.scenes || r.scenes.length === 0 ? (
            <div className="rounded-md border border-white/[0.08] bg-[#141820] p-5 text-xs leading-6 text-[#9BA3B4]">
              این گزارش با نسخه قبلی ذخیره شده و تقسیم صحنه‌ها را ندارد. با زدن «بازبینی مجدد» گزارش کامل صحنه‌ها، قلاب ۳ ثانیه اول و تحلیل صدا ساخته می‌شود.
            </div>
          ) : (
            <div className="space-y-3">
              {r.scenes.map((sc) => {
                const frameSrc = findClosestKeyframe(keyframes, sc.startSeconds);
                return (
                  <details
                    key={sc.index}
                    open={sc.index <= 2}
                    className="group rounded-lg border border-white/[0.08] bg-[#141820] overflow-hidden"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.02]">
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <span className="text-xs text-[#6B7487] tabular-time">
                          #{sc.index}
                        </span>
                        <TimestampButton
                          timestamp={`${sc.startTime}–${sc.endTime}`}
                          seconds={sc.startSeconds}
                          onSeek={(sec) => onSeek(sec)}
                        />
                        <span className="text-sm font-semibold text-[#F1F3F6] truncate">
                          {sc.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="hidden sm:block">
                          <MetaBadge basis={sc.basis} confidence={sc.confidence} />
                        </div>
                        <ChevronDown className="h-4 w-4 text-[#8C95A8] transition-transform group-open:rotate-180" />
                      </div>
                    </summary>

                    <div className="border-t border-white/[0.06] p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 text-xs leading-6">
                      {frameSrc && (
                        <div className="sm:col-span-4">
                          <button
                            type="button"
                            onClick={() => onSeek(sc.startSeconds)}
                            className="block w-full overflow-hidden rounded border border-white/[0.1] cursor-pointer"
                            title="پرش به این لحظه"
                          >
                            <img
                              src={frameSrc}
                              alt={`فریم صحنه ${sc.index}`}
                              className="aspect-video w-full object-cover"
                            />
                          </button>
                        </div>
                      )}
                      <div className={`${frameSrc ? "sm:col-span-8" : "sm:col-span-12"} space-y-2`}>
                        <div className="sm:hidden">
                          <MetaBadge basis={sc.basis} confidence={sc.confidence} />
                        </div>
                        <p className="text-[#D8DDE6]">
                          <span className="font-semibold text-white">اتفاقات تصویری: </span>
                          {sc.visualEvents}
                        </p>
                        {sc.onScreenText && (
                          <p className="text-[#C6CCD8]">
                            <span className="font-semibold text-white">متن روی تصویر: </span>
                            {sc.onScreenText}
                          </p>
                        )}
                        {sc.audioCues && (
                          <p className="text-[#C6CCD8]">
                            <span className="font-semibold text-white">صدا و افکت: </span>
                            {sc.audioCues}
                          </p>
                        )}
                        <p className="text-[#AAB3C4]">
                          <span className="font-semibold text-[#F1F3F6]">ریتم: </span>
                          {sc.pacingNote}
                        </p>
                        <p className="text-[#9BA3B4] bg-[#0F131A] rounded px-3 py-1.5">
                          <span className="font-semibold text-[#E2E6EE]">شواهد: </span>
                          {sc.evidence}
                        </p>
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* C) Dedicated Audio Audit */}
      {showAudio && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#F1F3F6]">
              <Volume2 className="h-5 w-5 text-[#D62839]" />
              <span>تحلیل تخصصی صدا و هماهنگی با تصویر</span>
            </h3>
            {r.audioAudit && <MetaBadge confidence={r.audioAudit.confidence} />}
          </div>

          {!r.audioAudit ? (
            <div className="rounded-md border border-white/[0.08] bg-[#141820] p-5 text-xs leading-6 text-[#9BA3B4]">
              تحلیل تخصصی صدا در این گزارش قبلی ذخیره نشده است. برای دریافت بررسی گفتار، موزیک، SFX و سکوت‌ها روی «بازبینی مجدد» بزنید.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-6">
                <div className="rounded-md border border-white/[0.08] bg-[#141820] p-3.5 space-y-1">
                  <span className="font-semibold text-[#F1F3F6]">وضوح گفتار</span>
                  <p className="text-[#B8C0CF]">{r.audioAudit.speechClarity}</p>
                </div>
                <div className="rounded-md border border-white/[0.08] bg-[#141820] p-3.5 space-y-1">
                  <span className="font-semibold text-[#F1F3F6]">بلندی صدا و کلیپینگ</span>
                  <p className="text-[#B8C0CF]">{r.audioAudit.loudnessAndClipping}</p>
                </div>
                <div className="rounded-md border border-white/[0.08] bg-[#141820] p-3.5 space-y-1">
                  <span className="font-semibold text-[#F1F3F6]">نویز و ایرادهای شنیداری</span>
                  <p className="text-[#B8C0CF]">{r.audioAudit.noiseAndIssues}</p>
                </div>
                <div className="rounded-md border border-white/[0.08] bg-[#141820] p-3.5 space-y-1">
                  <span className="font-semibold text-[#F1F3F6]">هماهنگی ضرب موسیقی با کات‌ها</span>
                  <p className="text-[#B8C0CF]">{r.audioAudit.musicBeatSync}</p>
                </div>
              </div>

              <div className="rounded-md border border-[#D62839]/25 bg-[#D62839]/[0.06] p-4 text-xs leading-6 text-[#E2E6EE]">
                <span className="font-semibold text-white">پیشنهاد میکس و بالانس صدا: </span>
                {r.audioAudit.mixRecommendation}
              </div>

              {r.audioAudit.segments.length > 0 && (
                <div className="rounded-lg border border-white/[0.08] bg-[#141820] divide-y divide-white/[0.06]">
                  {r.audioAudit.segments.map((seg, i) => (
                    <div
                      key={i}
                      className="flex flex-col sm:flex-row sm:items-start gap-2.5 p-3.5 text-xs"
                    >
                      <div className="flex items-center gap-2 shrink-0">
                        <TimestampButton
                          timestamp={`${seg.startTime}–${seg.endTime}`}
                          seconds={seg.startSeconds}
                          onSeek={onSeek}
                        />
                        <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[#E2E6EE]">
                          {seg.elementType}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[#D8DDE6] leading-6">{seg.description}</p>
                        <p className="text-[#9BA3B4]">{seg.syncNote}</p>
                      </div>
                      <MetaBadge confidence={seg.confidence} />
                    </div>
                  ))}
                </div>
              )}

              {r.audioAudit.suggestedSfxOrPauses.length > 0 && (
                <div className="rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#F1F3F6]">
                    نقاط مناسب برای افزودن افکت صوتی یا مکث
                  </h4>
                  <div className="space-y-2">
                    {r.audioAudit.suggestedSfxOrPauses.map((item, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs">
                        <TimestampButton
                          timestamp={item.timestamp}
                          seconds={item.seconds}
                          onSeek={onSeek}
                        />
                        <p className="text-[#C6CCD8] leading-6">{item.suggestion}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Craft Dimensions (Collapsible) */}
      {showCategories && r.categories.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-lg font-bold text-[#F1F3F6]">تحلیل محورهای تخصصی</h3>
            <span className="text-xs text-[#8C95A8] tabular-time">
              {filteredCategories.length} از {r.categories.length} محور
            </span>
          </div>

          {filteredCategories.length === 0 ? (
            <div className="rounded-md border border-white/[0.08] bg-[#141820] px-4 py-8 text-center text-sm text-[#9BA3B4]">
              محوری با وضعیت «{assessmentFilter}» وجود ندارد.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredCategories.map((cat) => {
                const origIdx = r.categories.indexOf(cat);
                return (
                  <details
                    key={cat.key || origIdx}
                    open={origIdx < 3 || assessmentFilter !== "all"}
                    className="group rounded-lg border border-white/[0.08] bg-[#141820] overflow-hidden"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/[0.02]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs text-[#6B7487] tabular-time shrink-0">
                          {String(origIdx + 1).padStart(2, "0")}.
                        </span>
                        <h4 className="text-sm font-semibold text-[#F1F3F6] truncate">
                          {cat.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <AssessmentLabel value={cat.assessment} />
                        <ChevronDown className="h-4 w-4 text-[#8C95A8] transition-transform group-open:rotate-180" />
                      </div>
                    </summary>

                    <div className="border-t border-white/[0.06] px-4 py-4 space-y-3">
                      <p className="text-sm leading-7 text-[#CDD3DF]">{cat.analysis}</p>
                      {cat.examples.length > 0 && (
                        <div className="space-y-2.5 pt-1">
                          {cat.examples.map((ex, eIdx) => (
                            <div
                              key={`${cat.key}-ex-${eIdx}`}
                              className="flex flex-col gap-1 rounded-md bg-[#0F131A] p-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <TimestampButton
                                  timestamp={ex.timestamp}
                                  seconds={ex.seconds}
                                  onSeek={onSeek}
                                />
                                <MetaBadge basis={ex.basis} confidence={ex.confidence} />
                              </div>
                              <p className="leading-6 text-[#B8C0CF]">{ex.observation}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Strengths & Weaknesses */}
      {showSW && (
        <section className="space-y-6">
          <h3 className="text-lg font-bold text-[#F1F3F6]">نقاط قوت، ضعف و چک‌لیست اصلاح</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#4ADE80]/25 pb-2">
                <h4 className="text-sm font-semibold text-[#4ADE80]">نقاط قوت</h4>
                <span className="text-xs text-[#8C95A8] tabular-time">
                  {r.strengths.length} مورد
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {r.strengths.map((item, idx) => (
                  <div key={`str-${idx}`} className="py-3.5 first:pt-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h5 className="text-sm font-semibold text-[#F1F3F6] leading-6">
                        {item.title}
                      </h5>
                      <TimestampButton
                        timestamp={item.timestamp}
                        seconds={item.seconds}
                        onSeek={onSeek}
                      />
                    </div>
                    <p className="text-xs leading-6 text-[#B8C0CF]">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#F87171]/25 pb-2">
                <h4 className="text-sm font-semibold text-[#F87171]">نقاط ضعف و اصلاح</h4>
                <span className="text-xs text-[#8C95A8] tabular-time">
                  {r.weaknesses.length} مورد
                </span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {r.weaknesses.map((item, idx) => {
                  const checkId = `wk-${idx}`;
                  const checked = completedSet.has(checkId);
                  return (
                    <div
                      key={checkId}
                      className={`py-3.5 first:pt-1 space-y-2 transition-opacity ${
                        checked ? "opacity-55" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                          {onToggleCheck && (
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleCheck(checkId)}
                              className="no-print mt-1 h-4 w-4 shrink-0 rounded accent-[#4ADE80] cursor-pointer"
                            />
                          )}
                          <h5
                            className={`text-sm font-semibold text-[#F1F3F6] leading-6 ${
                              checked ? "line-through" : ""
                            }`}
                          >
                            {item.title}
                          </h5>
                        </label>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.priority && (
                            <span className={`text-[11px] font-semibold ${priorityTextColor(item.priority)}`}>
                              {item.priority}
                            </span>
                          )}
                          <TimestampButton
                            timestamp={item.timestamp}
                            seconds={item.seconds}
                            onSeek={onSeek}
                          />
                        </div>
                      </div>
                      <p className="text-xs leading-6 text-[#B8C0CF]">{item.detail}</p>
                      {item.suggestion && (
                        <p className="text-xs leading-6 text-[#D8DDE6] bg-[#161A22] rounded px-3 py-2">
                          <span className="font-semibold text-[#F1F3F6]">پیشنهاد: </span>
                          {item.suggestion}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {r.actionPlan.length > 0 && (
            <div className="border-t border-white/[0.08] pt-5 space-y-3">
              <h4 className="text-base font-semibold text-[#F1F3F6]">
                برنامه عملی برای ویدیوی بعدی
              </h4>
              <div className="divide-y divide-white/[0.06]">
                {r.actionPlan.map((step, idx) => {
                  const checkId = `ap-${idx}`;
                  const checked = completedSet.has(checkId);
                  return (
                    <label
                      key={checkId}
                      className={`flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-4 py-3 text-sm transition-opacity ${
                        onToggleCheck ? "cursor-pointer" : ""
                      } ${checked ? "opacity-55" : ""}`}
                    >
                      <div className="flex items-center gap-2 shrink-0 w-24">
                        {onToggleCheck && (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleCheck(checkId)}
                            className="no-print h-4 w-4 rounded accent-[#4ADE80] cursor-pointer"
                          />
                        )}
                        <span className={`text-xs font-semibold ${priorityTextColor(step.priority)}`}>
                          {step.priority}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className={`font-semibold text-[#F1F3F6] ${checked ? "line-through" : ""}`}>
                          {step.title}
                        </p>
                        <p className="text-xs text-[#AAB3C4] leading-6">{step.detail}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Timeline */}
      {showTimeline && r.timeline.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-bold text-[#F1F3F6]">تایم‌لاین لحظات کلیدی</h3>
            <span className="text-xs text-[#8C95A8]">برای پرش روی تایم‌کد بزنید</span>
          </div>

          <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
            {r.timeline.map((beat, idx) => (
              <div
                key={`tl-${idx}-${beat.seconds}`}
                className="flex items-start gap-3.5 py-3 text-sm hover:bg-white/[0.02] px-1"
              >
                <TimestampButton
                  timestamp={beat.timestamp}
                  seconds={beat.seconds}
                  onSeek={onSeek}
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#F1F3F6]">{beat.title}</span>
                    {beat.phase && (
                      <span className="text-xs text-[#8C95A8]">· {beat.phase}</span>
                    )}
                  </div>
                  <p className="text-xs text-[#AAB3C4] leading-6">{beat.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* E) Editing Blueprint */}
      {showBlueprint && (
        <section className="space-y-4 border-t border-white/[0.08] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#F1F3F6]">
                <Clapperboard className="h-5 w-5 text-[#D62839]" />
                <span>نقشه اجرایی تدوین</span>
              </h3>
              <p className="text-xs text-[#9BA3B4]">
                تبدیل شواهد تحلیل به دستورالعمل دقیق صحنه‌به‌صحنه برای تدوینگر یا ابزار تولید ویدیو
              </p>
            </div>
          </div>

          {onGenerateBlueprint && (
            <div className="no-print rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-3">
              <label className="block text-xs font-medium text-[#E2E6EE]">
                هدف نسخه جدید (اختیاری):
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={blueprintGoal}
                  onChange={(e) => setBlueprintGoal(e.target.value)}
                  placeholder="مثلاً: ریتم سریع‌تر برای یوتیوب شورتس یا افزایش ریتنشن دقیقه اول..."
                  className="flex-1 min-w-0 rounded-md border border-white/[0.12] bg-[#0B0D11] px-3 py-2 text-xs text-[#F1F3F6] placeholder-[#5A6376] focus:border-[#D62839] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onGenerateBlueprint(blueprintGoal)}
                  disabled={isGeneratingBlueprint}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D62839] px-4 py-2 text-xs font-semibold text-white hover:bg-[#BE2030] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {isGeneratingBlueprint ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>در حال ساخت نقشه...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{blueprint ? "بازتولید نقشه تدوین" : "ساخت نقشه تدوین"}</span>
                    </>
                  )}
                </button>
              </div>
              {blueprintError && (
                <div className="flex items-start gap-2 rounded border border-[#DC2626]/30 bg-[#DC2626]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{blueprintError}</span>
                </div>
              )}
            </div>
          )}

          {blueprint && (
            <div className="space-y-4">
              <div className="rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-2 text-xs leading-6">
                <h4 className="text-sm font-bold text-[#F1F3F6]">{blueprint.title}</h4>
                <p className="text-[#D8DDE6]">{blueprint.overallDirection}</p>
                <p className="text-[#9BA3B4]">
                  <span className="font-semibold text-[#E2E6EE]">پروفایل موسیقی و ریتم: </span>
                  {blueprint.musicProfile}
                </p>
              </div>

              <div className="space-y-2.5">
                {blueprint.scenes.map((sc) => (
                  <details
                    key={sc.order}
                    open={sc.order <= 2}
                    className="group rounded-lg border border-white/[0.08] bg-[#141820] overflow-hidden"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-white/[0.02]">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#D62839] tabular-time">
                          صحنه {sc.order}
                        </span>
                        <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[#E2E6EE] tabular-time">
                          {sc.timeRange}
                        </span>
                        <span className="font-semibold text-[#F1F3F6]">{sc.purpose}</span>
                      </div>
                      <span className={`text-[11px] font-semibold shrink-0 ${priorityTextColor(sc.priority)}`}>
                        {sc.priority}
                      </span>
                    </summary>
                    <div className="border-t border-white/[0.06] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-6">
                      <p className="text-[#C6CCD8]"><strong className="text-white">کات و قاب:</strong> {sc.cutsAndFraming}</p>
                      <p className="text-[#C6CCD8]"><strong className="text-white">زوم و ترنزیشن:</strong> {sc.zoomsAndTransitions}</p>
                      <p className="text-[#C6CCD8]"><strong className="text-white">متن و زیرنویس:</strong> {sc.textAndGraphics}</p>
                      <p className="text-[#C6CCD8]"><strong className="text-white">B-Roll / میم:</strong> {sc.brollAndMemes}</p>
                      <p className="text-[#C6CCD8]"><strong className="text-white">SFX و صدا:</strong> {sc.sfxAndAudio}</p>
                      <p className="text-[#C6CCD8]"><strong className="text-white">موسیقی و ریتم:</strong> {sc.musicAndPacing}</p>
                      <p className="sm:col-span-2 rounded bg-[#0F131A] p-3 text-[#E2E6EE]">
                        <strong>دستور اجرا:</strong> {sc.instruction}
                        <br />
                        <strong className="text-[#4ADE80]">نتیجه مورد انتظار:</strong> {sc.expectedResult}
                        <br />
                        <span className="text-[#9BA3B4]">وابستگی: {sc.dependsOn}</span>
                      </p>
                    </div>
                  </details>
                ))}
              </div>

              {blueprint.executionOrder.length > 0 && (
                <div className="rounded-lg border border-white/[0.08] bg-[#141820] p-4 space-y-2 text-xs">
                  <h4 className="font-semibold text-[#F1F3F6]">ترتیب پیشنهادی اجرای مراحل</h4>
                  <ol className="list-decimal list-inside space-y-1.5 text-[#C6CCD8] leading-6">
                    {blueprint.executionOrder.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {blueprint.assumptionsAndLimits && (
                <p className="text-xs leading-6 text-[#FDE68A] bg-[#FBBF24]/[0.06] border border-[#FBBF24]/25 rounded-md px-4 py-2.5">
                  <strong>فرض‌ها و محدودیت‌ها:</strong> {blueprint.assumptionsAndLimits}
                </p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
