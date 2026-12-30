import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { copyTextSafely } from "../../lib/clipboard";
import type {
  PromptPack,
  SavedAnalysis,
  StructuredAnalysisReport,
} from "../../shared/youtube";
import { postAiJson } from "../../utils/aiClient";

interface PromptAssistantViewProps {
  items: SavedAnalysis[];
  initialAnalysisId: string | null;
  onSavePrompts: (analysisId: string, promptPack: PromptPack) => void;
  onStartNew: () => void;
  onSendToEditor?: (prompt: string) => void;
}

const PROMPT_FIELDS: Array<{
  key: keyof Omit<PromptPack, "generatedAt" | "basedOnEvidenceNote">;
  title: string;
  subtitle: string;
  mono?: boolean;
}> = [
  {
    key: "styleMasterPrompt",
    title: "۱. پرامپت ساخت ویدیوی مشابه از نظر سبک",
    subtitle: "مناسب برای شروع سناریو و جهت‌دهی کلی سبک و ریتم در ابزارهای هوش مصنوعی",
  },
  {
    key: "sceneByScenePrompt",
    title: "۲. پرامپت صحنه‌به‌صحنه برای تولید ویدیو",
    subtitle: "شرح زمان‌بندی‌شده صحنه‌ها با قاب، اکشن و انرژی موردنیاز",
  },
  {
    key: "brollImagePrompts",
    title: "۳. پرامپت تولید تصاویر و نماهای مکمل (B-Roll)",
    subtitle: "قابل استفاده در ابزارهای تصویرساز برای پرکردن بخش‌های کند یا توضیحی",
  },
  {
    key: "editingAudioBrief",
    title: "۴. دستور تدوین، صداگذاری و افکت‌گذاری",
    subtitle: "بریف اجرایی برای تدوینگر یا مدل‌های تدوین و صدا",
  },
  {
    key: "avoidMistakesList",
    title: "۵. فهرست ایرادهایی که باید از آن‌ها جلوگیری شود",
    subtitle: "برگرفته مستقیم از نقاط ضعف واقعی شناسایی‌شده در ویدیو",
  },
  {
    key: "structuredSpecJson",
    title: "۶. نسخه ساختاریافته JSON برای انتقال به سیستم‌های دیگر",
    subtitle: "قابل کپی یا دانلود برای اتوماسیون و هوش مصنوعی‌های دیگر",
    mono: true,
  },
];

export function PromptAssistantView({
  items,
  initialAnalysisId,
  onSavePrompts,
  onStartNew,
  onSendToEditor,
}: PromptAssistantViewProps) {
  const structuredItems = useMemo(
    () =>
      items.filter(
        (it): it is SavedAnalysis & { report: StructuredAnalysisReport } =>
          it.report.kind === "structured"
      ),
    [items]
  );

  const [selectedId, setSelectedId] = useState<string>(
    initialAnalysisId && structuredItems.some((i) => i.id === initialAnalysisId)
      ? initialAnalysisId
      : structuredItems[0]?.id ?? ""
  );
  const [direction, setDirection] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [draftPack, setDraftPack] = useState<PromptPack | null>(null);

  const selected = structuredItems.find((i) => i.id === selectedId) ?? structuredItems[0] ?? null;

  useEffect(() => {
    if (initialAnalysisId && structuredItems.some((i) => i.id === initialAnalysisId)) {
      setSelectedId(initialAnalysisId);
    }
  }, [initialAnalysisId, structuredItems]);

  useEffect(() => {
    setDraftPack(selected?.prompts ?? null);
    setError(null);
  }, [selected?.id, selected?.prompts]);

  async function handleGenerate() {
    if (!selected || loading) return;
    setLoading(true);
    setError(null);

    try {
      const data = await postAiJson<{ promptPack?: PromptPack }>(
        "/api/analysis/prompts",
        {
          title: selected.metadata.title,
          report: selected.report,
          blueprint: selected.blueprint,
          customDirection: direction.trim(),
        },
        { timeoutMs: 110_000, contextLabel: "تولید پرامپت‌ها" }
      );
      if (!data.promptPack) {
        throw new Error("خطا در تولید پرامپت‌ها.");
      }
      setDraftPack(data.promptPack);
      onSavePrompts(selected.id, data.promptPack);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  }

  function handleEditField(
    key: keyof Omit<PromptPack, "generatedAt" | "basedOnEvidenceNote">,
    value: string
  ) {
    if (!draftPack || !selected) return;
    const updated: PromptPack = { ...draftPack, [key]: value };
    setDraftPack(updated);
    onSavePrompts(selected.id, updated);
  }

  async function handleCopy(key: string, text: string) {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  }

  function handleDownloadJson() {
    if (!draftPack || !selected) return;
    const blob = new Blob([JSON.stringify(draftPack, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tadvinbin-prompts-${selected.metadata.videoId}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (structuredItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
        <Wand2 className="h-10 w-10 text-[#615145]" />
        <h2 className="text-lg font-semibold text-[#FBF4ED]">
          دستیار ساخت ویدیو نیازمند حداقل یک گزارش تحلیل است
        </h2>
        <p className="max-w-md text-sm leading-7 text-[#AD9B8B]">
          پرامپت‌های این بخش دقیقاً بر اساس شواهد، نقاط قوت و ضعف واقعی ویدیو ساخته می‌شوند؛ نه حدس‌های بی‌اساس. ابتدا یک ویدیو را تحلیل کنید.
        </p>
        <button
          type="button"
          onClick={onStartNew}
          className="rounded-md bg-[#D62839] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#BE2030] cursor-pointer"
        >
          شروع تحلیل ویدیو
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5 space-y-1.5">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[#FBF4ED]">
          <Wand2 className="h-5 w-5 text-[#D62839]" />
          <span>دستیار ساخت ویدیو</span>
        </h2>
        <p className="text-sm text-[#AD9B8B]">
          تبدیل نتایج واقعی تحلیل به ۶ پرامپت آماده و قابل ویرایش برای تولید ویدیو، تصاویر مکمل، تدوین و صداگذاری
        </p>
      </div>

      {/* Controls */}
      <div className="rounded-lg border border-white/[0.08] bg-[#1A1310] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="prompt-source" className="block text-xs font-medium text-[#EDE2D6]">
              انتخاب گزارش تحلیل مبنا:
            </label>
            <select
              id="prompt-source"
              value={selected?.id ?? ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full rounded-md border border-white/[0.12] bg-[#0E0B0A] px-3 py-2.5 text-xs text-[#FBF4ED] focus:border-[#D62839] focus:outline-none"
            >
              {structuredItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.metadata.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prompt-dir" className="block text-xs font-medium text-[#EDE2D6]">
              جهت‌دهی دلخواه (اختیاری):
            </label>
            <input
              id="prompt-dir"
              type="text"
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
              placeholder="مثلاً: برای ویدیوی شورتس ۶۰ ثانیه‌ای یا سبک سینمایی آرام..."
              className="w-full rounded-md border border-white/[0.12] bg-[#0E0B0A] px-3 py-2.5 text-xs text-[#FBF4ED] placeholder-[#736254] focus:border-[#D62839] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading || !selected}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#D62839] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#BE2030] disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال ساخت ۶ پرامپت...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{draftPack ? "بازتولید پرامپت‌ها" : "تولید بسته کامل پرامپت"}</span>
              </>
            )}
          </button>

          {draftPack && (
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] px-4 py-2.5 text-xs font-medium text-[#EDE2D6] hover:bg-white/[0.06] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>دانلود JSON کامل</span>
            </button>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-[#DC2626]/30 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Generated & Editable Prompts */}
      {draftPack && (
        <div className="space-y-4">
          {draftPack.basedOnEvidenceNote && (
            <div className="rounded-md border border-[#60A5FA]/25 bg-[#60A5FA]/[0.06] px-4 py-3 text-xs leading-6 text-[#BFDBFE]">
              <strong className="text-white">مبنای شواهد این پرامپت‌ها: </strong>
              {draftPack.basedOnEvidenceNote}
            </div>
          )}

          {PROMPT_FIELDS.map((field) => (
            <div
              key={field.key}
              className="rounded-lg border border-white/[0.08] bg-[#1A1310] overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
                <div className="space-y-0.5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#FBF4ED]">
                    {field.mono && <Code2 className="h-4 w-4 text-[#D62839]" />}
                    <span>{field.title}</span>
                  </h3>
                  <p className="text-[11px] text-[#9D8B7B]">{field.subtitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  {onSendToEditor && !field.mono && draftPack[field.key]?.trim() && (
                    <button
                      type="button"
                      onClick={() => onSendToEditor(draftPack[field.key])}
                      className="inline-flex items-center gap-1 rounded-md bg-blue-600/20 border border-blue-400/35 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-600/30 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>ارسال به تدوینگر</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopy(field.key, draftPack[field.key])}
                    className="inline-flex items-center gap-1 rounded-md border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-[#EDE2D6] hover:bg-white/[0.06] cursor-pointer"
                  >
                    {copiedKey === field.key ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>کپی</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className="p-3">
                <textarea
                  rows={field.mono ? 8 : 5}
                  dir={field.mono ? "ltr" : "rtl"}
                  value={draftPack[field.key]}
                  onChange={(e) => handleEditField(field.key, e.target.value)}
                  className={`w-full rounded-md border border-white/[0.08] bg-[#0E0B0A] p-3 text-xs leading-6 text-[#EDE2D6] focus:border-[#D62839] focus:outline-none ${
                    field.mono ? "font-mono text-left" : ""
                  }`}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
