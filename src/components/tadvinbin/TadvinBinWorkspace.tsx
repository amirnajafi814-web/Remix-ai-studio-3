import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  BookOpenCheck,
  Clock,
  FileBarChart2,
  GitCompareArrows,
  Link2,
  Loader2,
  Microscope,
  Play,
  ScanSearch,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ANALYSIS_MODE_META,
  DEFAULT_SAMPLE_URL,
  extractYouTubeVideoId,
} from "../../shared/youtube";
import type {
  AnalysisMode,
  AnalysisReport,
  ChatMessage,
  DeepComparisonReport,
  EditingBlueprint,
  ProjectRecord,
  PromptPack,
  SavedAnalysis,
  StructuredAnalysisReport,
  VideoMetadata,
} from "../../shared/youtube";
import type { SavedDissection } from "../../shared/dissection";
import { AnalysisReportView } from "./AnalysisReportView";
import { CompareView } from "./CompareView";
import { DissectionView } from "./DissectionView";
import { FollowUpChat } from "./FollowUpChat";
import { HistoryView } from "./HistoryView";
import { PromptAssistantView } from "./PromptAssistantView";
import { ProductionGuideView, type GuideSourceContext } from "./ProductionGuideView";
import { ReferenceLinksView } from "./ReferenceLinksView";
import { ReportsHubView } from "./ReportsHubView";
import { postAiJson, postRawBinaryJson } from "../../utils/aiClient";
import type { ActiveStyleBridge } from "../../utils/referenceLinks";
import { YouTubePlayer } from "./YouTubePlayer";

export type TadvinBinTab =
  | "analyze"
  | "references"
  | "guide"
  | "dissect"
  | "prompts"
  | "compare"
  | "reports"
  | "history";

const STORAGE_KEY = "tadvinbin_saved_analyses_v1";
const PROJECTS_STORAGE_KEY = "tadvinbin_projects_v1";
const COMPARISONS_STORAGE_KEY = "tadvinbin_comparisons_v1";
const DISSECTIONS_STORAGE_KEY = "tadvinbin_dissections_v1";
const MAX_UPLOAD_BYTES = 250 * 1024 * 1024;

function loadJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveJsonArray<T>(key: string, items: T[], cap = 50): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, cap)));
  } catch {
    // ignore quota error
  }
}

function formatBytesShort(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function buildEditorPromptFromReport(entry: SavedAnalysis): string {
  if (entry.report.kind === "custom") {
    return `بر اساس تحلیل ویدیوی «${entry.metadata.title}»:\n${entry.report.answer.slice(0, 3500)}`;
  }
  const r = entry.report;
  const weaknesses = r.weaknesses
    .slice(0, 6)
    .map((w) => `- [${w.timestamp}] ${w.title}: ${w.suggestion}`)
    .join("\n");
  const actions = r.actionPlan
    .slice(0, 6)
    .map((a) => `- (${a.priority}) ${a.title}: ${a.detail}`)
    .join("\n");
  return [
    `بر اساس گزارش تحلیل «${entry.metadata.title}» (سبک: ${r.videoGenre}) این اصلاحات را روی تایم‌لاین پیاده کن:`,
    r.summary ? `خلاصه: ${r.summary}` : "",
    weaknesses ? `ایرادات اولویت‌دار برای اصلاح:\n${weaknesses}` : "",
    actions ? `برنامه اقدام:\n${actions}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 6500);
}

function buildBridgeFromAnalysis(entry: SavedAnalysis): ActiveStyleBridge {
  const prompt = buildEditorPromptFromReport(entry);
  if (entry.report.kind === "custom") {
    return {
      id: `bridge-analysis-${entry.id}`,
      sourceKind: "analysis_report",
      title: entry.metadata.title,
      platformLabel: entry.metadata.sourceType === "youtube" ? "یوتیوب" : "ویدیوی آپلودشده",
      summary: entry.report.answer.slice(0, 260),
      promptTemplate: prompt,
      createdAt: new Date().toISOString(),
    };
  }
  const r = entry.report;
  return {
    id: `bridge-analysis-${entry.id}`,
    sourceKind: "analysis_report",
    title: entry.metadata.title,
    platformLabel: entry.metadata.sourceType === "youtube" ? "یوتیوب" : "ویدیوی آپلودشده",
    summary: r.summary || r.overallImpression || "",
    hookStyle: r.hookAnalysis?.detail || "",
    keyTechniques: r.strengths.slice(0, 5).map((s) => s.title),
    promptTemplate: prompt,
    createdAt: new Date().toISOString(),
  };
}

function buildGuideContextFromAnalysis(entry: SavedAnalysis): GuideSourceContext {
  if (entry.report.kind === "custom") {
    return {
      sourceTitle: entry.metadata.title,
      sourceUrl: entry.metadata.canonicalUrl || undefined,
      styleContext: entry.report.answer.slice(0, 2500),
    };
  }
  const r = entry.report;
  return {
    sourceTitle: entry.metadata.title,
    sourceUrl: entry.metadata.canonicalUrl || undefined,
    styleContext: [
      `سبک ویدیو: ${r.videoGenre}`,
      `خلاصه: ${r.summary}`,
      r.hookAnalysis?.detail ? `تحلیل قلاب: ${r.hookAnalysis.detail}` : "",
      r.strengths.length
        ? `نقاط قوت: ${r.strengths.slice(0, 5).map((s) => s.title).join(" | ")}`
        : "",
      r.actionPlan.length
        ? `برنامه اقدام: ${r.actionPlan.slice(0, 4).map((a) => a.title).join(" | ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

interface TadvinBinWorkspaceProps {
  onClose: () => void;
  onSendPromptToEditor: (prompt: string, bridge?: ActiveStyleBridge) => void;
  initialTab?: TadvinBinTab;
  embedded?: boolean;
  activeStyleBridge?: ActiveStyleBridge | null;
  onSetActiveStyleBridge?: (bridge: ActiveStyleBridge | null) => void;
}

export function TadvinBinWorkspace({
  onClose,
  onSendPromptToEditor,
  initialTab = "analyze",
  embedded = false,
  activeStyleBridge = null,
  onSetActiveStyleBridge,
}: TadvinBinWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TadvinBinTab>(initialTab);
  const [guideInitialContext, setGuideInitialContext] = useState<GuideSourceContext | null>(null);
  const [history, setHistory] = useState<SavedAnalysis[]>(() =>
    loadJsonArray<SavedAnalysis>(STORAGE_KEY)
  );
  const [projects, setProjects] = useState<ProjectRecord[]>(() =>
    loadJsonArray<ProjectRecord>(PROJECTS_STORAGE_KEY)
  );
  const [comparisons, setComparisons] = useState<DeepComparisonReport[]>(() =>
    loadJsonArray<DeepComparisonReport>(COMPARISONS_STORAGE_KEY)
  );
  const [dissections, setDissections] = useState<SavedDissection[]>(() =>
    loadJsonArray<SavedDissection>(DISSECTIONS_STORAGE_KEY)
  );

  // Source & analysis controls
  const [source, setSource] = useState<"youtube" | "upload">("youtube");
  const [urlInput, setUrlInput] = useState(DEFAULT_SAMPLE_URL);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<AnalysisMode>("editing_review");
  const [focusPrompt, setFocusPrompt] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  // Active report & async state
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(
    () => loadJsonArray<SavedAnalysis>(STORAGE_KEY)[0]?.id ?? null
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{ seconds: number; nonce: number } | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isGeneratingBlueprint, setIsGeneratingBlueprint] = useState(false);
  const [blueprintError, setBlueprintError] = useState<string | null>(null);
  const [promptSourceId, setPromptSourceId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[] | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => saveJsonArray(STORAGE_KEY, history, 50), [history]);
  useEffect(() => saveJsonArray(PROJECTS_STORAGE_KEY, projects, 30), [projects]);
  useEffect(() => saveJsonArray(COMPARISONS_STORAGE_KEY, comparisons, 30), [comparisons]);
  useEffect(() => saveJsonArray(DISSECTIONS_STORAGE_KEY, dissections, 25), [dissections]);

  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedSec(0);
      return;
    }
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  const activeAnalysis = useMemo(
    () => history.find((item) => item.id === activeAnalysisId) ?? null,
    [history, activeAnalysisId]
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const showNotice = (msg: string) => setNotice(msg);

  const handleSendToEditor = (prompt: string, bridge?: ActiveStyleBridge) => {
    const clean = prompt.trim();
    if (!clean) return;
    onSendPromptToEditor(clean, bridge);
  };

  async function runAnalysis(overrideStart?: string, overrideEnd?: string) {
    setAnalyzeError(null);
    const useStart = overrideStart ?? startTime;
    const useEnd = overrideEnd ?? endTime;

    if (source === "youtube") {
      const videoId = extractYouTubeVideoId(urlInput);
      if (!videoId) {
        setAnalyzeError("لینک یوتیوب معتبر نیست. لطفاً لینک کامل ویدیو را وارد کنید.");
        return;
      }
    } else if (!selectedFile) {
      setAnalyzeError("لطفاً یک فایل ویدیو (MP4، WebM، MOV یا MKV) انتخاب کنید.");
      return;
    } else if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setAnalyzeError("حجم فایل بیشتر از ۲۵۰ مگابایت است. لطفاً نسخه سبک‌تر (مثلاً 720p) ارسال کنید.");
      return;
    }

    if (mode === "custom" && !focusPrompt.trim()) {
      setAnalyzeError("در حالت پرسش دلخواه، لطفاً سؤال خود را بنویسید.");
      return;
    }

    setIsAnalyzing(true);
    try {
      let data: { metadata: VideoMetadata; report: AnalysisReport };
      if (source === "youtube") {
        data = await postAiJson<{ metadata: VideoMetadata; report: AnalysisReport }>(
          "/api/youtube/analyze",
          {
            url: urlInput,
            mode,
            focusPrompt,
            startTime: useStart,
            endTime: useEnd,
          },
          { timeoutMs: 120_000, contextLabel: "تحلیل ویدیوی یوتیوب" }
        );
      } else {
        const file = selectedFile!;
        data = await postRawBinaryJson<{ metadata: VideoMetadata; report: AnalysisReport }>(
          "/api/video/upload-raw",
          file,
          {
            timeoutMs: 180_000,
            contextLabel: "تحلیل فایل ویدیو",
            headers: {
              "Content-Type": file.type || "video/mp4",
              "x-file-name": encodeURIComponent(file.name),
              "x-analysis-mode": mode,
              "x-focus-prompt": encodeURIComponent(focusPrompt),
              "x-start-time": useStart.trim(),
              "x-end-time": useEnd.trim(),
            },
          }
        );
      }

      const entry: SavedAnalysis = {
        id: `analysis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        mode,
        focusPrompt: focusPrompt.trim(),
        metadata: data.metadata,
        report: data.report,
        chat: [],
      };
      setHistory((prev) => [entry, ...prev]);
      setActiveAnalysisId(entry.id);
      setActiveTab("analyze");
      showNotice("تحلیل با موفقیت آماده و ذخیره شد.");
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : "خطای غیرمنتظره در تحلیل.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleFollowUpSend(question: string) {
    if (!activeAnalysis || activeAnalysis.metadata.sourceType !== "youtube") {
      setChatError("پرسش‌وپاسخ تعقیبی فقط برای تحلیل‌های یوتیوب فعال است.");
      return;
    }
    setChatError(null);
    setChatLoading(true);
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    };
    const nextChat = [...activeAnalysis.chat, userMsg];
    setHistory((prev) =>
      prev.map((it) => (it.id === activeAnalysis.id ? { ...it, chat: nextChat } : it))
    );
    try {
      const json = await postAiJson<{ answer?: string }>(
        "/api/youtube/ask",
        {
          url: activeAnalysis.metadata.canonicalUrl,
          question,
          history: nextChat,
        },
        { timeoutMs: 90_000, contextLabel: "پرسش‌وپاسخ ویدیو" }
      );
      const aiMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: "assistant",
        content: String(json.answer ?? ""),
        createdAt: new Date().toISOString(),
      };
      setHistory((prev) =>
        prev.map((it) =>
          it.id === activeAnalysis.id ? { ...it, chat: [...nextChat, aiMsg] } : it
        )
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "خطا در دریافت پاسخ.");
    } finally {
      setChatLoading(false);
    }
  }

  async function handleGenerateBlueprint(goal: string) {
    if (!activeAnalysis || activeAnalysis.report.kind !== "structured") return;
    setBlueprintError(null);
    setIsGeneratingBlueprint(true);
    try {
      const json = await postAiJson<{ blueprint?: EditingBlueprint }>(
        "/api/analysis/blueprint",
        {
          title: activeAnalysis.metadata.title,
          report: activeAnalysis.report,
          userGoal: goal,
        },
        { timeoutMs: 110_000, contextLabel: "تولید نقشه تدوین" }
      );
      if (!json.blueprint) throw new Error("خطا در تولید نقشه تدوین.");
      const blueprint = json.blueprint;
      setHistory((prev) =>
        prev.map((it) => (it.id === activeAnalysis.id ? { ...it, blueprint } : it))
      );
      showNotice("نقشه اجرایی تدوین ساخته شد.");
    } catch (err) {
      setBlueprintError(err instanceof Error ? err.message : "خطا در ساخت نقشه تدوین.");
    } finally {
      setIsGeneratingBlueprint(false);
    }
  }

  const navTabs: Array<{
    id: TadvinBinTab;
    label: string;
    icon: typeof ScanSearch;
    badge?: number;
  }> = [
    { id: "analyze", label: "تحلیلگر", icon: ScanSearch },
    { id: "references", label: "لینک‌های مرجع", icon: Link2 },
    { id: "guide", label: "راهنمای تولید", icon: BookOpenCheck },
    { id: "dissect", label: "کالبدشکافی", icon: Microscope, badge: dissections.length || undefined },
    { id: "prompts", label: "پرامپت‌ساز", icon: Wand2 },
    { id: "compare", label: "مقایسه", icon: GitCompareArrows },
    { id: "reports", label: "گزارش‌ها", icon: FileBarChart2, badge: history.length || undefined },
    { id: "history", label: "تاریخچه", icon: Clock },
  ];

  return (
    <div
      dir="rtl"
      data-testid="tadvinbin-workspace"
      className={
        embedded
          ? "flex-1 min-h-0 flex flex-col bg-[#0E0B0A] text-[#FBF4ED] overflow-hidden"
          : "fixed inset-0 z-50 flex flex-col bg-[#0E0B0A] text-[#FBF4ED] overflow-hidden"
      }
    >
      {/* Unified Studio Header */}
      <header className="h-[48px] shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 bg-[#140F0D] border-b border-amber-200/[0.09]">
        <div className="flex items-center gap-2.5 min-w-0">
          {!embedded && (
            <button
              type="button"
              data-testid="tadvinbin-back-btn"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 text-xs font-bold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بازگشت به استودیو تدوین</span>
              <span className="sm:hidden">استودیو</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[14px] sm:text-[15px] font-extrabold text-[#FBF4ED] whitespace-nowrap">
              تدوین‌بین
            </span>
            <span className="hidden xl:inline text-[11px] text-amber-100/50 truncate">
              · تحلیل، لینک‌های مرجع و راهنمای تولید
            </span>
          </div>
        </div>

        {/* Navigation tabs */}
        <nav
          aria-label="بخش‌های تدوین‌بین"
          className="hidden lg:flex items-center gap-1 bg-amber-100/[0.04] p-1 rounded-lg overflow-x-auto"
        >
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`tb-tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-[#D62839] text-white"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span
                    className={`px-1.5 rounded text-[10px] font-mono-num ${
                      active ? "bg-white/20 text-white" : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {activeStyleBridge && (
            <span
              className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/18 border border-amber-400/35 text-[10px] font-bold text-amber-200 max-w-[160px]"
              title={`مرجع فعال هوش مصنوعی: ${activeStyleBridge.title}`}
            >
              <BookmarkCheck className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeStyleBridge.title}</span>
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تدوین‌بین"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-amber-100/60 hover:text-[#FBF4ED] hover:bg-amber-100/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile / Tablet tab strip */}
      <div className="lg:hidden flex items-center gap-1 px-2.5 py-2 overflow-x-auto bg-[#17110E] border-b border-amber-200/[0.08] shrink-0">
        {navTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`tb-mobile-tab-${t.id}`}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                active ? "bg-[#D62839] text-white" : "bg-amber-100/[0.06] text-amber-100/75"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Transient toast */}
      {notice && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-lg">
          {notice}
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-5">
        <div className="max-w-7xl mx-auto animate-view-in">
          {activeTab === "analyze" && (
            <div className="space-y-6">
              {/* Source & Analysis Launcher */}
              <section className="rounded-xl border border-white/[0.08] bg-[#1A1310] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <ScanSearch className="w-5 h-5 text-[#D62839]" />
                      تحلیل هوشمند ویدیو (یوتیوب یا فایل مستقیم)
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      بررسی ۱۲ محور تخصصی تدوین، ریتم، قلاب، صدا، تایم‌کد و ساخت پرامپت قابل اجرا در استودیوی تدوینگر
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg bg-[#0E0B0A] p-1 border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setSource("youtube")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        source === "youtube" ? "bg-[#D62839] text-white" : "text-slate-300 hover:text-white"
                      }`}
                    >
                      <Play className="w-3.5 h-3.5" />
                      لینک یوتیوب
                    </button>
                    <button
                      type="button"
                      onClick={() => setSource("upload")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        source === "upload" ? "bg-[#D62839] text-white" : "text-slate-300 hover:text-white"
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      آپلود فایل ویدیو
                    </button>
                  </div>
                </div>

                {source === "youtube" ? (
                  <div className="space-y-1.5">
                    <label htmlFor="tb-youtube-url" className="block text-xs font-medium text-slate-300">
                      آدرس ویدیوی عمومی یوتیوب:
                    </label>
                    <input
                      id="tb-youtube-url"
                      type="url"
                      dir="ltr"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full rounded-lg border border-white/[0.12] bg-[#0E0B0A] px-3 py-2.5 text-sm text-white font-mono focus:border-[#D62839] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-white/[0.18] bg-[#0E0B0A] p-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/mpeg"
                      className="hidden"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-sky-400" />
                      انتخاب فایل ویدیو (حداکثر ۲۵۰ MB)
                    </button>
                    <span className="text-xs text-slate-400">
                      {selectedFile
                        ? `${selectedFile.name} (${formatBytesShort(selectedFile.size)})`
                        : "هیچ فایلی انتخاب نشده"}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="md:col-span-2 flex flex-wrap gap-1.5">
                    {(["editing_review", "timeline", "summary", "custom"] as AnalysisMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMode(m)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                          mode === m
                            ? "border-[#D62839] bg-[#D62839]/20 text-white"
                            : "border-white/[0.1] bg-[#0E0B0A] text-slate-300 hover:text-white"
                        }`}
                      >
                        {ANALYSIS_MODE_META[m].shortLabel}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    dir="rtl"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder="شروع (اختیاری 00:00)"
                    className="rounded-lg border border-white/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-white focus:border-[#D62839] focus:outline-none"
                  />
                  <input
                    type="text"
                    dir="rtl"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    placeholder="پایان (اختیاری 02:30)"
                    className="rounded-lg border border-white/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-white focus:border-[#D62839] focus:outline-none"
                  />
                </div>

                <textarea
                  rows={2}
                  value={focusPrompt}
                  onChange={(e) => setFocusPrompt(e.target.value)}
                  placeholder={
                    mode === "custom"
                      ? "پرسش دقیق خود درباره ویدیو را بنویسید..."
                      : "تمرکز ویژه (اختیاری): مثلاً قلاب ۳ ثانیه اول، صداگذاری گل‌ها یا ریتم میانه..."
                  }
                  className="w-full rounded-lg border border-white/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs leading-6 text-white placeholder-slate-500 focus:border-[#D62839] focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="tb-start-analyze-btn"
                    onClick={() => runAnalysis()}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#D62839] hover:bg-[#BE2030] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>در حال تحلیل... ({elapsedSec}s)</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>شروع تحلیل هوشمند</span>
                      </>
                    )}
                  </button>

                  {activeAnalysis && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleSendToEditor(
                            buildEditorPromptFromReport(activeAnalysis),
                            buildBridgeFromAnalysis(activeAnalysis)
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-400/35 hover:bg-amber-500/30 px-4 py-2.5 text-xs font-bold text-amber-200 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>اعمال این تحلیل در هوش مصنوعی تدوینگر</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGuideInitialContext(buildGuideContextFromAnalysis(activeAnalysis));
                          setActiveTab("guide");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/18 border border-emerald-400/35 hover:bg-emerald-500/28 px-4 py-2.5 text-xs font-bold text-emerald-200 cursor-pointer"
                      >
                        <BookOpenCheck className="w-3.5 h-3.5" />
                        <span>چطور شبیه این ویدیو بسازم؟</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSetActiveStyleBridge?.(buildBridgeFromAnalysis(activeAnalysis));
                          showNotice("این تحلیل به عنوان مرجع سبک فعال هوش مصنوعی تدوینگر ثبت شد.");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100/[0.08] border border-amber-200/[0.14] hover:bg-amber-100/[0.14] px-3.5 py-2.5 text-xs font-semibold text-[#FBF4ED] cursor-pointer"
                      >
                        <BookmarkCheck className="w-3.5 h-3.5 text-amber-300" />
                        <span>مرجع فعال AI</span>
                      </button>
                    </>
                  )}
                </div>

                {analyzeError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{analyzeError}</span>
                  </div>
                )}
              </section>

              {/* Active Analysis Player + Report + Follow-Up Chat */}
              {activeAnalysis && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-4 space-y-4 xl:sticky xl:top-4">
                    {activeAnalysis.metadata.sourceType === "youtube" &&
                      activeAnalysis.metadata.videoId && (
                        <YouTubePlayer
                          videoId={activeAnalysis.metadata.videoId}
                          title={activeAnalysis.metadata.title}
                          thumbnailUrl={activeAnalysis.metadata.thumbnailUrl}
                          seekRequest={seekRequest}
                        />
                      )}
                    <div className="rounded-xl border border-white/[0.08] bg-[#1A1310] p-4 space-y-3">
                      <h3 className="text-sm font-bold text-white leading-6">
                        {activeAnalysis.metadata.title}
                      </h3>
                      <FollowUpChat
                        compact
                        messages={activeAnalysis.chat}
                        isLoading={chatLoading}
                        error={chatError}
                        onSend={handleFollowUpSend}
                        onSeek={(sec) => setSeekRequest({ seconds: sec, nonce: Date.now() })}
                      />
                    </div>
                  </div>
                  <div className="xl:col-span-8">
                    <AnalysisReportView
                      analysis={activeAnalysis}
                      onSeek={(sec) => setSeekRequest({ seconds: sec, nonce: Date.now() })}
                      onReanalyze={() => runAnalysis()}
                      onInspectSegment={(s, e) => {
                        setStartTime(s);
                        setEndTime(e);
                        runAnalysis(s, e);
                      }}
                      onToggleCheck={(checkId) =>
                        setHistory((prev) =>
                          prev.map((it) => {
                            if (it.id !== activeAnalysis.id) return it;
                            const current = it.completedChecks ?? [];
                            const next = current.includes(checkId)
                              ? current.filter((id) => id !== checkId)
                              : [...current, checkId];
                            return { ...it, completedChecks: next };
                          })
                        )
                      }
                      onGenerateBlueprint={handleGenerateBlueprint}
                      isGeneratingBlueprint={isGeneratingBlueprint}
                      blueprintError={blueprintError}
                      onOpenPrompts={() => {
                        setPromptSourceId(activeAnalysis.id);
                        setActiveTab("prompts");
                      }}
                      onUpdateNotes={(notes) =>
                        setHistory((prev) =>
                          prev.map((it) =>
                            it.id === activeAnalysis.id ? { ...it, notes } : it
                          )
                        )
                      }
                      isReanalyzing={isAnalyzing}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "references" && (
            <ReferenceLinksView
              activeStyleBridge={activeStyleBridge}
              onSetActiveStyleBridge={(bridge) => onSetActiveStyleBridge?.(bridge)}
              onOpenProductionGuide={(ctx) => {
                setGuideInitialContext(ctx);
                setActiveTab("guide");
              }}
              onSendPromptToEditor={handleSendToEditor}
              onJumpToUpload={() => {
                setSource("upload");
                setActiveTab("analyze");
              }}
              onNotify={showNotice}
            />
          )}

          {activeTab === "guide" && (
            <ProductionGuideView
              initialContext={guideInitialContext}
              onClearInitialContext={() => setGuideInitialContext(null)}
              activeStyleBridge={activeStyleBridge}
              onSetActiveStyleBridge={(bridge) => onSetActiveStyleBridge?.(bridge)}
              onSendPromptToEditor={handleSendToEditor}
              onNotify={showNotice}
            />
          )}

          {activeTab === "dissect" && (
            <DissectionView
              items={dissections}
              onSave={(entry) => {
                setDissections((prev) => [entry, ...prev.filter((d) => d.id !== entry.id)]);
                showNotice("گزارش کالبدشکافی ذخیره شد.");
              }}
              onUpdatePrompt={(id, prompt) =>
                setDissections((prev) =>
                  prev.map((d) =>
                    d.id === id
                      ? { ...d, payload: { ...d.payload, custom_prompt_override: prompt } }
                      : d
                  )
                )
              }
              onDelete={(id) => setDissections((prev) => prev.filter((d) => d.id !== id))}
              onSendToEditor={handleSendToEditor}
            />
          )}

          {activeTab === "prompts" && (
            <PromptAssistantView
              items={history}
              initialAnalysisId={promptSourceId ?? activeAnalysisId}
              onSavePrompts={(analysisId: string, promptPack: PromptPack) => {
                setHistory((prev) =>
                  prev.map((it) => (it.id === analysisId ? { ...it, prompts: promptPack } : it))
                );
                showNotice("بسته پرامپت ذخیره شد.");
              }}
              onStartNew={() => setActiveTab("analyze")}
              onSendToEditor={handleSendToEditor}
            />
          )}

          {activeTab === "compare" && (
            <CompareView
              items={history}
              initialSelectedIds={compareIds}
              savedComparisons={comparisons}
              onSaveComparison={(report) => {
                setComparisons((prev) => [report, ...prev]);
                showNotice("نتیجه مقایسه ذخیره شد.");
              }}
              onOpenReport={(item) => {
                setActiveAnalysisId(item.id);
                setActiveTab("analyze");
              }}
              onStartNew={() => setActiveTab("analyze")}
            />
          )}

          {activeTab === "reports" && (
            <ReportsHubView
              items={history}
              projects={projects}
              comparisons={comparisons}
              onOpenReport={(item) => {
                setActiveAnalysisId(item.id);
                setActiveTab("analyze");
              }}
              onOpenPrompts={(id) => {
                setPromptSourceId(id);
                setActiveTab("prompts");
              }}
              onDeleteComparison={(generatedAt) =>
                setComparisons((prev) => prev.filter((c) => c.generatedAt !== generatedAt))
              }
              onStartNew={() => setActiveTab("analyze")}
            />
          )}

          {activeTab === "history" && (
            <HistoryView
              items={history}
              projects={projects}
              activeId={activeAnalysisId}
              onSelect={(item) => {
                setActiveAnalysisId(item.id);
                setActiveTab("analyze");
              }}
              onDelete={(id) => {
                setHistory((prev) => prev.filter((it) => it.id !== id));
                if (activeAnalysisId === id) setActiveAnalysisId(null);
              }}
              onImport={(imported) => {
                setHistory((prev) => {
                  const ids = new Set(prev.map((p) => p.id));
                  return [...imported.filter((x) => !ids.has(x.id)), ...prev];
                });
                showNotice("گزارش‌ها وارد شدند.");
              }}
              onCreateProject={(name, description) =>
                setProjects((prev) => [
                  {
                    id: `proj-${Date.now()}`,
                    name,
                    description,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  },
                  ...prev,
                ])
              }
              onRenameProject={(projectId, name) =>
                setProjects((prev) =>
                  prev.map((p) => (p.id === projectId ? { ...p, name } : p))
                )
              }
              onDeleteProject={(projectId) => {
                setProjects((prev) => prev.filter((p) => p.id !== projectId));
                setHistory((prev) =>
                  prev.map((it) =>
                    it.projectId === projectId ? { ...it, projectId: undefined } : it
                  )
                );
              }}
              onAssignProject={(analysisId, projectId) =>
                setHistory((prev) =>
                  prev.map((it) => (it.id === analysisId ? { ...it, projectId } : it))
                )
              }
              onUpdateVersionLabel={(analysisId, label) =>
                setHistory((prev) =>
                  prev.map((it) =>
                    it.id === analysisId ? { ...it, versionLabel: label } : it
                  )
                )
              }
              onRerunWithSettings={(item) => {
                if (item.metadata.sourceType === "youtube") {
                  setSource("youtube");
                  setUrlInput(item.metadata.canonicalUrl);
                }
                setMode(item.mode);
                setFocusPrompt(item.focusPrompt ?? "");
                setStartTime("");
                setEndTime("");
                setActiveTab("analyze");
              }}
              onOpenCompare={(ids) => {
                setCompareIds(ids);
                setActiveTab("compare");
              }}
              onStartNew={() => setActiveTab("analyze")}
            />
          )}
        </div>
      </main>
    </div>
  );
}
