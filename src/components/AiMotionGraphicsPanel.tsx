import { useMemo, useRef, useState } from "react";
import {
  Clapperboard,
  Clock,
  Download,
  FileText,
  Film,
  ImagePlus,
  Layers,
  Loader2,
  Maximize2,
  Palette,
  Plus,
  Replace,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  Wand2,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import {
  buildMotionPlanFromScenes,
  createDefaultMotionScenes,
  getSceneRanges,
  MOTION_PALETTE_PRESETS,
  normalizeSceneDurations,
  PERSIAN_FONT_CHOICES,
  VIRAL_ANIMATION_STYLES,
  type MotionBrandPalette,
  type MotionScene,
  type PersianFontChoiceId,
  type ViralAnimationStyleId,
  type ViralScenarioTechniqueId,
} from "../data/motionStudioData";
import { SFX_PRESETS, TRANSITION_PRESETS } from "../data/presets";
import type {
  AspectRatio,
  ChannelModeId,
  SfxId,
  TransitionId,
  VideoSegment,
} from "../types/editor";
import { postAiJson } from "../utils/aiClient";
import {
  MOTION_GRAPHICS_STYLES,
  type MotionGraphicsPlan,
  type MotionGraphicsStyleId,
} from "../utils/motionGraphicsPlanner";
import {
  buildOfflineMotionGraphicsPlan,
  isOfflineOrQuotaError,
} from "../utils/offlineAiEngine";
import { ContentScenarioStudio } from "./ContentScenarioStudio";
import { ViralStudioPreview, type StudioAspectId } from "./ViralStudioPreview";

interface AiMotionGraphicsPanelProps {
  duration: number;
  channelMode: ChannelModeId;
  segments: VideoSegment[];
  offlineMode?: boolean;
  onApplyPlan: (plan: MotionGraphicsPlan, mode: "append" | "replace") => void;
  onChangeAspectRatio?: (ratio: AspectRatio) => void;
  onOpenExport?: () => void;
  onInsertProductImage?: (dataUrl: string, name: string) => void;
  captureKeyframes?: () => Promise<Array<{ time: number; dataUrl: string }>>;
}

type StudioTopMode = "studio" | "scenario" | "ai";
type StudioDeckTab = "style" | "scenes" | "palette";

const QUICK_IDEAS = [
  "تیتر کینتیک درشت + زوم ضربه‌ای و ووش",
  "حال‌وهوای شورتز سریع با نئون و ترنزیشن",
  "موشن سینمایی تمیز با نشت نور گرم",
  "انرژی جشن با فشفشه، کاغذ رنگی و باس",
];

const COLOR_FIELD_META: Array<{ key: keyof MotionBrandPalette; label: string }> = [
  { key: "primary", label: "رنگ اصلی" },
  { key: "accent", label: "رنگ مکمل" },
  { key: "detail", label: "رنگ جزئیات و عدد" },
  { key: "bgLight", label: "پس‌زمینه روشن" },
  { key: "bgDark", label: "پس‌زمینه تیره" },
  { key: "text", label: "رنگ نوشته‌ها" },
];

export function AiMotionGraphicsPanel({
  duration,
  channelMode,
  segments,
  offlineMode = false,
  onApplyPlan,
  onChangeAspectRatio,
  onOpenExport,
  onInsertProductImage,
  captureKeyframes,
}: AiMotionGraphicsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [topMode, setTopMode] = useState<StudioTopMode>("studio");
  const [deckTab, setDeckTab] = useState<StudioDeckTab>("style");
  const [expanded, setExpanded] = useState(false);

  // Viral Studio state (mirrors & upgrades screenshots)
  const [aspect, setAspect] = useState<StudioAspectId>("9:16");
  const [viralStyleId, setViralStyleId] = useState<ViralAnimationStyleId>("claymation");
  const [productName, setProductName] = useState("");
  const [brandName, setBrandName] = useState("تدوینگر");
  const [productImageUrl, setProductImageUrl] = useState<string | null>(null);
  const [harmonizeImage, setHarmonizeImage] = useState(true);
  const [scenes, setScenes] = useState<MotionScene[]>(() =>
    createDefaultMotionScenes({ topic: "ویدیوی وایرال" })
  );
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [useCustomPalette, setUseCustomPalette] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(MOTION_PALETTE_PRESETS[0].id);
  const [customPalette, setCustomPalette] = useState<MotionBrandPalette>({
    ...MOTION_PALETTE_PRESETS[0].colors,
  });
  const [fontId, setFontId] = useState<PersianFontChoiceId>("vazir_readable");

  // AI Quick Kinetic state
  const [styleId, setStyleId] = useState<MotionGraphicsStyleId>("random_auto");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [intensity, setIntensity] = useState(1);
  const [includeTransitions, setIncludeTransitions] = useState(true);
  const [includeAtmosphere, setIncludeAtmosphere] = useState(true);
  const [includeSfx, setIncludeSfx] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);
  const [plan, setPlan] = useState<MotionGraphicsPlan | null>(null);
  const [appliedBadge, setAppliedBadge] = useState<string | null>(null);

  const selectedViral = useMemo(
    () => VIRAL_ANIMATION_STYLES.find((s) => s.id === viralStyleId) || VIRAL_ANIMATION_STYLES[0],
    [viralStyleId]
  );
  const selectedFont = useMemo(
    () => PERSIAN_FONT_CHOICES.find((f) => f.id === fontId) || PERSIAN_FONT_CHOICES[0],
    [fontId]
  );
  const selectedStyle = useMemo(
    () => MOTION_GRAPHICS_STYLES.find((s) => s.id === styleId) || MOTION_GRAPHICS_STYLES[0],
    [styleId]
  );
  const sceneRanges = useMemo(() => getSceneRanges(scenes), [scenes]);
  const totalScenesDuration =
    sceneRanges.length > 0 ? sceneRanges[sceneRanges.length - 1].end : 30;
  const activeScene = scenes[activeSceneIndex] || scenes[0];

  const handleAspectChange = (next: StudioAspectId) => {
    setAspect(next);
    onChangeAspectRatio?.(next);
  };

  const handleSelectViralStyle = (id: ViralAnimationStyleId) => {
    setViralStyleId(id);
    const st = VIRAL_ANIMATION_STYLES.find((x) => x.id === id);
    if (st) {
      setFontId(st.recommendedFont);
    }
  };

  const handleProductFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("لطفاً یک فایل تصویر معتبر (PNG، JPG یا WEBP) انتخاب کنید.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProductImageUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const updateActiveScene = (patch: Partial<MotionScene>) => {
    setScenes((prev) =>
      prev.map((sc, idx) => (idx === activeSceneIndex ? { ...sc, ...patch } : sc))
    );
  };

  const handleNormalize30 = () => {
    setScenes((prev) => normalizeSceneDurations(prev, 30));
    setOfflineNote("مدت تمام سکانس‌ها دقیقاً روی ۳۰ ثانیه تنظیم شد.");
  };

  const handleAddScene = () => {
    if (scenes.length >= 10) return;
    const nextNum = scenes.length + 1;
    setScenes((prev) => [
      ...prev,
      {
        id: `sc-${Date.now()}`,
        kicker: `بخش ${nextNum}`,
        headline: "نکته جدید",
        caption: "توضیح کوتاه پایین کادر",
        durationSec: 5,
        calloutNumber: String(nextNum),
        sfxId: "pop",
        transition: "zoom_punch",
      },
    ]);
    setActiveSceneIndex(scenes.length);
  };

  const handleDeleteActiveScene = () => {
    if (scenes.length <= 2) return;
    setScenes((prev) => prev.filter((_, idx) => idx !== activeSceneIndex));
    setActiveSceneIndex((idx) => Math.max(0, idx - 1));
  };

  const buildCurrentStudioPlan = (): MotionGraphicsPlan => {
    return buildMotionPlanFromScenes({
      scenes,
      style: selectedViral,
      palette: customPalette,
      useCustomPalette,
      fontChoice: selectedFont,
      brandName: brandName.trim() || undefined,
      intensity,
      includeTransitions,
      includeAtmosphere,
      includeSfx,
    });
  };

  const applyStudioToTimeline = (mode: "append" | "replace") => {
    const built = buildCurrentStudioPlan();
    setPlan(built);
    onApplyPlan(built, mode);
    if (productImageUrl && onInsertProductImage) {
      onInsertProductImage(productImageUrl, productName.trim() || "سوژه موشن‌گرافیک");
    }
    onChangeAspectRatio?.(aspect);
    setAppliedBadge(
      mode === "append"
        ? `وایرال استودیو (${scenes.length} سکانس) به تایم‌لاین اضافه شد!`
        : `لایه‌های موشن با طراحی «${selectedViral.nameFa}» جایگزین شد!`
    );
  };

  const handleExportFromStudio = () => {
    applyStudioToTimeline("append");
    onOpenExport?.();
  };

  const handleSendScenarioToScenes = (payload: {
    scenes: MotionScene[];
    topic: string;
    productName: string;
    brandName: string;
    linkedTechnique: ViralScenarioTechniqueId;
  }) => {
    setScenes(payload.scenes);
    setActiveSceneIndex(0);
    if (payload.topic) setTopic(payload.topic);
    if (payload.productName) setProductName(payload.productName);
    if (payload.brandName) setBrandName(payload.brandName);
    setTopMode("studio");
    setDeckTab("scenes");
    setOfflineNote("۶ سکانس سناریو مستقیماً داخل پیش‌نمایش وایرال استودیو بارگذاری شد!");
  };

  // Existing Quick AI Generator handlers
  const runOfflineFallback = (note: string) => {
    const built = buildOfflineMotionGraphicsPlan({
      duration: Math.max(3, duration),
      styleId,
      intensity,
      includeAtmosphere,
      includeTransitions,
      includeSfx,
      segments,
      topic: topic.trim(),
      description: description.trim(),
    });
    setPlan(built);
    setOfflineNote(note);
  };

  const handleInstantViralBuild = () => {
    setError(null);
    setAppliedBadge(null);
    const fontChoice =
      PERSIAN_FONT_CHOICES.find((f) => f.id === selectedViral.recommendedFont) ||
      PERSIAN_FONT_CHOICES[0];
    const quickScenes = createDefaultMotionScenes({
      topic: topic.trim() || productName.trim() || undefined,
      description: description.trim() || undefined,
    });
    setScenes(quickScenes);
    const built = buildMotionPlanFromScenes({
      scenes: quickScenes,
      style: selectedViral,
      palette: customPalette,
      useCustomPalette,
      fontChoice,
      brandName: brandName.trim() || topic.trim().slice(0, 28) || undefined,
      intensity,
      includeTransitions,
      includeAtmosphere,
      includeSfx,
    });
    setPlan(built);
    setOfflineNote(
      `پکیج فوری سبک بصری «${selectedViral.nameFa}» به‌صورت آنی روی دستگاه آماده شد.`
    );
  };

  const handleGenerate = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    setOfflineNote(null);
    setAppliedBadge(null);

    if (offlineMode) {
      runOfflineFallback(
        "حالت بکاپ آفلاین فعال است — طرح موشن با موتور هوشمند محلی روی دستگاه ساخته شد."
      );
      setLoading(false);
      return;
    }

    const composedPrompt = [
      topic.trim() ? `موضوع: ${topic.trim()}` : "",
      description.trim() || selectedStyle.defaultPrompt,
      `سبک بصری پیشنهادی: ${selectedViral.nameFa} (${selectedViral.nameEn})`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const keyframes = captureKeyframes ? await captureKeyframes().catch(() => []) : [];
      const data = await postAiJson<MotionGraphicsPlan>(
        "/api/ai-motion-graphics",
        {
          topic: topic.trim(),
          description: description.trim(),
          viralStyleName: `${selectedViral.nameFa} (${selectedViral.nameEn})`,
          prompt: composedPrompt,
          styleId,
          channelMode,
          duration: Math.max(2, duration),
          intensity,
          includeTransitions,
          includeAtmosphere,
          includeSfx,
          segments: segments.map((s) => ({
            start: s.start,
            end: s.end,
            label: s.label,
            category: s.category,
            keep: s.keep,
          })),
          keyframes,
        },
        { timeoutMs: 75_000, contextLabel: "استودیوی موشن‌گرافیک" }
      );
      setPlan(data);
    } catch (err: unknown) {
      if (isOfflineOrQuotaError(err)) {
        runOfflineFallback(
          "اتصال ابری در دسترس نبود — به‌طور خودکار با موتور محلی آفلاین طراحی شد."
        );
      } else {
        setError(
          err instanceof Error ? err.message : "خطا در طراحی موشن‌گرافیک هوشمند."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const applyWithMode = (mode: "append" | "replace") => {
    if (!plan) return;
    onApplyPlan(plan, mode);
    setAppliedBadge(
      mode === "append"
        ? "به لایه‌های تایم‌لاین اضافه شد!"
        : "روی لایه‌های موشن جایگزین شد!"
    );
  };

  // Reusable inner 3-tab control deck for Viral Studio
  const renderDeckTabs = () => (
    <div className="space-y-2.5">
      {/* 3-Tab Switcher matching Viral Studio screenshots */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#120D0B] border border-amber-200/15">
        {(
          [
            { id: "style", label: "سبک و کالا", icon: ImagePlus },
            { id: "scenes", label: "متون سکانس‌ها", icon: Type },
            { id: "palette", label: "رنگ‌بندی و قلم", icon: Palette },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = deckTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`mg-deck-${tab.id}`}
              onClick={() => setDeckTab(tab.id)}
              className={`inline-flex items-center justify-center gap-1 py-2 px-1 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer min-h-[36px] ${
                active
                  ? "bg-amber-500 text-[#120C08]"
                  : "text-amber-100/75 hover:bg-white/[0.06]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: سبک و کالا */}
      {deckTab === "style" && (
        <div className="space-y-2.5" data-testid="mg-tab-style">
          {/* Product image upload + harmony */}
          <div className="rounded-xl p-2.5 bg-[#1B130F] border border-amber-200/12 space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleProductFile(e.target.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
            <div className="flex items-center gap-2.5">
              <div className="w-14 h-14 rounded-xl bg-[#120D0B] border border-dashed border-amber-300/35 flex items-center justify-center overflow-hidden shrink-0">
                {productImageUrl ? (
                  <img
                    src={productImageUrl}
                    alt="تصویر کالا"
                    className="w-full h-full object-contain"
                    style={
                      harmonizeImage
                        ? { filter: "contrast(1.08) saturate(1.18)" }
                        : undefined
                    }
                  />
                ) : (
                  <ImagePlus className="w-5 h-5 text-amber-300/60" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-[11px] font-extrabold text-[#FBF4ED]">
                  عکس محصول یا سوژه
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[10px] font-bold text-amber-200 cursor-pointer"
                  >
                    {productImageUrl ? "تغییر عکس" : "آپلود عکس"}
                  </button>
                  {productImageUrl && (
                    <button
                      type="button"
                      onClick={() => setProductImageUrl(null)}
                      className="px-2 py-1 rounded-lg bg-red-500/15 border border-red-400/30 text-[10px] font-semibold text-red-200 cursor-pointer"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[10.5px] font-bold text-amber-100/80">
                نام محصول در سناریو و نریشن
              </span>
              <input
                type="text"
                data-testid="mg-product-input"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="مثلاً: کالسکه مسافرتی یا ایرپاد پرو"
                className="w-full h-9 px-2.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400/70"
              />
            </label>

            <label className="flex items-center gap-2 text-[10.5px] font-semibold text-amber-100/85 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={harmonizeImage}
                onChange={(e) => setHarmonizeImage(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              <span>هماهنگ‌سازی رنگ عکس با سبک انیمیشن</span>
            </label>
          </div>

          {/* 2×5 Grid of 10 Viral Animation Styles */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-amber-100/90">۱۰ سبک انیمیشن وایرال</span>
              <span className="text-[10px] text-amber-300 font-bold">
                {selectedViral.number} · {selectedViral.nameFa}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {VIRAL_ANIMATION_STYLES.map((vs) => {
                const active = viralStyleId === vs.id;
                return (
                  <button
                    key={vs.id}
                    type="button"
                    data-testid={`mg-viral-${vs.id}`}
                    onClick={() => handleSelectViralStyle(vs.id)}
                    className={`text-right p-2 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? "bg-amber-500/20 border-amber-400 text-[#FBF4ED] shadow-[0_0_0_1px_rgba(245,158,11,0.35)]"
                        : "bg-[#1A130F] border-white/[0.08] text-amber-100/75 hover:border-amber-200/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="font-mono-num text-[9.5px] font-bold text-amber-300/90">
                        {vs.number}
                      </span>
                      <span className="flex items-center gap-0.5 shrink-0">
                        {vs.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-2.5 h-2.5 rounded-full ring-1 ring-black/40"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-extrabold truncate">{vs.nameFa}</div>
                    <div className="text-[9px] text-amber-100/50 truncate">{vs.nameEn}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: متون سکانس‌ها */}
      {deckTab === "scenes" && (
        <div className="space-y-2.5" data-testid="mg-tab-scenes">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-extrabold text-[#FBF4ED]">
              سکانس‌های ویدیو ({scenes.length} سکانس · {totalScenesDuration.toFixed(0)}s)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="mg-normalize-30-btn"
                onClick={handleNormalize30}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[10px] font-bold text-amber-200 cursor-pointer"
              >
                <Clock className="w-3 h-3" />
                تنظیم دقیق روی ۳۰ ثانیه
              </button>
              <button
                type="button"
                onClick={handleAddScene}
                aria-label="افزودن سکانس جدید"
                className="p-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-amber-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3×2 Selector Grid */}
          <div className="grid grid-cols-3 gap-1.5">
            {scenes.map((sc, idx) => {
              const range = sceneRanges[idx] || { start: 0, end: 5 };
              const active = idx === activeSceneIndex;
              return (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`mg-scene-btn-${idx + 1}`}
                  onClick={() => setActiveSceneIndex(idx)}
                  className={`p-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                    active
                      ? "bg-amber-500 text-[#120C08] border-amber-400 font-extrabold"
                      : "bg-[#1A130F] border-white/[0.08] text-amber-100/80 hover:border-amber-200/30"
                  }`}
                >
                  <div className="text-[10.5px] font-bold">سکانس {idx + 1}</div>
                  <div className="font-mono-num text-[9px] opacity-80">
                    ({range.start.toFixed(0)}s-{range.end.toFixed(0)}s)
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Scene Editor */}
          {activeScene && (
            <div className="rounded-xl p-2.5 bg-[#1B130F] border border-amber-200/12 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-amber-300">
                  ویرایش سکانس {activeSceneIndex + 1}
                </span>
                {scenes.length > 2 && (
                  <button
                    type="button"
                    onClick={handleDeleteActiveScene}
                    className="inline-flex items-center gap-1 text-[10px] text-red-300 hover:text-red-200 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    حذف سکانس
                  </button>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold text-amber-100/75">
                  تیتر مقدماتی (بالای تصویر)
                </span>
                <input
                  type="text"
                  value={activeScene.kicker}
                  onChange={(e) => updateActiveScene({ kicker: e.target.value })}
                  className="w-full h-8 px-2.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold text-amber-100/75">
                  تیتر اصلی و کلیدی
                </span>
                <input
                  type="text"
                  data-testid="mg-scene-headline-input"
                  value={activeScene.headline}
                  onChange={(e) => updateActiveScene({ headline: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#120D0B] border border-amber-400/35 text-xs font-bold text-[#FBF4ED]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold text-amber-100/75">
                  متن توضیحی پایین کادر
                </span>
                <textarea
                  rows={2}
                  value={activeScene.caption}
                  onChange={(e) => updateActiveScene({ caption: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-[11px] text-[#FBF4ED] resize-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] font-bold text-amber-100/75 block">
                    مدت سکانس (ثانیه)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    step={0.5}
                    value={activeScene.durationSec}
                    onChange={(e) =>
                      updateActiveScene({
                        durationSec: Math.max(1, Math.min(30, Number(e.target.value) || 5)),
                      })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs font-mono-num text-[#FBF4ED]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-bold text-amber-100/75 block">
                    عدد برجسته (اختیاری)
                  </span>
                  <input
                    type="text"
                    maxLength={6}
                    value={activeScene.calloutNumber || ""}
                    onChange={(e) => updateActiveScene({ calloutNumber: e.target.value })}
                    placeholder="مثلاً: 1 یا ✓"
                    className="w-full h-8 px-2 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <label className="space-y-1">
                  <span className="text-[10px] font-bold text-amber-100/75 block">
                    افکت صوتی سکانس
                  </span>
                  <select
                    value={activeScene.sfxId || selectedViral.defaultSfx}
                    onChange={(e) => updateActiveScene({ sfxId: e.target.value as SfxId })}
                    className="w-full h-8 px-2 rounded-lg bg-[#120D0B] border border-amber-200/15 text-[10.5px] text-[#FBF4ED]"
                  >
                    {SFX_PRESETS.slice(0, 24).map((sfx) => (
                      <option key={sfx.id} value={sfx.id}>
                        {sfx.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] font-bold text-amber-100/75 block">
                    ترنزیشن ورود
                  </span>
                  <select
                    value={activeScene.transition || selectedViral.transition}
                    onChange={(e) =>
                      updateActiveScene({ transition: e.target.value as TransitionId })
                    }
                    className="w-full h-8 px-2 rounded-lg bg-[#120D0B] border border-amber-200/15 text-[10.5px] text-[#FBF4ED]"
                  >
                    {TRANSITION_PRESETS.slice(0, 22).map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: رنگ‌بندی و قلم */}
      {deckTab === "palette" && (
        <div className="space-y-2.5" data-testid="mg-tab-palette">
          {/* Custom Override Toggle */}
          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1B130F] border border-amber-200/15 cursor-pointer">
            <span className="text-[11px] font-bold text-[#FBF4ED]">
              اعمال رنگ‌بندی دلخواه روی سبک انتخاب‌شده
            </span>
            <input
              type="checkbox"
              data-testid="mg-custom-palette-toggle"
              checked={useCustomPalette}
              onChange={(e) => setUseCustomPalette(e.target.checked)}
              className="accent-amber-500 w-4 h-4 shrink-0"
            />
          </label>

          {/* Ready-Made Palette Presets */}
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-bold text-amber-100/80">
              پالت‌های آماده حرفه‌ای
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MOTION_PALETTE_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id && useCustomPalette;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedPresetId(preset.id);
                      setCustomPalette({ ...preset.colors });
                      setUseCustomPalette(true);
                    }}
                    className={`text-right p-2 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? "bg-amber-500/20 border-amber-400 text-[#FBF4ED]"
                        : "bg-[#1A130F] border-white/[0.08] text-amber-100/80 hover:border-amber-200/30"
                    }`}
                  >
                    <div className="flex items-center gap-1 mb-1">
                      {preset.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-full ring-1 ring-black/40"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="text-[10px] font-extrabold truncate">{preset.name}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6 Custom Color Pickers (2×3 Grid matching screenshots) */}
          <div className="rounded-xl p-2.5 bg-[#1B130F] border border-amber-200/12 space-y-2">
            <div className="text-[10.5px] font-bold text-amber-100/80">
              ۶ رنگ اختصاصی برند
            </div>
            <div className="grid grid-cols-2 gap-2">
              {COLOR_FIELD_META.map((field) => (
                <label
                  key={field.key}
                  className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-[#120D0B] border border-white/[0.08] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-amber-100/90 truncate">
                      {field.label}
                    </div>
                    <div className="font-mono-num text-[9px] text-amber-200/60">
                      {customPalette[field.key].toUpperCase()}
                    </div>
                  </div>
                  <input
                    type="color"
                    value={customPalette[field.key]}
                    onChange={(e) => {
                      setCustomPalette((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }));
                      setUseCustomPalette(true);
                    }}
                    className="w-7 h-7 rounded-md border-0 bg-transparent cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* 3 Persian Font Choices */}
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-bold text-amber-100/80">
              انتخاب قلم فارسی ویدیو
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {PERSIAN_FONT_CHOICES.map((f) => {
                const active = fontId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`mg-font-${f.id}`}
                    onClick={() => setFontId(f.id)}
                    className={`p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                      active
                        ? "bg-amber-500/22 border-amber-400 text-[#FBF4ED]"
                        : "bg-[#1A130F] border-white/[0.08] text-amber-100/75 hover:border-amber-200/30"
                    }`}
                  >
                    <span
                      className="text-[11px] font-extrabold block truncate"
                      style={{ fontFamily: f.cssFamily }}
                    >
                      {f.label}
                    </span>
                    <span className="text-[9px] text-amber-100/55 block truncate">
                      {f.sample}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brand Name */}
          <label className="block space-y-1">
            <span className="text-[10.5px] font-bold text-amber-100/80">
              نام برند بالای ویدیو
            </span>
            <input
              type="text"
              data-testid="mg-brand-input"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="مثلاً: آرامش سفر / تدوینگر"
              className="w-full h-9 px-2.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED]"
            />
          </label>
        </div>
      )}
    </div>
  );

  const renderBody = (isModal: boolean) => (
    <div
      className={isModal ? "p-4 space-y-3 text-amber-50/90" : "p-2.5 space-y-2.5 text-amber-50/90"}
      data-testid={isModal ? "ai-motion-graphics-modal-body" : "ai-motion-graphics-panel"}
    >
      {/* Top Header with Export + Expand */}
      <div className="rounded-xl px-2.5 py-2 bg-gradient-to-br from-[#2A1D16] to-[#1A120E] border border-amber-400/25 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Clapperboard className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-[#FBF4ED] truncate">
              وایرال استودیو · موشن‌گرافیک
            </h3>
            <p className="text-[10px] text-amber-100/65 truncate">
              ۱۰ سبک انیمیشن، ۶ سکانس زنده، رنگ و قلم سفارشی + سناریو‌ساز
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onOpenExport && (
            <button
              type="button"
              onClick={handleExportFromStudio}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#120C08] text-[10px] font-extrabold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className={isModal ? "" : "hidden sm:inline"}>خروجی ویدیو</span>
            </button>
          )}
          {!isModal && (
            <button
              type="button"
              data-testid="mg-expand-btn"
              aria-label="باز کردن تمام‌صفحه وایرال استودیو"
              onClick={() => setExpanded(true)}
              className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-amber-100 flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher: استودیو موشن | سناریو و محتوا | هوش خودکار */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#120D0B] border border-amber-200/12">
        {(
          [
            { id: "studio", label: "استودیو موشن", icon: Clapperboard },
            { id: "scenario", label: "سناریو و محتوا", icon: FileText },
            { id: "ai", label: "تولید خودکار AI", icon: Wand2 },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          const active = topMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              data-testid={`mg-mode-${m.id}`}
              onClick={() => setTopMode(m.id)}
              className={`inline-flex items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                active
                  ? "bg-amber-500/22 border border-amber-400 text-amber-200"
                  : "text-amber-100/65 border border-transparent hover:bg-white/[0.05]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* SPACE 1: Full Viral Studio (Live Preview + 3 Tabs) */}
      {topMode === "studio" && (
        <div
          className={
            isModal ? "grid grid-cols-1 lg:grid-cols-12 gap-4 items-start" : "space-y-2.5"
          }
        >
          <div className={isModal ? "lg:col-span-5 lg:sticky lg:top-0 space-y-2" : ""}>
            <ViralStudioPreview
              scenes={scenes}
              style={selectedViral}
              palette={customPalette}
              useCustomPalette={useCustomPalette}
              fontChoice={selectedFont}
              brandName={brandName}
              productName={productName}
              productImageUrl={productImageUrl}
              harmonizeImage={harmonizeImage}
              aspect={aspect}
              onChangeAspect={handleAspectChange}
              activeSceneIndex={activeSceneIndex}
              onChangeActiveScene={setActiveSceneIndex}
              compact={!isModal}
            />
          </div>

          <div className={isModal ? "lg:col-span-7 space-y-3" : "space-y-2.5"}>
            {renderDeckTabs()}

            {/* Apply Studio to Timeline CTA */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                data-testid="mg-studio-apply-append"
                onClick={() => applyStudioToTimeline("append")}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#120C08] text-xs font-extrabold cursor-pointer min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                اعمال روی تایم‌لاین
              </button>
              <button
                type="button"
                data-testid="mg-studio-apply-replace"
                onClick={() => applyStudioToTimeline("replace")}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#2A1D16] hover:bg-[#38271E] border border-amber-400/35 text-amber-200 text-xs font-bold cursor-pointer min-h-[42px]"
              >
                <Replace className="w-3.5 h-3.5" />
                جایگزینی لایه‌ها
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SPACE 2: Leo-Inspired Content & Scenario Studio */}
      {topMode === "scenario" && (
        <ContentScenarioStudio
          offlineMode={offlineMode}
          defaultBrandName={brandName}
          defaultProductName={productName}
          expanded={isModal}
          onSendToMotionScenes={handleSendScenarioToScenes}
        />
      )}

      {/* SPACE 3: Quick AI Kinetic Generator */}
      {topMode === "ai" && (
        <div className="space-y-2.5">
          <div className="rounded-xl p-2.5 bg-[#1B130F] border border-amber-200/12 space-y-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-amber-200">
                موضوع ویدیو / موشن‌گرافیک
              </span>
              <input
                type="text"
                data-testid="mg-topic-input"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="مثلاً: ۳ ترفند گوشی که هیچ‌کس نمی‌دونه"
                className="w-full h-9 px-2.5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-xs text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400/70"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-amber-100/80">
                توضیحات، لحن و جزئیات
              </span>
              <textarea
                id="mg-prompt-input"
                data-testid="mg-desc-input"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={selectedStyle.defaultPrompt}
                className="w-full px-2.5 py-1.5 text-xs leading-5 rounded-lg bg-[#120D0B] border border-amber-200/15 text-[#FBF4ED] placeholder:text-amber-100/35 focus:outline-none focus:border-amber-400/70 resize-none"
              />
            </label>
            <div className="flex flex-wrap gap-1">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setDescription(idea)}
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-amber-500/15 border border-white/[0.08] text-[10px] text-amber-100/75 cursor-pointer"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-bold text-amber-100/70">ریتم تدوین هوش مصنوعی</div>
            <div className="grid grid-cols-3 gap-1">
              {MOTION_GRAPHICS_STYLES.map((st) => {
                const active = styleId === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`mg-style-${st.id}`}
                    onClick={() => setStyleId(st.id)}
                    className={`px-1.5 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                      active
                        ? "bg-amber-500/20 border-amber-400 text-[#FBF4ED]"
                        : "bg-[#1A130F] border-white/[0.07] text-amber-100/65 hover:border-amber-200/25"
                    }`}
                  >
                    <span className="text-[10px] font-bold block truncate">{st.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg px-2.5 py-2 bg-[#1A130F] border border-amber-200/10 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-amber-100/75">شدت موشن</span>
              <span className="font-mono-num font-bold text-amber-300">
                {Math.round(intensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={1.4}
              step={0.05}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              aria-label="شدت موشن‌گرافیک"
              className="w-full studio-slider"
            />
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              <button
                type="button"
                onClick={() => setIncludeTransitions((v) => !v)}
                className={`py-1 rounded-md text-[10px] font-semibold border cursor-pointer ${
                  includeTransitions
                    ? "bg-amber-500/20 border-amber-400/50 text-amber-100"
                    : "bg-[#120D0B] border-white/10 text-amber-100/45"
                }`}
              >
                ترنزیشن {includeTransitions ? "✓" : ""}
              </button>
              <button
                type="button"
                onClick={() => setIncludeAtmosphere((v) => !v)}
                className={`py-1 rounded-md text-[10px] font-semibold border cursor-pointer ${
                  includeAtmosphere
                    ? "bg-amber-500/20 border-amber-400/50 text-amber-100"
                    : "bg-[#120D0B] border-white/10 text-amber-100/45"
                }`}
              >
                ذرات/جو {includeAtmosphere ? "✓" : ""}
              </button>
              <button
                type="button"
                onClick={() => setIncludeSfx((v) => !v)}
                className={`py-1 rounded-md text-[10px] font-semibold border cursor-pointer ${
                  includeSfx
                    ? "bg-amber-500/20 border-amber-400/50 text-amber-100"
                    : "bg-[#120D0B] border-white/10 text-amber-100/45"
                }`}
              >
                صداگذاری {includeSfx ? "✓" : ""}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-1.5">
            <button
              type="button"
              data-testid="mg-generate-btn"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="col-span-8 inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-[#120C08] text-xs font-extrabold cursor-pointer transition-colors min-h-[42px]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  در حال طراحی...
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  {offlineMode ? "ساخت با هوش محلی" : "ساخت موشن با AI"}
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="mg-instant-style-btn"
              disabled={loading}
              onClick={handleInstantViralBuild}
              title="اعمال فوری سبک انتخاب‌شده بدون نیاز به اینترنت"
              className="col-span-4 inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-lg bg-[#2A1D16] hover:bg-[#38271E] border border-amber-400/35 text-amber-200 text-[11px] font-bold cursor-pointer transition-colors min-h-[42px]"
            >
              <Zap className="w-3.5 h-3.5" />
              فوری
            </button>
          </div>
        </div>
      )}

      {offlineNote && (
        <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-500/12 border border-amber-400/30 text-[10px] text-amber-100 leading-4">
          <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
          <span>{offlineNote}</span>
        </div>
      )}

      {error && (
        <div className="p-2 rounded-lg bg-red-500/15 border border-red-400/35 text-[11px] text-red-100 leading-5">
          {error}
        </div>
      )}

      {appliedBadge && (
        <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-center text-[11px] font-bold text-emerald-200">
          ✓ {appliedBadge}
        </div>
      )}

      {plan && (topMode === "ai" || topMode === "studio") && (
        <div
          data-testid="mg-plan-result"
          className="rounded-xl p-2.5 bg-[#1E1510] border border-amber-400/30 space-y-2"
        >
          <div className="flex items-start gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-5 text-amber-50">{plan.summary}</p>
          </div>

          <div className="grid grid-cols-2 gap-1 text-[10px]">
            <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.04]">
              <Type className="w-3 h-3 text-amber-300" />
              <span>{plan.textOverlays.length} تیتر کینتیک</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.04]">
              <Film className="w-3 h-3 text-orange-300" />
              <span>{plan.fxClips.length} افکت/زوم</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.04]">
              <Layers className="w-3 h-3 text-emerald-300" />
              <span>
                {plan.transitionClips.length} ترنزیشن · {plan.animatedOverlays.length} پوشش
              </span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.04]">
              <Volume2 className="w-3 h-3 text-sky-300" />
              <span>{plan.sfxEvents.length} افکت صوتی</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="mg-apply-append"
              onClick={() => applyWithMode("append")}
              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#120C08] text-[11px] font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              افزودن به تایم‌لاین
            </button>
            <button
              type="button"
              data-testid="mg-apply-replace"
              onClick={() => applyWithMode("replace")}
              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-amber-100 text-[11px] font-semibold cursor-pointer"
            >
              <Replace className="w-3.5 h-3.5" />
              جایگزینی لایه‌ها
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {!expanded && renderBody(false)}

      {expanded && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="وایرال استودیو تمام‌صفحه"
          dir="rtl"
        >
          <div className="w-full max-w-6xl max-h-[94vh] rounded-2xl bg-[#140F0D] border border-amber-400/35 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-[#1B130F] border-b border-amber-200/15">
              <div className="text-sm font-extrabold text-[#FBF4ED]">
                وایرال استودیو — موشن‌گرافیک و سناریوی هوشمند
              </div>
              <button
                type="button"
                aria-label="بستن مودال"
                onClick={() => setExpanded(false)}
                className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-amber-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto timeline-scroll">{renderBody(true)}</div>
          </div>
        </div>
      )}
    </>
  );
}
