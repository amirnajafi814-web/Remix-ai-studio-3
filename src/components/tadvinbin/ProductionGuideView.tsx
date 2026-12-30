import {
  AlertCircle,
  AlertTriangle,
  BookmarkCheck,
  BookOpenCheck,
  Camera,
  CheckCircle2,
  Clapperboard,
  Cpu,
  Film,
  Link2,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { postAiJson } from "../../utils/aiClient";
import {
  PLATFORM_META,
  SCENE_SECTION_META,
  bridgeFromBlueprint,
  detectReferencePlatform,
  inferSceneSectionType,
  normalizeReferenceUrl,
  type ActiveStyleBridge,
  type ProductionBlueprint,
} from "../../utils/referenceLinks";

const STORAGE_KEY = "tadvinbin_production_blueprints_v1";

function loadBlueprints(): ProductionBlueprint[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveBlueprints(items: ProductionBlueprint[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {
    // ignore quota error
  }
}

export interface GuideSourceContext {
  sourceTitle: string;
  sourceUrl?: string;
  styleContext: string;
}

interface ProductionGuideViewProps {
  initialContext?: GuideSourceContext | null;
  onClearInitialContext?: () => void;
  activeStyleBridge?: ActiveStyleBridge | null;
  onSetActiveStyleBridge: (bridge: ActiveStyleBridge) => void;
  onSendPromptToEditor: (prompt: string, bridge?: ActiveStyleBridge) => void;
  onNotify: (msg: string) => void;
}

const DURATION_OPTIONS = [
  "۳۰ تا ۶۰ ثانیه (ریلز / شورتز)",
  "۱ تا ۳ دقیقه",
  "۵ تا ۱۰ دقیقه",
  "۱۰ تا ۲۰ دقیقه (یوتیوب)",
];

const PLATFORM_OPTIONS = [
  "اینستاگرام ریلز",
  "یوتیوب",
  "یوتیوب شورتز",
  "آپارات",
  "تیک‌تاک",
  "چندپلتفرمه (همه)",
];

const GEAR_OPTIONS = [
  "گوشی هوشمند + نور معمولی اتاق",
  "گوشی سامسونگ S24 Ultra (8K / پروکسی) + سه‌پایه یا گیمبال",
  "دوربین / گوشی + میکروفون یقه یا رومیزی + رینگ‌لایت",
  "فقط ضبط صفحه‌نمایش و گیم (با یا بدون فیس‌کم)",
];

const QUICK_TOPIC_IDEAS = [
  "می‌خوام یک ویدیوی گیمینگ فوتبالی پرهیجان با فیس‌کم بگیرم",
  "می‌خوام یک ریلز آموزشی سریع ۶۰ ثانیه‌ای با قلاب قوی ضبط کنم",
  "می‌خوام یک ویدیوی آنباکس و بررسی محصول حرفه‌ای بسازم",
  "می‌خوام یک ولاگ کوتاه و جذاب از تجربه روزمره‌ام بگیرم",
  "می‌خوام یک چالش یا ری‌اکشن طنز با ریتم تند ضبط کنم",
];

type PlannerMode = "topic_only" | "with_reference_link";

export function ProductionGuideView({
  initialContext,
  onClearInitialContext,
  activeStyleBridge,
  onSetActiveStyleBridge,
  onSendPromptToEditor,
  onNotify,
}: ProductionGuideViewProps) {
  const [blueprints, setBlueprints] = useState<ProductionBlueprint[]>(() => loadBlueprints());
  const [activeId, setActiveId] = useState<string | null>(() => loadBlueprints()[0]?.id ?? null);
  const [sourceCtx, setSourceCtx] = useState<GuideSourceContext | null>(initialContext ?? null);
  const [plannerMode, setPlannerMode] = useState<PlannerMode>(
    initialContext?.sourceUrl ? "with_reference_link" : "topic_only"
  );
  const [referenceUrl, setReferenceUrl] = useState(initialContext?.sourceUrl || "");
  const [goalTopic, setGoalTopic] = useState("");
  const [targetDuration, setTargetDuration] = useState(DURATION_OPTIONS[1]);
  const [targetPlatform, setTargetPlatform] = useState(PLATFORM_OPTIONS[0]);
  const [gearLevel, setGearLevel] = useState(GEAR_OPTIONS[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Follow-up Q&A inside active blueprint
  const [qaInput, setQaInput] = useState("");
  const [qaLoading, setQaLoading] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);

  const detectedRefPlatform = useMemo(() => {
    const safe = normalizeReferenceUrl(referenceUrl);
    if (!safe) return null;
    return PLATFORM_META[detectReferencePlatform(safe)];
  }, [referenceUrl]);

  useEffect(() => {
    saveBlueprints(blueprints);
  }, [blueprints]);

  useEffect(() => {
    if (initialContext) {
      setSourceCtx(initialContext);
      if (initialContext.sourceUrl) {
        setReferenceUrl(initialContext.sourceUrl);
        setPlannerMode("with_reference_link");
      } else {
        setPlannerMode("with_reference_link");
      }
      if (!goalTopic.trim()) {
        setGoalTopic(`می‌خوام یک ویدیوی جدید شبیه «${initialContext.sourceTitle}» و با همین سبک بسازم`);
      }
      onClearInitialContext?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialContext]);

  const activeBp = blueprints.find((b) => b.id === activeId) ?? null;

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedUrl = referenceUrl.trim();
    if (plannerMode === "with_reference_link" && !trimmedUrl && !sourceCtx) {
      setError("لطفاً لینک یک ویدیوی مشابه را وارد کن یا به حالت «فقط با موضوع (بدون لینک)» برگرد.");
      return;
    }
    if (trimmedUrl && !normalizeReferenceUrl(trimmedUrl)) {
      setError("آدرس لینک واردشده معتبر نیست. یک لینک عمومی مثل یوتیوب، اینستاگرام، تیک‌تاک یا آپارات وارد کن.");
      return;
    }
    if (plannerMode === "topic_only" && !goalTopic.trim() && !sourceCtx) {
      setError("لطفاً موضوع یا ایده ویدیوی جدیدت را بنویس تا نقشه قلاب، ضبط و ادیت ساخته شود.");
      return;
    }

    setIsGenerating(true);
    try {
      const resp = await postAiJson<{ blueprint: ProductionBlueprint }>(
        "/api/tadvinbin/production-blueprint",
        {
          mode: plannerMode,
          goalTopic: goalTopic.trim(),
          referenceUrl: plannerMode === "with_reference_link" ? trimmedUrl : "",
          sourceTitle: sourceCtx?.sourceTitle || "",
          sourceUrl: sourceCtx?.sourceUrl || (plannerMode === "with_reference_link" ? trimmedUrl : ""),
          styleContext: sourceCtx?.styleContext || "",
          targetDuration,
          targetPlatform,
          gearLevel,
        },
        { timeoutMs: 110_000, contextLabel: "ساخت راهنمای تولید از صفر تا صد" }
      );

      setBlueprints((prev) => [resp.blueprint, ...prev]);
      setActiveId(resp.blueprint.id);
      onNotify(
        plannerMode === "with_reference_link"
          ? "نقشه ضبط و ادیت بر اساس ویدیوی مشابه آماده شد."
          : "نقشه ضبط و ادیت از صفر تا صد آماده شد."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ساخت راهنمای تولید.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleAskFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBp || !qaInput.trim()) return;
    const question = qaInput.trim();
    setQaError(null);
    setQaLoading(true);
    setQaInput("");

    const userMsg = {
      id: `q-${Date.now()}`,
      role: "user" as const,
      content: question,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...(activeBp.qaHistory || []), userMsg];
    setBlueprints((prev) =>
      prev.map((b) => (b.id === activeBp.id ? { ...b, qaHistory: nextHistory } : b))
    );

    try {
      const resp = await postAiJson<{ answer: string }>(
        "/api/tadvinbin/production-qa",
        {
          question,
          blueprint: activeBp,
          history: nextHistory,
        },
        { timeoutMs: 80_000, contextLabel: "پاسخ مشاور تولید" }
      );

      const aiMsg = {
        id: `a-${Date.now()}`,
        role: "assistant" as const,
        content: resp.answer || "پاسخی دریافت نشد.",
        createdAt: new Date().toISOString(),
      };
      setBlueprints((prev) =>
        prev.map((b) =>
          b.id === activeBp.id ? { ...b, qaHistory: [...nextHistory, aiMsg] } : b
        )
      );
    } catch (err) {
      setQaError(err instanceof Error ? err.message : "خطا در دریافت پاسخ.");
    } finally {
      setQaLoading(false);
    }
  }

  const isBridgeActive = activeBp ? activeStyleBridge?.id === `bridge-bp-${activeBp.id}` : false;

  return (
    <div className="space-y-5" data-testid="tb-guide-view">
      {/* Generator Card */}
      <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#FBF4ED] flex items-center gap-2">
              <BookOpenCheck className="w-5 h-5 text-amber-400" />
              برنامه‌ریزی ضبط و شروع ویدیوی جدید
            </h2>
            <p className="text-xs text-amber-100/60 mt-1 leading-5">
              چه فقط موضوعت را بگویی و چه لینک یک ویدیوی مشابه را بفرستی، تدوین‌بین از قلاب ۳ ثانیه اول تا کات‌های آخر طوری کمکت می‌کند که موقع ادیت با هوش مصنوعی تدوینگر و جذب مخاطب هیچ مشکلی نداشته باشی.
            </p>
          </div>
        </div>

        {/* Dual Mode Switcher */}
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-amber-200/[0.1] bg-[#0E0B0A] p-1 w-full sm:w-auto">
          <button
            type="button"
            data-testid="guide-mode-topic"
            onClick={() => {
              setPlannerMode("topic_only");
              setError(null);
            }}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              plannerMode === "topic_only"
                ? "bg-amber-500 text-[#140D08]"
                : "text-amber-100/70 hover:text-amber-50 hover:bg-amber-100/[0.05]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            فقط با موضوع (بدون لینک)
          </button>
          <button
            type="button"
            data-testid="guide-mode-link"
            onClick={() => {
              setPlannerMode("with_reference_link");
              setError(null);
            }}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              plannerMode === "with_reference_link"
                ? "bg-[#D62839] text-white"
                : "text-amber-100/70 hover:text-amber-50 hover:bg-amber-100/[0.05]"
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            با لینک ویدیوی مشابه
          </button>
        </div>

        {sourceCtx && (
          <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-400/35 bg-amber-500/12 px-3 py-2 text-xs">
            <div className="min-w-0">
              <span className="text-amber-300 font-bold block">
                متصل به مرجع: {sourceCtx.sourceTitle}
              </span>
              <span className="text-amber-100/70 text-[11px]">
                سبک و نکات این مرجع به‌صورت خودکار وارد راهنمای تولید جدید می‌شود.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSourceCtx(null)}
              aria-label="حذف مرجع متصل"
              className="p-1 text-amber-200/70 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-3">
          {plannerMode === "with_reference_link" && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-amber-200 flex items-center justify-between gap-2">
                <span>لینک ویدیوی مشابه (یوتیوب، اینستاگرام، تیک‌تاک، آپارات، ویمیو، لینک مستقیم...)</span>
                {detectedRefPlatform && (
                  <span
                    data-testid="guide-ref-platform-badge"
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${detectedRefPlatform.badgeClass}`}
                  >
                    {detectedRefPlatform.label}
                  </span>
                )}
              </label>
              <input
                type="url"
                dir="ltr"
                data-testid="guide-ref-url-input"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... یا لینک ریلز، تیک‌تاک، آپارات"
                className="w-full rounded-lg border border-amber-400/30 bg-[#0E0B0A] px-3 py-2.5 text-xs text-[#FBF4ED] placeholder:text-amber-100/30 focus:border-amber-400 focus:outline-none"
              />
              <p className="text-[11px] text-amber-100/50 leading-5">
                ویدیوهای عمومی یوتیوب مستقیم بررسی می‌شوند؛ برای پلتفرم‌هایی که دسترسی مستقیم ربات را محدود می‌کنند، اطلاعات عمومی صفحه و موضوع تو ترکیب می‌شود تا نقشه واقعی و کاربردی بسازیم.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-amber-100/80 block">
              {plannerMode === "with_reference_link"
                ? "موضوع یا تغییری که می‌خواهی در ویدیوی خودت بدهی:"
                : "قرار است در چه زمینه‌ای ویدیو بگیری؟"}
            </label>
            <textarea
              rows={3}
              data-testid="guide-topic-input"
              value={goalTopic}
              onChange={(e) => setGoalTopic(e.target.value)}
              placeholder={
                plannerMode === "with_reference_link"
                  ? "مثال: می‌خوام یک ویدیو شبیه این لینک درباره «بهترین گوشی‌های اقتصادی ۲۰۲۵» ضبط کنم که هم قلاب قوی داشته باشه و هم برای ادیت توی تدوینگر آماده باشه..."
                  : "مثال: قراره یک ویدیو در مورد آموزش عکاسی با گوشی بگیرم؛ از قلاب شروع و نورپردازی تا دیالوگ و نکات ضبط برای ادیت راحت با هوش مصنوعی راهنماییم کن..."
              }
              className="w-full rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2.5 text-xs leading-6 text-[#FBF4ED] placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {QUICK_TOPIC_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setGoalTopic(idea)}
                  className="px-2.5 py-1 rounded-md border border-amber-200/[0.09] bg-[#140F0D] hover:bg-amber-500/15 hover:border-amber-400/35 text-[10px] text-amber-100/75 hover:text-amber-100 transition-colors cursor-pointer"
                >
                  {idea.replace(/^می‌خوام یک |می‌خوام یک /, "")}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={targetPlatform}
              onChange={(e) => setTargetPlatform(e.target.value)}
              className="rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] focus:border-amber-400 focus:outline-none"
            >
              {PLATFORM_OPTIONS.map((p) => (
                <option key={p} value={p} className="bg-[#1A1310]">
                  پلتفرم: {p}
                </option>
              ))}
            </select>

            <select
              value={targetDuration}
              onChange={(e) => setTargetDuration(e.target.value)}
              className="rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] focus:border-amber-400 focus:outline-none"
            >
              {DURATION_OPTIONS.map((d) => (
                <option key={d} value={d} className="bg-[#1A1310]">
                  مدت: {d}
                </option>
              ))}
            </select>

            <select
              value={gearLevel}
              onChange={(e) => setGearLevel(e.target.value)}
              className="rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] focus:border-amber-400 focus:outline-none"
            >
              {GEAR_OPTIONS.map((g) => (
                <option key={g} value={g} className="bg-[#1A1310]">
                  تجهیزات: {g}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={isGenerating}
            data-testid="guide-generate-btn"
            className="inline-flex items-center gap-2 rounded-lg bg-[#D62839] hover:bg-[#BE2030] disabled:opacity-50 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>در حال طراحی نقشه کامل تولید...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>ساخت نقشه تولید صفر تا صد</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Saved Blueprints Strip */}
      {blueprints.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {blueprints.map((bp) => (
            <div
              key={bp.id}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs shrink-0 ${
                bp.id === activeId
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-100 font-bold"
                  : "bg-[#1A1310] border-amber-200/[0.09] text-amber-100/70"
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveId(bp.id)}
                className="cursor-pointer whitespace-nowrap max-w-[200px] truncate"
              >
                {bp.title}
              </button>
              <button
                type="button"
                aria-label="حذف راهنما"
                onClick={() => {
                  const next = blueprints.filter((x) => x.id !== bp.id);
                  setBlueprints(next);
                  if (activeId === bp.id) setActiveId(next[0]?.id ?? null);
                }}
                className="text-amber-100/40 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Active Blueprint View */}
      {!activeBp ? (
        <div className="rounded-xl border border-dashed border-amber-200/[0.14] bg-[#140F0D] p-8 text-center space-y-2">
          <Clapperboard className="w-7 h-7 text-amber-400/60 mx-auto" />
          <p className="text-sm font-semibold text-[#FBF4ED]">
            هنوز راهنمای تولیدی ساخته نشده
          </p>
          <p className="text-xs text-amber-100/55">
            از فرم بالا ایده یا مرجع خودت را بفرست تا کامل‌ترین نقشه فیلمبرداری و تدوین به فارسی ساخته شود.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Header & Actions */}
          <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                      activeBp.mode === "with_reference_link"
                        ? "bg-[#D62839]/18 border-[#D62839]/40 text-rose-200"
                        : "bg-amber-500/18 border-amber-400/35 text-amber-200"
                    }`}
                  >
                    {activeBp.mode === "with_reference_link"
                      ? `الهام از لینک ${
                          activeBp.referencePlatform
                            ? PLATFORM_META[activeBp.referencePlatform].label
                            : "مرجع"
                        }`
                      : "بر اساس موضوع جدید (از صفر)"}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#FBF4ED]">
                  {activeBp.title}
                </h3>
                <p className="text-xs text-amber-100/75 leading-6">{activeBp.conceptSummary}</p>
                {activeBp.referenceAccessNote && (
                  <p className="text-[11px] text-amber-200/75 bg-amber-500/10 border border-amber-400/20 rounded-lg px-2.5 py-1.5 leading-5">
                    {activeBp.referenceAccessNote}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 text-[11px] text-amber-200/80 pt-1">
                  <span>مخاطب: {activeBp.targetAudience}</span>
                  <span>•</span>
                  <span>مدت ویدیو: {activeBp.estimatedDuration}</span>
                  <span>•</span>
                  <span>زمان ضبط: {activeBp.estimatedShootTime}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetActiveStyleBridge(bridgeFromBlueprint(activeBp));
                    onNotify("این نقشه تولید به عنوان مرجع فعال هوش مصنوعی تدوینگر ثبت شد.");
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                    isBridgeActive
                      ? "bg-amber-500 text-[#140D08]"
                      : "bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/35 text-amber-200"
                  }`}
                >
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  {isBridgeActive ? "مرجع فعال AI" : "تنظیم مرجع فعال AI"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendPromptToEditor(activeBp.editorAiPrompt, bridgeFromBlueprint(activeBp))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[11px] font-bold bg-[#D62839] hover:bg-[#BE2030] text-white cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  ارسال پرامپت به تدوینگر
                </button>
              </div>
            </div>
          </section>

          {/* Hooks + Equipment */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                ۳ پیشنهاد قلاب (۳ ثانیه اول)
              </h4>
              <ol className="space-y-2">
                {activeBp.hookOptions.map((h, i) => (
                  <li
                    key={i}
                    className="rounded-lg bg-[#140F0D] border border-amber-200/[0.07] p-2.5 text-xs text-amber-50/90 leading-6"
                  >
                    <span className="font-bold text-amber-400 ml-1.5">{i + 1}.</span>
                    {h}
                  </li>
                ))}
              </ol>
            </section>

            <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                <Camera className="w-4 h-4" />
                تجهیزات، نور و تنظیمات ضبط
              </h4>
              <ul className="space-y-2">
                {activeBp.equipmentAndSetup.map((eq, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 rounded-lg bg-[#140F0D] border border-amber-200/[0.07] p-2.5 text-xs text-amber-50/90 leading-6"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-1" />
                    <span>{eq}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Scene-by-scene Blueprint */}
          <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 space-y-3">
            <h4 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
              <Film className="w-4 h-4" />
              فیلمنامه و بخش‌های ویدیو (از قلاب تا جمع‌بندی)
            </h4>
            <div className="space-y-3">
              {activeBp.scenes.map((sc, idx) => {
                const secType = inferSceneSectionType(
                  sc.sectionType,
                  sc.title,
                  idx,
                  activeBp.scenes.length
                );
                const secMeta = SCENE_SECTION_META[secType];
                return (
                  <div
                    key={sc.index}
                    className="rounded-lg border border-amber-200/[0.08] bg-[#140F0D] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold ${secMeta.badgeClass}`}
                        >
                          {secMeta.label}
                        </span>
                        <span className="text-xs font-bold text-[#FBF4ED]">
                          بخش {sc.index}: {sc.title}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono-num text-[11px]">
                        {sc.timeRange}
                      </span>
                    </div>
                    <p className="text-xs text-amber-50/85 leading-6">
                      <span className="text-amber-300/90 font-semibold">چه بگیریم: </span>
                      {sc.whatToFilm}
                    </p>
                    {sc.spokenLine && (
                      <p className="text-xs text-amber-50/85 leading-6 bg-[#1F1713] rounded-md px-2.5 py-1.5 border border-amber-200/[0.06]">
                        <span className="text-emerald-300 font-semibold">دیالوگ پیشنهادی: </span>«{sc.spokenLine}»
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-amber-100/70">
                      <div>
                        <span className="text-amber-300/80 font-semibold">دوربین: </span>
                        {sc.cameraNote}
                      </div>
                      <div>
                        <span className="text-amber-300/80 font-semibold">متن روی تصویر: </span>
                        {sc.onScreenText}
                      </div>
                      <div>
                        <span className="text-amber-300/80 font-semibold">صدا و افکت: </span>
                        {sc.sfxNote}
                      </div>
                    </div>
                    {sc.aiEditTip && (
                      <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-400/20 rounded-md px-2.5 py-1.5 leading-5 flex items-start gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="font-bold">نکته ضبط برای ادیت AI تدوینگر: </strong>
                          {sc.aiEditTip}
                        </span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* AI Edit Prep & Audience Retention Cards */}
          {((activeBp.aiEditPrepTips && activeBp.aiEditPrepTips.length > 0) ||
            (activeBp.audienceRetentionTips && activeBp.audienceRetentionTips.length > 0)) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {activeBp.aiEditPrepTips && activeBp.aiEditPrepTips.length > 0 && (
                <section
                  data-testid="guide-ai-edit-prep"
                  className="rounded-xl border border-amber-400/25 bg-[#1D1510] p-4 space-y-2.5"
                >
                  <h4 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                    <Cpu className="w-4 h-4" />
                    آماده‌سازی ضبط برای ادیت بی‌دردسر در تدوینگر
                  </h4>
                  <ul className="space-y-2">
                    {activeBp.aiEditPrepTips.map((tip, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 rounded-lg bg-[#140F0D] border border-amber-200/[0.07] p-2.5 text-xs text-amber-50/90 leading-6"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-1" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {activeBp.audienceRetentionTips && activeBp.audienceRetentionTips.length > 0 && (
                <section className="rounded-xl border border-emerald-400/20 bg-[#141A15] p-4 space-y-2.5">
                  <h4 className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" />
                    رازهای جذب و نگه داشتن مخاطب تا پایان
                  </h4>
                  <ul className="space-y-2">
                    {activeBp.audienceRetentionTips.map((tip, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 rounded-lg bg-[#101511] border border-emerald-200/[0.08] p-2.5 text-xs text-emerald-50/90 leading-6"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-1" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {/* Mistakes to avoid */}
          {activeBp.avoidMistakes && activeBp.avoidMistakes.length > 0 && (
            <section className="rounded-xl border border-rose-400/25 bg-[#1C1212] p-4 space-y-2">
              <h4 className="text-sm font-bold text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                اشتباهات رایج که ضبط یا ادیت را خراب می‌کند
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {activeBp.avoidMistakes.map((m, i) => (
                  <p
                    key={i}
                    className="rounded-lg bg-[#130D0D] border border-rose-300/15 px-3 py-2 text-xs text-rose-100/85 leading-6"
                  >
                    • {m}
                  </p>
                ))}
              </div>
            </section>
          )}

          {/* Editing Plan & Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-amber-300">نقشه تدوین بعد از ضبط</h4>
              <div className="space-y-2 text-xs text-amber-50/85">
                <p><span className="text-amber-300 font-semibold">ریتم و کات: </span>{activeBp.editingPlan.pacing}</p>
                <p><span className="text-amber-300 font-semibold">ترنزیشن: </span>{activeBp.editingPlan.transitions}</p>
                <p><span className="text-amber-300 font-semibold">صدا و موزیک: </span>{activeBp.editingPlan.audioMusic}</p>
                <p><span className="text-amber-300 font-semibold">رنگ و نور: </span>{activeBp.editingPlan.colorMood}</p>
                <p><span className="text-amber-300 font-semibold">زیرنویس و فونت: </span>{activeBp.editingPlan.subtitlesFont}</p>
              </div>
            </section>

            <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-amber-300">چک‌لیست و ایده‌های خلاقانه</h4>
              <ul className="space-y-1.5 text-xs text-amber-50/85">
                {activeBp.filmingChecklist.map((c, i) => (
                  <li key={`chk-${i}`} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-1" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
              {activeBp.creativeUpgrades.length > 0 && (
                <div className="pt-2 border-t border-amber-200/[0.08] space-y-1.5">
                  <span className="text-[11px] font-bold text-emerald-300 block">
                    پیشنهاد برای متمایز شدن از مرجع:
                  </span>
                  {activeBp.creativeUpgrades.map((u, i) => (
                    <p key={`upg-${i}`} className="text-xs text-emerald-100/80 leading-5">
                      • {u}
                    </p>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Dedicated Follow-up Q&A */}
          <section className="rounded-xl border border-amber-200/[0.09] bg-[#1A1310] p-4 space-y-3">
            <h4 className="text-sm font-bold text-[#FBF4ED] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-amber-400" />
              گفت‌وگو و سؤال اضافه درباره این نقشه تولید
            </h4>
            <p className="text-[11px] text-amber-100/55">
              مثلاً بپرس: «اگر فقط گوشی داشتم نور رو چجوری تنظیم کنم؟»، «قلاب دوم رو خنده‌دارتر بنویس» یا «اگر ویدیو رو برای آپارات بگیرم چی تغییر می‌کنه؟»
            </p>

            {(activeBp.qaHistory || []).length > 0 && (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {activeBp.qaHistory.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3 text-xs leading-6 whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-amber-500/15 border border-amber-400/30 text-amber-50 mr-6"
                        : "bg-[#140F0D] border border-amber-200/[0.08] text-amber-50/90 ml-6"
                    }`}
                  >
                    {m.content}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAskFollowUp} className="flex gap-2">
              <input
                type="text"
                value={qaInput}
                onChange={(e) => setQaInput(e.target.value)}
                placeholder="سؤالت درباره این راهنما را بنویس..."
                className="flex-1 rounded-lg border border-amber-200/[0.12] bg-[#0E0B0A] px-3 py-2 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={qaLoading || !qaInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#140D08] text-xs font-bold cursor-pointer shrink-0"
              >
                {qaLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                ارسال
              </button>
            </form>

            {qaError && (
              <p className="text-[11px] text-red-300">{qaError}</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
