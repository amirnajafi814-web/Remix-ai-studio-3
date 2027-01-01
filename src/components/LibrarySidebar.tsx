import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Download,
  Film,
  Flame,
  ImagePlus,
  Loader2,
  Mic,
  Play,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Star,
  Subtitles,
  Trash2,
  Trophy,
  Type,
  Upload,
  Wand2,
} from "lucide-react";
import { CHANNEL_MODES, getChannelModeConfig } from "../data/channelModes";
import {
  ANIMATED_OVERLAY_PRESETS,
  EFFECT_PRESETS,
  FILTER_PRESETS,
  FONT_FAMILY_PRESETS,
  MEME_PRESETS,
  type MemePreset,
  OVERLAY_ANIMATION_PRESETS,
  SFX_PRESETS,
  type SfxCategory,
  TEXT_COLOR_SWATCHES,
  TEXT_STYLE_PRESETS,
  TEXT_TEMPLATES,
  TRANSITION_PRESETS,
} from "../data/presets";
import type {
  AiHistoryEntry,
  AnimatedOverlayClip,
  AnimatedOverlayKind,
  AudioClip,
  ChannelModeId,
  CustomSfxAsset,
  CustomSynthSfxSpec,
  EditingStylePreset,
  EffectId,
  FacecamConfig,
  FilterId,
  MemeEvent,
  MotionKeyframe,
  OverlayAnimationId,
  PhotoAsset,
  PhotoAssetRole,
  SfxId,
  SpeedRampConfig,
  TextOverlay,
  TextStyleId,
  TransitionId,
  VideoSegment,
} from "../types/editor";
import { MOTION_PATH_PRESETS } from "../utils/creativeOps";
import {
  computeCenteredCropForAspect,
  CROP_RATIO_PRESETS,
  type CropRatioId,
} from "../utils/cropPresets";
import type { LibraryFavorites } from "../utils/libraryPrefs";
import { formatCompactClock } from "../utils/time";
import { CameraTrackPanel } from "./CameraTrackPanel";
import type {
  AevfxClip,
  AevfxKind,
  AevfxPreset,
  HookIntroPlan,
  RetentionBridgePhrase,
  RetentionDropPoint,
  RetentionReport,
  ShortsCandidate,
} from "../types/editor";
import { AevfxPanel } from "./AevfxPanel";
import { AiMotionGraphicsPanel } from "./AiMotionGraphicsPanel";
import { AiShortsPanel } from "./AiShortsPanel";
import { CreativePresetsPanel, type PresetApplyFlags } from "./CreativePresetsPanel";
import { FacecamPanel } from "./FacecamPanel";
import { HookRetentionPanel } from "./HookRetentionPanel";
import { ProToolsPanel } from "./ProToolsPanel";
import { SpeedRampEditor } from "./SpeedRampEditor";
import { AiCoachCard, StyleBridgeBanner } from "./AiCoachCard";
import type { MotionGraphicsPlan } from "../utils/motionGraphicsPlanner";
import type { ActiveStyleBridge } from "../utils/referenceLinks";

export type SidebarTab = "ai" | "motion" | "shorts" | "retention" | "facecam" | "subtitles" | "tools";
export type ToolSubTab = "presets" | "pro" | "aevfx" | "fx" | "track" | "speed" | "sfx" | "meme";

interface LibrarySidebarProps {
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  requestedToolSubTab?: ToolSubTab | null;
  onClearRequestedSubTab?: () => void;
  hideTabs?: boolean;
  channelMode: ChannelModeId;
  onChangeChannelMode: (mode: ChannelModeId) => void;
  duration: number;
  targetMinutes: number;
  onChangeTargetMinutes: (m: number) => void;
  activeSegment: VideoSegment | null;
  aiLoading: boolean;
  aiError: string | null;
  aiHistory: AiHistoryEntry[];
  onRunAiEdit: (prompt: string, priorities?: string) => void;
  onUpdateSegment: (id: string, patch: Partial<VideoSegment>) => void;
  onApplySpeedRampAll: (ramp: SpeedRampConfig | undefined, speed: number) => void;
  onApplyFilter: (filter: FilterId) => void;
  onApplyEffect: (effect: EffectId) => void;
  onApplyTransition: (transition: TransitionId) => void;
  onApplyFilterAll: (filter: FilterId) => void;
  onPreviewSfx: (
    id: SfxId,
    volume?: number,
    durationScale?: number,
    customUrl?: string,
    synthSpec?: CustomSynthSfxSpec
  ) => void;
  onAddSfx: (
    id: SfxId,
    label: string,
    options?: { volume?: number; durationScale?: number; synthSpec?: CustomSynthSfxSpec }
  ) => void;
  customSfxAssets?: CustomSfxAsset[];
  onUploadCustomSfx?: (file: File) => void;
  onAddCustomSfxEvent?: (asset: CustomSfxAsset, volume?: number) => void;
  onDeleteCustomSfx?: (id: string) => void;
  customSynthSfxList?: CustomSynthSfxSpec[];
  onOpenSfxCreator?: () => void;
  onDeleteSynthSfx?: (id: string) => void;
  favorites?: LibraryFavorites;
  onToggleFavorite?: (bucket: keyof LibraryFavorites, id: string) => void;
  onTriggerGoalFx?: (team: "our" | "opponent") => void;
  onAddFxClip?: (effect: EffectId, intensity?: number) => void;
  onAddAnimatedOverlay?: (kind: AnimatedOverlayKind, options?: Partial<AnimatedOverlayClip>) => void;
  selectedOverlay?: AnimatedOverlayClip | null;
  onUpdateOverlay?: (id: string, patch: Partial<AnimatedOverlayClip>) => void;
  onDeleteOverlay?: (id: string) => void;
  onApplyStylePreset?: (preset: EditingStylePreset, scope: "segment" | "all", flags: PresetApplyFlags) => void;
  onAddMeme: (memeId: MemePreset["id"], caption: string, suggestedSfx?: SfxId) => void;
  onUploadCustomMeme: (dataUrl: string, label: string) => void;
  selectedMeme?: MemeEvent | null;
  onUpdateMeme?: (id: string, patch: Partial<MemeEvent>) => void;
  photoAssets: PhotoAsset[];
  onUploadPhotoAsset: (role: PhotoAssetRole) => void;
  onInsertPhotoAsset: (asset: PhotoAsset) => void;
  onDeletePhotoAsset: (id: string) => void;
  pendingImageSuggestionsCount: number;
  onOpenImageSuggestions: () => void;
  onAddText: (
    text: string,
    style: TextStyleId,
    options?: {
      customColor?: string;
      fontFamily?: string;
      shadowColor?: string;
      shadowBlur?: number;
      strokeColor?: string;
      strokeWidth?: number;
      bgColor?: string;
      gradientTo?: string;
      animSpeed?: number;
      opacity?: number;
      scale?: number;
      y?: number;
      animIn?: OverlayAnimationId;
      animOut?: OverlayAnimationId;
      animDuration?: number;
      animIntensity?: number;
      rotation?: number;
      motionKeyframes?: MotionKeyframe[];
    }
  ) => void;
  textOverlays: TextOverlay[];
  selectedTextId: string | null;
  onSelectText: (id: string) => void;
  onUpdateText: (id: string, patch: Partial<TextOverlay>) => void;
  onDeleteText: (id: string) => void;
  subtitlesCount: number;
  subLoading: boolean;
  subError: string | null;
  isDemoMode: boolean;
  onGenerateAiSubtitles: (style: TextStyleId, topicHint: string) => void;
  onImportSrt: (file: File, style: TextStyleId) => void;
  onExportSrt: () => void;
  onClearSubtitles: () => void;
  facecamConfig: FacecamConfig;
  facecamName: string | null;
  isDemoFacecam: boolean;
  onFacecamChange: (patch: Partial<FacecamConfig>) => void;
  onUploadFacecam: () => void;
  onUseDemoFacecam: () => void;
  onRemoveFacecam: () => void;
  videoEl?: HTMLVideoElement | null;
  onSeekTo?: (t: number) => void;
  selectedAudioClip?: AudioClip;
  currentTime?: number;
  hasRealVideo?: boolean;
  onUpdateAudioClip?: (id: string, patch: Partial<AudioClip>) => void;
  onDuplicateSegment?: (id: string) => void;
  onReplaceSegmentMedia?: (id: string) => void;
  onFreezeFrameSegment?: (id: string, freezeAt?: number) => void;
  onToggleReverseSegment?: (id: string) => void;
  onRippleDeleteSegment?: (id: string) => void;
  onSplitAtPlayhead?: () => void;
  onExtractAudioFromVideo?: () => void;
  aevfxClips?: AevfxClip[];
  onAddAevfx?: (kind: AevfxKind) => void;
  onUpdateAevfx?: (id: string, patch: Partial<AevfxClip>) => void;
  onDeleteAevfx?: (id: string) => void;
  onDuplicateAevfx?: (id: string) => void;
  onApplyAevfxPreset?: (preset: AevfxPreset) => void;
  onPreviewAevfxChange?: (clip: AevfxClip | null) => void;
  onRunAiDirector?: (prompt: string) => void;
  aiDirectorLoading?: boolean;
  // Facecam audio extraction & live dubbing
  onExtractAudio?: (source: "facecam" | "main") => void;
  onAddRecordedDub?: (blob: Blob, durationSec: number) => void;
  // AI Shorts Maker & Hook/Retention Studio
  projectName?: string;
  segments?: VideoSegment[];
  shortsCandidates?: ShortsCandidate[];
  onShortsCandidatesChange?: (next: ShortsCandidate[]) => void;
  injectedHookText?: string | null;
  onClearInjectedHook?: () => void;
  onPreviewShortRange?: (start: number, end: number) => void;
  onTransferShortToTimeline?: (candidate: ShortsCandidate) => void;
  onExportShort?: (candidate: ShortsCandidate) => void;
  retentionReport?: RetentionReport | null;
  onRetentionReportChange?: (next: RetentionReport) => void;
  onSendHookToShorts?: (hookText: string) => void;
  onApplyIntroPlan?: (plan: HookIntroPlan) => void;
  onAddBridgeToTimeline?: (bridge: RetentionBridgePhrase) => void;
  onApplyDropFix?: (drop: RetentionDropPoint) => void;
  captureKeyframes?: () => Promise<Array<{ time: number; dataUrl: string }>>;
  onAddChromaOverlay?: () => void;
  externalAiPrompt?: string | null;
  externalAiPromptNonce?: number;
  activeStyleBridge?: ActiveStyleBridge | null;
  onClearActiveStyleBridge?: () => void;
  onOpenTadvinBin?: (tab?: "analyze" | "guide" | "references") => void;
  onApplyMotionGraphics?: (plan: MotionGraphicsPlan, mode: "append" | "replace") => void;
  onChangeAspectRatio?: (ratio: "16:9" | "9:16" | "1:1") => void;
  onOpenExport?: () => void;
  onInsertProductImage?: (dataUrl: string, name: string) => void;
  aspectRatio?: string;
  offlineMode?: boolean;
  fxCount?: number;
  memeCount?: number;
  sfxCount?: number;
}

const ROLE_LABELS: Record<PhotoAssetRole, string> = {
  host: "عکس من",
  friend: "عکس رفیقم",
  topic: "تصویر موضوعی",
};

export function LibrarySidebar({
  activeTab,
  onChangeTab,
  requestedToolSubTab,
  onClearRequestedSubTab,
  hideTabs,
  channelMode,
  onChangeChannelMode,
  duration,
  targetMinutes,
  onChangeTargetMinutes,
  activeSegment,
  aiLoading,
  aiError,
  aiHistory,
  onRunAiEdit,
  externalAiPrompt,
  externalAiPromptNonce,
  onUpdateSegment,
  onApplySpeedRampAll,
  onApplyFilter,
  onApplyEffect,
  onApplyTransition,
  onApplyFilterAll,
  onPreviewSfx,
  onAddSfx,
  customSfxAssets = [],
  onUploadCustomSfx,
  onAddCustomSfxEvent,
  onDeleteCustomSfx,
  customSynthSfxList = [],
  onOpenSfxCreator,
  onDeleteSynthSfx,
  favorites,
  onToggleFavorite,
  onTriggerGoalFx,
  onAddFxClip,
  onAddAnimatedOverlay,
  selectedOverlay = null,
  onUpdateOverlay,
  onDeleteOverlay,
  onApplyStylePreset,
  onAddMeme,
  onUploadCustomMeme,
  selectedMeme = null,
  onUpdateMeme,
  photoAssets,
  onUploadPhotoAsset,
  onInsertPhotoAsset,
  onDeletePhotoAsset,
  pendingImageSuggestionsCount,
  onOpenImageSuggestions,
  onAddText,
  textOverlays,
  selectedTextId,
  onSelectText,
  onUpdateText,
  onDeleteText,
  subtitlesCount,
  subLoading,
  subError,
  isDemoMode,
  onGenerateAiSubtitles,
  onImportSrt,
  onExportSrt,
  onClearSubtitles,
  facecamConfig,
  facecamName,
  isDemoFacecam,
  onFacecamChange,
  onUploadFacecam,
  onUseDemoFacecam,
  onRemoveFacecam,
  videoEl = null,
  onSeekTo,
  selectedAudioClip,
  currentTime = 0,
  hasRealVideo = false,
  onUpdateAudioClip,
  onDuplicateSegment,
  onReplaceSegmentMedia,
  onFreezeFrameSegment,
  onToggleReverseSegment,
  onRippleDeleteSegment,
  onSplitAtPlayhead,
  onExtractAudioFromVideo,
  aevfxClips = [],
  onAddAevfx,
  onUpdateAevfx,
  onDeleteAevfx,
  onDuplicateAevfx,
  onApplyAevfxPreset,
  onPreviewAevfxChange,
  onRunAiDirector,
  aiDirectorLoading = false,
  onAddChromaOverlay,
  onExtractAudio,
  onAddRecordedDub,
  projectName = "پروژه ریمیکس",
  segments = [],
  shortsCandidates = [],
  onShortsCandidatesChange,
  injectedHookText = null,
  onClearInjectedHook,
  onPreviewShortRange,
  onTransferShortToTimeline,
  onExportShort,
  retentionReport = null,
  onRetentionReportChange,
  onSendHookToShorts,
  onApplyIntroPlan,
  onAddBridgeToTimeline,
  onApplyDropFix,
  captureKeyframes,
  activeStyleBridge = null,
  onClearActiveStyleBridge,
  onOpenTadvinBin,
  onApplyMotionGraphics,
  onChangeAspectRatio,
  onOpenExport,
  onInsertProductImage,
  aspectRatio = "16:9",
  offlineMode = false,
  fxCount = 0,
  memeCount = 0,
  sfxCount = 0,
}: LibrarySidebarProps) {
  const modeConfig = getChannelModeConfig(channelMode);
  const [aiText, setAiText] = useState("");
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>(
    () => modeConfig.defaultSelectedPriorities
  );
  const [toolSubTab, setToolSubTab] = useState<ToolSubTab>("presets");
  const [memeFilter, setMemeFilter] = useState<
    | "all"
    | "fav"
    | "ir_meme"
    | "en_meme"
    | "gif"
    | "football"
    | "gaming"
    | "reaction"
    | "challenge"
    | "animated"
    | "image"
    | "fa"
    | "en"
    | "sticker"
  >("all");
  const [memeSearch, setMemeSearch] = useState("");
  const [sfxFilter, setSfxFilter] = useState<"all" | "fav" | SfxCategory>("all");
  const [sfxSearch, setSfxSearch] = useState("");
  const [transitionSearch, setTransitionSearch] = useState("");
  const [transitionFavOnly, setTransitionFavOnly] = useState(false);
  const [overlaySearch, setOverlaySearch] = useState("");
  const [overlayCat, setOverlayCat] = useState<"all" | "fav" | "فوتبال و گیم" | "اکشن" | "طنز" | "راهنما" | "محیطی">("all");
  const [sfxVolume, setSfxVolume] = useState<number>(0.85);
  const [sfxDurationScale, setSfxDurationScale] = useState<number>(1);
  const [customText, setCustomText] = useState(modeConfig.defaultCustomText);
  const [selectedTextStyle, setSelectedTextStyle] = useState<TextStyleId>("bold_pop");
  const [selectedTextColor, setSelectedTextColor] = useState<string | undefined>(undefined);
  const [selectedTextFont, setSelectedTextFont] = useState<string>(FONT_FAMILY_PRESETS[0].cssFamily);
  const [selectedTextGradientTo, setSelectedTextGradientTo] = useState<string>("#F43F5E");
  const [selectedTextShadowColor, setSelectedTextShadowColor] = useState<string>("rgba(0,0,0,0.85)");
  const [selectedTextShadowBlur, setSelectedTextShadowBlur] = useState<number>(10);
  const [selectedTextStrokeColor, setSelectedTextStrokeColor] = useState<string>("#000000");
  const [selectedTextStrokeWidth, setSelectedTextStrokeWidth] = useState<number>(0);
  const [selectedTextBgColor, setSelectedTextBgColor] = useState<string>("");
  const [selectedTextOpacity, setSelectedTextOpacity] = useState<number>(1);
  const [selectedTextAnimSpeed, setSelectedTextAnimSpeed] = useState<number>(1);
  const [selectedTextScale, setSelectedTextScale] = useState<number>(1);
  const [selectedTextY, setSelectedTextY] = useState<number>(0.82);
  const [selectedTextAnimIn, setSelectedTextAnimIn] = useState<OverlayAnimationId>("pop");
  const [selectedTextAnimOut, setSelectedTextAnimOut] = useState<OverlayAnimationId>("fade");
  const [selectedTextAnimDur, setSelectedTextAnimDur] = useState<number>(0.28);
  const [selectedTextAnimInt, setSelectedTextAnimInt] = useState<number>(1);
  const [selectedTextRotation, setSelectedTextRotation] = useState<number>(0);
  const [selectedTextPathId, setSelectedTextPathId] = useState<string>("none");
  const [subTopic, setSubTopic] = useState(modeConfig.defaultSubTopic);
  const [subStyle, setSubStyle] = useState<TextStyleId>("subtitle");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const customMemeInputRef = useRef<HTMLInputElement>(null);
  const customSfxInputRef = useRef<HTMLInputElement>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);

  const editingText = selectedTextId
    ? textOverlays.find((t) => t.id === selectedTextId) || null
    : null;

  useEffect(() => {
    const cfg = getChannelModeConfig(channelMode);
    setSelectedPriorities(cfg.defaultSelectedPriorities);
    setCustomText(cfg.defaultCustomText);
    setSubTopic(cfg.defaultSubTopic);
  }, [channelMode]);

  useEffect(() => {
    if (requestedToolSubTab) {
      setToolSubTab(requestedToolSubTab);
      onClearRequestedSubTab?.();
    }
  }, [requestedToolSubTab, onClearRequestedSubTab]);

  useEffect(() => {
    if (externalAiPrompt && externalAiPromptNonce) {
      setAiText(externalAiPrompt);
    }
  }, [externalAiPrompt, externalAiPromptNonce]);

  const tabs: Array<{ id: SidebarTab; label: string; icon: typeof Wand2 }> = [
    { id: "ai", label: "هوشمند", icon: Wand2 },
    { id: "motion", label: "موشن", icon: Sparkles },
    { id: "shorts", label: "شورتز", icon: Scissors },
    { id: "retention", label: "قلاب", icon: Flame },
    { id: "facecam", label: "فیس‌کم", icon: Camera },
    { id: "subtitles", label: "متن", icon: Subtitles },
    { id: "tools", label: "ابزارها", icon: Sparkles },
  ];

  const togglePriority = (id: string) => {
    setSelectedPriorities((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const prioritiesSummary = modeConfig.priorities
    .filter((o) => selectedPriorities.includes(o.id))
    .map((o) => o.label)
    .join("، ");

  const handleSubmitAi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiText.trim() || aiLoading) return;
    onRunAiEdit(aiText.trim(), prioritiesSummary);
    setAiText("");
  };

  const formatTargetLabel = (m: number) =>
    m < 1 ? `${Math.round(m * 60)} ثانیه‌ای` : `${m} دقیقه‌ای`;

  const handleAutoCondense = () => {
    if (aiLoading) return;
    const isGeneralOrShort = channelMode === "general" || targetMinutes <= 5;
    const prompt = isGeneralOrShort
      ? `این ویدیو (${modeConfig.name}) را بدون قالب محدودکننده، بسیار جذاب و پرانرژی حدود ${formatTargetLabel(targetMinutes)} ادیت بزن. در ۳ ثانیه اول قلاب قوی بگذار، سکوت‌ها را ببُر، از موشن‌گرافیک، تیترهای فارسی کوتاه با فونت Lalezar/Sahel، ترنزیشن مدرن و افکت‌های صوتی ضربه‌دار استفاده کن. بخش‌های اضافه را طوری حذف کن که قابل بازگردانی باشند.`
      : `این ویدیو (${modeConfig.name}) را برای یوتیوب به یک ویدیوی جذاب حدود ${formatTargetLabel(targetMinutes)} خلاصه و ادیت بزن. بیشترین بخش‌هایی که حفظ می‌شوند: ${
          prioritiesSummary || modeConfig.priorities.map((p) => p.label).join("، ")
        }. از رمپ سرعت (Speed Ramp) مناسب روی لحظات کلیدی، افکت‌های صوتی جذاب و میم واکنشی استفاده کن و بخش‌های اضافه را طوری حذف کن که کاربر بتواند از تب «حذف‌شده‌ها» برگرداند. اگر برای توضیح موضوع عکسی مفید بود، فقط پیشنهادش را بده و بدون اجازه عکس نساز.`;
    onRunAiEdit(prompt, prioritiesSummary);
  };

  const handleQuickRandomUnder5 = () => {
    if (aiLoading) return;
    const target = Math.min(5, Math.max(0.5, targetMinutes));
    onChangeChannelMode("general");
    if (targetMinutes > 5) onChangeTargetMinutes(Math.max(1, Math.min(5, Math.round(duration / 60) || 2)));
    const prompt = `این یک ویدیوی رندوم و کوتاه (زیر ۵ دقیقه، هدف حدود ${formatTargetLabel(targetMinutes > 5 ? target : targetMinutes)}) بدون مدل ثابت است. بهترین لحظات را نگه دار، سکوت‌ها و بخش‌های اضافه را حذف کن، قلاب تند در ۳ ثانیه اول بگذار، تیترهای کوتاه کینتیک فارسی، زوم ضربه‌ای و ترنزیشن‌های مدرن و افکت صوتی هماهنگ بچین.`;
    onRunAiEdit(prompt, "قلاب تند، ریتم زیر ۵ دقیقه، موشن‌گرافیک، صداگذاری");
  };

  const handleMemeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onUploadCustomMeme(reader.result, file.name.replace(/\.[^/.]+$/, ""));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSrtUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportSrt(file, subStyle);
    e.target.value = "";
  };

  const isLongVideo = duration >= 600;

  return (
    <aside className="w-full lg:w-[360px] shrink-0 flex flex-col bg-[#11141B] lg:border-l border-white/[0.07] min-h-0 h-full overflow-hidden">
      {!hideTabs && (
        <div className="grid grid-cols-6 gap-0.5 p-1.5 border-b border-white/[0.07] shrink-0 bg-[#140F0D]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-amber-500/15 text-amber-400"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-5 min-h-0">
        {activeTab === "ai" && (
          <>
            {/* Tadvin-bin Live Style Reference Bridge */}
            <StyleBridgeBanner
              activeStyleBridge={activeStyleBridge}
              onClearActiveStyleBridge={onClearActiveStyleBridge}
              onApplyBridgePrompt={(prompt) => setAiText(prompt)}
              onOpenTadvinBin={onOpenTadvinBin}
            />

            {/* Channel Video Style Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-200">
                  سبک ویدیوی کانال
                </h2>
                <span className="text-[10px] text-amber-300/90">
                  {modeConfig.shortName}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {CHANNEL_MODES.map((mode) => {
                  const active = mode.id === channelMode;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChangeChannelMode(mode.id)}
                      className={`px-1.5 py-2 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer truncate ${
                        active
                          ? "bg-amber-500/18 border-amber-500/70 text-amber-200 font-semibold"
                          : "bg-[#231A15] border-white/[0.07] text-slate-300 hover:border-white/20"
                      }`}
                      title={mode.tagline}
                    >
                      {mode.shortName}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] leading-5 text-slate-400">
                {modeConfig.tagline}
              </p>
            </div>

            {/* AI Eye Contact Card (Direct quick access from AI tab) */}
            <div className="p-3 rounded-xl bg-gradient-to-l from-amber-500/12 via-orange-500/8 to-transparent border border-amber-400/25 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-amber-200">
                    تماس چشمی هوشمند (Eye Contact)
                  </h3>
                  <p className="text-[10px] text-amber-100/60 mt-0.5 leading-4">
                    بهبود محور نگاه و روشنایی چشم‌ها در ویدیوی فیس‌کم برای تعامل بیشتر با مخاطب.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="ai-eye-contact-toggle"
                  onClick={() =>
                    onFacecamChange({
                      enabled: true,
                      eyeContact: !facecamConfig.eyeContact,
                      eyeContactStrength: facecamConfig.eyeContactStrength ?? 0.65,
                    })
                  }
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer shrink-0 transition-colors ${
                    facecamConfig.eyeContact
                      ? "bg-amber-400 text-[#140D08]"
                      : "bg-amber-100/[0.08] text-amber-100 hover:bg-amber-100/[0.16]"
                  }`}
                >
                  {facecamConfig.eyeContact ? "فعال ✓" : "روشن کن"}
                </button>
              </div>
              {facecamConfig.eyeContact && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-amber-100/75">شدت تنظیم نگاه</span>
                    <span className="font-mono-num text-amber-300">
                      {Math.round((facecamConfig.eyeContactStrength ?? 0.65) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={facecamConfig.eyeContactStrength ?? 0.65}
                    onChange={(e) => onFacecamChange({ eyeContactStrength: Number(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
              )}
            </div>

            {/* Simple Long-Form Condensation Card */}
            <div className="space-y-3 pt-3 border-t border-white/[0.07]">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-100">
                  تبدیل به خلاصه جذاب یوتیوب
                </h3>
                <p className="text-xs leading-6 text-slate-400">
                  مدت هدف را انتخاب کن و بگو چه بخش‌هایی حفظ شوند؛ اگر جایی اشتباهی حذف شد، از تب «حذف‌شده‌ها» با یک کلیک برمی‌گرده.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="target-minutes-slider" className="block text-xs text-slate-300">
                    مدت ویدیوی خروجی (دستی و هوش مصنوعی)
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id="target-minutes-input"
                      data-testid="target-minutes-input"
                      type="number"
                      min={0.5}
                      max={50}
                      step={0.5}
                      value={Math.max(0.5, Math.min(50, Math.round(targetMinutes * 2) / 2))}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        if (!Number.isFinite(raw)) return;
                        onChangeTargetMinutes(Math.max(0.5, Math.min(50, Math.round(raw * 2) / 2)));
                      }}
                      aria-label="مدت هدف به دقیقه"
                      className="w-14 h-6 px-1.5 text-center text-xs font-mono-num font-bold bg-[#231A15] border border-amber-500/40 rounded-md text-amber-300 focus:outline-none focus:border-amber-400"
                    />
                    <span className="text-[11px] text-slate-400">دقیقه</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <input
                    id="target-minutes-slider"
                    data-testid="target-minutes-slider"
                    type="range"
                    min={0.5}
                    max={50}
                    step={0.5}
                    value={Math.max(0.5, Math.min(50, Math.round(targetMinutes * 2) / 2))}
                    onChange={(e) => onChangeTargetMinutes(Number(e.target.value))}
                    aria-label="نوار انتخاب بازه زمانی ویدیو از نیم تا ۵۰ دقیقه"
                    className="w-full studio-slider cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>۳۰ ثانیه</span>
                    <span>۵ دقیقه</span>
                    <span>۵۰ دقیقه</span>
                  </div>
                </div>

                {/* Under-5-min Random / Reels / Shorts Presets */}
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-amber-300/90">
                    ویدیوهای کوتاه و رندوم (زیر ۵ دقیقه — ریلز / شورتز)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[0.5, 1, 2, 3, 4, 5].map((m) => (
                      <button
                        key={`short-${m}`}
                        type="button"
                        data-testid={`target-minutes-preset-${m}`}
                        onClick={() => onChangeTargetMinutes(m)}
                        className={`py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                          Math.abs(targetMinutes - m) < 0.01
                            ? "bg-amber-500 text-[#0E0B0A] border-amber-400"
                            : "bg-[#231A15] border-amber-500/20 text-amber-100 hover:border-amber-400/50"
                        }`}
                      >
                        {m < 1 ? "۳۰ ثانیه" : `${m} دقیقه`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Long-form YouTube Presets */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[10, 15, 20, 25, 30, 35, 40, 45, 50].map((m) => (
                    <button
                      key={m}
                      type="button"
                      data-testid={`target-minutes-preset-${m}`}
                      onClick={() => onChangeTargetMinutes(m)}
                      className={`py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                        Math.round(targetMinutes) === m
                          ? "bg-amber-500 text-[#0E0B0A] border-amber-400"
                          : "bg-[#231A15] border-white/[0.08] text-slate-200 hover:border-white/25"
                      }`}
                    >
                      {m} دقیقه
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-slate-300">
                  اولویت نگه‌داشتن بخش‌ها
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {modeConfig.priorities.map((opt) => {
                    const checked = selectedPriorities.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => togglePriority(opt.id)}
                        className={`flex items-center justify-between px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                          checked
                            ? "bg-emerald-500/12 border-emerald-500/40 text-emerald-100"
                            : "bg-[#231A15] border-white/[0.07] text-slate-400"
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        <span className="text-[11px] font-medium shrink-0">
                          {checked ? "✓ انتخاب شده" : "خاموش"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAutoCondense}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold text-[#0E0B0A] bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-lg transition-colors cursor-pointer min-h-[42px]"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      در حال ساخت نسخه {formatTargetLabel(targetMinutes)}...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      تدوین خودکار {formatTargetLabel(targetMinutes)}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="quick-random-under5-btn"
                  disabled={aiLoading}
                  onClick={handleQuickRandomUnder5}
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 text-[11px] font-semibold text-amber-100 bg-[#2A1D16] hover:bg-[#36251C] border border-amber-400/35 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  ادیت سریع رندوم زیر ۵ دقیقه (بدون مدل خاص)
                </button>
              </div>
            </div>

            {/* Quick Mode Presets */}
            <div className="space-y-1.5 pt-3 border-t border-white/[0.07]">
              <div className="text-xs font-semibold text-slate-300">
                دستورهای آماده {modeConfig.shortName}
              </div>
              <div className="space-y-1.5">
                {modeConfig.quickCommands.map((cmd) => (
                  <button
                    key={cmd.label}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => onRunAiEdit(cmd.prompt, prioritiesSummary)}
                    className="w-full text-right px-3 py-2 text-xs rounded-lg bg-[#231A15] hover:bg-white/[0.08] border border-white/[0.07] text-slate-200 disabled:opacity-45 cursor-pointer transition-colors"
                  >
                    {cmd.label}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Co-Editing Director (3 variants + conflict detection + selective apply) */}
            {onRunAiDirector && (
              <div className="p-3 rounded-xl bg-indigo-950/35 border border-indigo-500/35 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-100">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                    <span>کارگردان هوشمند (۳ نسخه + تایید تکی)</span>
                  </div>
                </div>
                <p className="text-[10px] leading-4 text-slate-300">
                  درخواستت را بگو تا کارگردان ۲ تا ۳ نسخه با افکت‌های AE، ردیابی و تشخیص تعارض بسازد و قبل از اعمال ازت بپرسد.
                </p>
                <div className="flex flex-wrap gap-1">
                  {[
                    { label: "گل اسلوموشن + SFX", prompt: "اینجا که گل زدیم اسلوموشن سینمایی کن، درخشش عمیق و افکت صوتی هیجانی بگذار" },
                    { label: "طنز و میم‌محور", prompt: "این بخش رو خنده‌دارتر کن و میم و صدای واکنش مناسب اضافه کن" },
                    { label: "زوم روی چهره", prompt: "روی واکنش چهره زوم کن و تمرکز نگاه (Eye Trace) اضافه کن" },
                    { label: "متن سه‌بعدی متحرک", prompt: "یک متن سه‌بعدی حجیم با عبور نور و سایه زمین به حرکت سوژه متصل کن" },
                    { label: "سبک یوتیوبر حرفه‌ای", prompt: "این ویدیو را مثل یوتیوبرهای حرفه‌ای با ریتم تند، ترنزیشن خلاقانه و جلوه AE تدوین کن" },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      disabled={aiDirectorLoading || aiLoading}
                      onClick={() => onRunAiDirector(chip.prompt)}
                      className="px-2 py-1 text-[10px] rounded-md bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/30 text-indigo-100 disabled:opacity-45 cursor-pointer transition"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={aiDirectorLoading || aiLoading || !aiText.trim()}
                  onClick={() => onRunAiDirector(aiText.trim())}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-bold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-45 cursor-pointer"
                >
                  {aiDirectorLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      در حال ساخت نسخه‌های کارگردان...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      ارسال متن پایین به کارگردان هوشمند
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Permission-first AI Image Suggestion Entry */}
            <div className="p-3 rounded-lg bg-[#161A23] border border-amber-500/25 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                  <ImagePlus className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>پیشنهاد عکس هوشمند</span>
                </div>
                {pendingImageSuggestionsCount > 0 && (
                  <span className="font-mono-num text-[11px] font-semibold text-amber-300">
                    {pendingImageSuggestionsCount} منتظر تأیید
                  </span>
                )}
              </div>
              <p className="text-[11px] leading-5 text-slate-400">
                قبل از ساخت یا افزودن هر عکس توضیحی/طنز (حتی با عکس من و رفیقم)، اول ازت اجازه می‌گیره.
              </p>
              <button
                type="button"
                onClick={onOpenImageSuggestions}
                className="w-full py-2 text-xs font-semibold rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 cursor-pointer transition-colors"
              >
                {pendingImageSuggestionsCount > 0
                  ? `بررسی و اجازه دادن (${pendingImageSuggestionsCount})`
                  : "دریافت پیشنهاد عکس با اجازه من"}
              </button>
            </div>

            {/* Custom exact command */}
            <div className="space-y-2 pt-3 border-t border-white/[0.07]">
              <label className="block text-xs font-semibold text-slate-200">
                دستور دقیق حذف یا نگه‌داشتن
              </label>
              <form onSubmit={handleSubmitAi} className="space-y-2">
                <textarea
                  rows={3}
                  value={aiText}
                  onChange={(e) => setAiText(e.target.value)}
                  placeholder={modeConfig.aiPromptPlaceholder}
                  className="w-full p-2.5 text-xs leading-5 bg-[#231A15] border border-white/[0.09] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 resize-none"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !aiText.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold bg-white/[0.09] hover:bg-white/[0.15] text-slate-100 disabled:opacity-45 rounded-lg cursor-pointer"
                >
                  اجرای این دستور
                </button>
              </form>

              {aiError && (
                <div className="p-2.5 text-xs leading-5 text-red-200 bg-red-500/12 border border-red-500/30 rounded-lg">
                  {aiError}
                </div>
              )}
            </div>

            {/* Separate Proactive Conversational AI Co-Pilot */}
            <AiCoachCard
              projectName={projectName}
              duration={duration}
              aspectRatio={aspectRatio}
              channelMode={channelMode}
              segmentCount={segments.length}
              textCount={textOverlays.length}
              memeCount={memeCount}
              sfxCount={sfxCount}
              fxCount={fxCount}
              lastPrompt={aiHistory[0]?.prompt}
              activeStyleBridge={activeStyleBridge}
              onUseSuggestion={(prompt) => setAiText(prompt)}
            />

            {aiHistory.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-white/[0.07]">
                <h3 className="text-xs font-semibold text-slate-300">
                  آخرین ادیت‌های انجام‌شده
                </h3>
                <div className="space-y-2">
                  {aiHistory.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-[#161A22] border border-white/[0.06] space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate max-w-[180px] text-amber-300/90">
                          {item.prompt}
                        </span>
                        <span className="font-mono-num shrink-0">{item.timestamp}</span>
                      </div>
                      <p className="text-xs leading-5 text-slate-300">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "motion" && (
          <AiMotionGraphicsPanel
            duration={duration}
            channelMode={channelMode}
            segments={segments}
            offlineMode={offlineMode}
            captureKeyframes={captureKeyframes}
            onApplyPlan={(plan, mode) => onApplyMotionGraphics?.(plan, mode)}
            onChangeAspectRatio={(r) => onChangeAspectRatio?.(r)}
            onOpenExport={onOpenExport}
            onInsertProductImage={onInsertProductImage}
          />
        )}

        {activeTab === "shorts" && (
          <AiShortsPanel
            duration={duration}
            channelMode={channelMode}
            segments={segments}
            textOverlays={textOverlays}
            injectedHookText={injectedHookText}
            offlineMode={offlineMode}
            onClearInjectedHook={() => onClearInjectedHook?.()}
            candidates={shortsCandidates}
            onCandidatesChange={(next) => onShortsCandidatesChange?.(next)}
            onPreviewRange={(s, e) => onPreviewShortRange?.(s, e)}
            onTransferShortToTimeline={(c) => onTransferShortToTimeline?.(c)}
            onExportShort={(c) => onExportShort?.(c)}
            captureKeyframes={captureKeyframes}
          />
        )}

        {activeTab === "retention" && (
          <HookRetentionPanel
            projectName={projectName}
            duration={duration}
            channelMode={channelMode}
            segments={segments}
            textOverlays={textOverlays}
            report={retentionReport}
            onReportChange={(next) => onRetentionReportChange?.(next)}
            onSendHookToShorts={(hookText) => onSendHookToShorts?.(hookText)}
            onApplyIntroPlan={(plan) => onApplyIntroPlan?.(plan)}
            onAddBridgeToTimeline={(b) => onAddBridgeToTimeline?.(b)}
            onApplyDropFix={(d) => onApplyDropFix?.(d)}
            onJumpToTime={(t) => onSeekTo?.(t)}
            captureKeyframes={captureKeyframes}
          />
        )}

        {activeTab === "facecam" && (
          <FacecamPanel
            config={facecamConfig}
            facecamName={facecamName}
            isDemoFacecam={isDemoFacecam}
            onChange={onFacecamChange}
            onUploadFacecam={onUploadFacecam}
            onUseDemoFacecam={onUseDemoFacecam}
            onRemoveFacecam={onRemoveFacecam}
            onExtractAudio={onExtractAudio}
            onAddRecordedDub={onAddRecordedDub}
          />
        )}

        {activeTab === "subtitles" && (
          <div className="space-y-4">
            {/* Dedicated Text Studio */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                  <Type className="w-4 h-4 text-amber-400" />
                  استودیوی متن و استایل
                </h2>
                {editingText && (
                  <button
                    type="button"
                    onClick={() => onSelectText("")}
                    className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                  >
                    ساخت متن جدید
                  </button>
                )}
              </div>

              {/* Live preview of text style */}
              <div className="h-16 rounded-lg bg-[#0A0D12] border border-white/[0.1] flex items-center justify-center px-3 overflow-hidden">
                <span
                  style={{
                    fontFamily: editingText
                      ? editingText.fontFamily || FONT_FAMILY_PRESETS[0].cssFamily
                      : selectedTextFont,
                    opacity: editingText ? editingText.opacity ?? 1 : selectedTextOpacity,
                    textShadow:
                      (editingText ? editingText.shadowBlur ?? 10 : selectedTextShadowBlur) > 0
                        ? `0 2px ${editingText ? editingText.shadowBlur ?? 10 : selectedTextShadowBlur}px ${
                            editingText ? editingText.shadowColor || "rgba(0,0,0,0.85)" : selectedTextShadowColor
                          }`
                        : undefined,
                    color:
                      (editingText ? editingText.customColor : selectedTextColor) &&
                      !["comic_burst", "handwritten_tag", "callout", "meme_top", "breaking_news", "animated_bg"].includes(
                        editingText ? editingText.style : selectedTextStyle
                      )
                        ? editingText
                          ? editingText.customColor
                          : selectedTextColor
                        : undefined,
                    backgroundColor:
                      (editingText ? editingText.bgColor : selectedTextBgColor) ||
                      ((editingText ? editingText.customColor : selectedTextColor) &&
                      ["comic_burst", "handwritten_tag", "callout", "meme_top", "breaking_news"].includes(
                        editingText ? editingText.style : selectedTextStyle
                      )
                        ? editingText
                          ? editingText.customColor
                          : selectedTextColor
                        : undefined),
                  }}
                  className={`text-sm truncate max-w-full transition-all ${
                    TEXT_STYLE_PRESETS.find(
                      (s) => s.id === (editingText ? editingText.style : selectedTextStyle)
                    )?.previewClass || ""
                  }`}
                >
                  {(editingText ? editingText.text : customText) || "پیش‌نمایش متن شما"}
                </span>
              </div>

              <textarea
                rows={2}
                value={editingText ? editingText.text : customText}
                onChange={(e) => {
                  if (editingText) {
                    onUpdateText(editingText.id, { text: e.target.value });
                  } else {
                    setCustomText(e.target.value);
                  }
                }}
                placeholder="متن فارسی یا انگلیسی را بنویس..."
                className="w-full p-2.5 text-xs bg-[#231A15] border border-white/[0.1] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 resize-none"
              />

              {/* Font Family Selector (Persian + English) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">فونت فارسی و انگلیسی</span>
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={() =>
                        onToggleFavorite(
                          "fonts",
                          editingText ? editingText.fontFamily || FONT_FAMILY_PRESETS[0].cssFamily : selectedTextFont
                        )
                      }
                      className="text-amber-300 hover:text-amber-200 cursor-pointer"
                      title="افزودن فونت به علاقه‌مندی‌ها"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          favorites?.fonts.includes(
                            editingText ? editingText.fontFamily || FONT_FAMILY_PRESETS[0].cssFamily : selectedTextFont
                          )
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-400"
                        }`}
                      />
                    </button>
                  )}
                </div>
                <select
                  value={
                    editingText
                      ? editingText.fontFamily || FONT_FAMILY_PRESETS[0].cssFamily
                      : selectedTextFont
                  }
                  onChange={(e) => {
                    const f = e.target.value;
                    if (editingText) onUpdateText(editingText.id, { fontFamily: f });
                    else setSelectedTextFont(f);
                  }}
                  className="w-full px-2.5 py-2 text-xs bg-[#231A15] border border-white/[0.1] rounded-lg text-slate-100"
                >
                  <optgroup label="فونت‌های فارسی">
                    {FONT_FAMILY_PRESETS.filter((f) => f.lang === "fa").map((fp) => (
                      <option key={fp.id} value={fp.cssFamily}>
                        {fp.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="فونت‌های انگلیسی">
                    {FONT_FAMILY_PRESETS.filter((f) => f.lang === "en").map((fp) => (
                      <option key={fp.id} value={fp.cssFamily}>
                        {fp.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Visual 17-Style Picker Grid */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">انتخاب استایل متن</span>
                  <span className="text-amber-300">
                    {
                      TEXT_STYLE_PRESETS.find(
                        (s) => s.id === (editingText ? editingText.style : selectedTextStyle)
                      )?.name
                    }
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TEXT_STYLE_PRESETS.map((st) => {
                    const active =
                      (editingText ? editingText.style : selectedTextStyle) === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          if (editingText) {
                            onUpdateText(editingText.id, { style: st.id });
                          } else {
                            setSelectedTextStyle(st.id);
                          }
                        }}
                        className={`p-2 rounded-lg border text-center cursor-pointer transition-colors space-y-1 ${
                          active
                            ? "bg-amber-500/15 border-amber-500/70"
                            : "bg-[#231A15] border-white/[0.08] hover:border-white/25"
                        }`}
                      >
                        <div className="h-6 flex items-center justify-center overflow-hidden">
                          <span className={`text-[10px] truncate max-w-full ${st.previewClass}`}>
                            {st.name}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Swatches */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">رنگ اصلی</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingText) {
                        onUpdateText(editingText.id, { customColor: undefined });
                      } else {
                        setSelectedTextColor(undefined);
                      }
                    }}
                    className="text-[10px] text-slate-400 hover:text-amber-300 cursor-pointer"
                  >
                    پیش‌فرض استایل
                  </button>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  {TEXT_COLOR_SWATCHES.map((sw) => {
                    const activeColor = editingText
                      ? editingText.customColor
                      : selectedTextColor;
                    const active = activeColor === sw.hex;
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() => {
                          if (editingText) {
                            onUpdateText(editingText.id, { customColor: sw.hex });
                          } else {
                            setSelectedTextColor(sw.hex);
                          }
                        }}
                        style={{ backgroundColor: sw.hex }}
                        className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                          active
                            ? "ring-2 ring-white ring-offset-2 ring-offset-[#11141B] scale-110"
                            : "opacity-85 hover:opacity-100"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Position + Size */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { label: "بالا", y: 0.16 },
                    { label: "وسط", y: 0.5 },
                    { label: "پایین", y: 0.82 },
                  ] as const
                ).map((pos) => {
                  const curY = editingText ? editingText.y : selectedTextY;
                  const active = Math.abs(curY - pos.y) < 0.08;
                  return (
                    <button
                      key={pos.label}
                      type="button"
                      onClick={() => {
                        if (editingText) {
                          onUpdateText(editingText.id, { y: pos.y });
                        } else {
                          setSelectedTextY(pos.y);
                        }
                      }}
                      className={`py-1.5 text-[11px] font-medium rounded-md border cursor-pointer ${
                        active
                          ? "bg-amber-500/18 border-amber-500/60 text-amber-200"
                          : "bg-[#231A15] border-white/[0.08] text-slate-300"
                      }`}
                    >
                      {pos.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">اندازه متن</span>
                  <span className="font-mono-num text-amber-400">
                    {Math.round((editingText ? editingText.scale : selectedTextScale) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.6}
                  step={0.05}
                  value={editingText ? editingText.scale : selectedTextScale}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (editingText) {
                      onUpdateText(editingText.id, { scale: val });
                    } else {
                      setSelectedTextScale(val);
                    }
                  }}
                  className="w-full studio-slider"
                />
              </div>

              {/* Shadow, Stroke, Gradient, Opacity & Background */}
              <div className="p-2.5 rounded-lg bg-[#140F0D] border border-white/[0.08] space-y-2">
                <div className="text-[11px] font-semibold text-slate-200">
                  سایه، حاشیه، گرادیان و پس‌زمینه
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">ضخامت حاشیه</span>
                      <span className="font-mono-num text-amber-300">
                        {editingText ? editingText.strokeWidth ?? 0 : selectedTextStrokeWidth}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={editingText ? editingText.strokeWidth ?? 0 : selectedTextStrokeWidth}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (editingText) onUpdateText(editingText.id, { strokeWidth: v });
                        else setSelectedTextStrokeWidth(v);
                      }}
                      className="w-full studio-slider"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">محوی سایه</span>
                      <span className="font-mono-num text-amber-300">
                        {editingText ? editingText.shadowBlur ?? 10 : selectedTextShadowBlur}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={2}
                      value={editingText ? editingText.shadowBlur ?? 10 : selectedTextShadowBlur}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (editingText) onUpdateText(editingText.id, { shadowBlur: v });
                        else setSelectedTextShadowBlur(v);
                      }}
                      className="w-full studio-slider"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[10px]">
                  <label className="space-y-1">
                    <span className="block text-slate-400">رنگ حاشیه</span>
                    <input
                      type="color"
                      value={editingText ? editingText.strokeColor || "#000000" : selectedTextStrokeColor}
                      onChange={(e) => {
                        if (editingText) onUpdateText(editingText.id, { strokeColor: e.target.value });
                        else setSelectedTextStrokeColor(e.target.value);
                      }}
                      className="w-full h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-slate-400">رنگ سایه</span>
                    <input
                      type="color"
                      value={
                        (editingText ? editingText.shadowColor : selectedTextShadowColor)?.startsWith("#")
                          ? ((editingText ? editingText.shadowColor : selectedTextShadowColor) as string)
                          : "#000000"
                      }
                      onChange={(e) => {
                        if (editingText) onUpdateText(editingText.id, { shadowColor: e.target.value });
                        else setSelectedTextShadowColor(e.target.value);
                      }}
                      className="w-full h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block text-slate-400">گرادیان دوم</span>
                    <input
                      type="color"
                      value={editingText ? editingText.gradientTo || "#F43F5E" : selectedTextGradientTo}
                      onChange={(e) => {
                        if (editingText) onUpdateText(editingText.id, { gradientTo: e.target.value });
                        else setSelectedTextGradientTo(e.target.value);
                      }}
                      className="w-full h-6 rounded bg-transparent border border-white/15 cursor-pointer"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">شفافیت</span>
                      <span className="font-mono-num text-amber-300">
                        {Math.round((editingText ? editingText.opacity ?? 1 : selectedTextOpacity) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={editingText ? editingText.opacity ?? 1 : selectedTextOpacity}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (editingText) onUpdateText(editingText.id, { opacity: v });
                        else setSelectedTextOpacity(v);
                      }}
                      className="w-full studio-slider"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">سرعت انیمیشن</span>
                      <span className="font-mono-num text-amber-300">
                        {(editingText ? editingText.animSpeed ?? 1 : selectedTextAnimSpeed).toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={2.5}
                      step={0.1}
                      value={editingText ? editingText.animSpeed ?? 1 : selectedTextAnimSpeed}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (editingText) onUpdateText(editingText.id, { animSpeed: v });
                        else setSelectedTextAnimSpeed(v);
                      }}
                      className="w-full studio-slider"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-400">کادر پس‌زمینه دلخواه</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={editingText ? editingText.bgColor || "#0F172A" : selectedTextBgColor || "#0F172A"}
                      onChange={(e) => {
                        if (editingText) onUpdateText(editingText.id, { bgColor: e.target.value });
                        else setSelectedTextBgColor(e.target.value);
                      }}
                      className="w-8 h-5 rounded bg-transparent border border-white/15 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (editingText) onUpdateText(editingText.id, { bgColor: undefined });
                        else setSelectedTextBgColor("");
                      }}
                      className="px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300 hover:text-amber-300 cursor-pointer"
                    >
                      حذف کادر
                    </button>
                  </div>
                </div>
              </div>

              {/* Animation & Motion Path Controls */}
              <div className="space-y-2.5 p-2.5 rounded-lg bg-[#140F0D] border border-white/[0.08]">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-200">انیمیشن و مسیر حرکتی</span>
                  {editingText && onSeekTo && (
                    <button
                      type="button"
                      onClick={() => onSeekTo(editingText.start)}
                      className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                    >
                      رفتن به شروع
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="space-y-1">
                    <label className="block text-[10px] text-slate-400">ورود</label>
                    <select
                      value={editingText ? editingText.animIn ?? "pop" : selectedTextAnimIn}
                      onChange={(e) => {
                        const val = e.target.value as OverlayAnimationId;
                        if (editingText) onUpdateText(editingText.id, { animIn: val });
                        else setSelectedTextAnimIn(val);
                      }}
                      className="w-full px-2 py-1.5 text-[11px] bg-[#231A15] border border-white/[0.09] rounded-md text-slate-100"
                    >
                      {OVERLAY_ANIMATION_PRESETS.map((a) => (
                        <option key={a.id} value={a.id}>{a.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] text-slate-400">خروج</label>
                    <select
                      value={editingText ? editingText.animOut ?? "fade" : selectedTextAnimOut}
                      onChange={(e) => {
                        const val = e.target.value as OverlayAnimationId;
                        if (editingText) onUpdateText(editingText.id, { animOut: val });
                        else setSelectedTextAnimOut(val);
                      }}
                      className="w-full px-2 py-1.5 text-[11px] bg-[#231A15] border border-white/[0.09] rounded-md text-slate-100"
                    >
                      {OVERLAY_ANIMATION_PRESETS.map((a) => (
                        <option key={a.id} value={a.id}>{a.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">مدت</span>
                      <span className="font-mono-num text-amber-300">
                        {(editingText ? editingText.animDuration ?? 0.28 : selectedTextAnimDur).toFixed(2)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.12}
                      max={1.1}
                      step={0.04}
                      value={editingText ? editingText.animDuration ?? 0.28 : selectedTextAnimDur}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (editingText) onUpdateText(editingText.id, { animDuration: v });
                        else setSelectedTextAnimDur(v);
                      }}
                      className="w-full studio-slider"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">شدت</span>
                      <span className="font-mono-num text-amber-300">
                        {Math.round((editingText ? editingText.animIntensity ?? 1 : selectedTextAnimInt) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={1.8}
                      step={0.1}
                      value={editingText ? editingText.animIntensity ?? 1 : selectedTextAnimInt}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (editingText) onUpdateText(editingText.id, { animIntensity: v });
                        else setSelectedTextAnimInt(v);
                      }}
                      className="w-full studio-slider"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-400">چرخش ثابت</span>
                    <span className="font-mono-num text-slate-300">
                      {Math.round(editingText ? editingText.rotation ?? 0 : selectedTextRotation)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={1}
                    value={editingText ? editingText.rotation ?? 0 : selectedTextRotation}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (editingText) onUpdateText(editingText.id, { rotation: v });
                      else setSelectedTextRotation(v);
                    }}
                    className="w-full studio-slider"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] text-slate-400">مسیر حرکتی (کی‌فریم)</label>
                  <div className="grid grid-cols-2 gap-1">
                    {MOTION_PATH_PRESETS.map((mp) => {
                      const active = editingText
                        ? (editingText.motionKeyframes?.length || 0) === mp.keyframes.length &&
                          (mp.id === "none" ||
                            editingText.motionKeyframes?.[0]?.x === mp.keyframes[0]?.x)
                        : selectedTextPathId === mp.id;
                      return (
                        <button
                          key={mp.id}
                          type="button"
                          onClick={() => {
                            if (editingText) {
                              onUpdateText(editingText.id, {
                                motionKeyframes: mp.keyframes.length > 0 ? mp.keyframes : undefined,
                              });
                            } else {
                              setSelectedTextPathId(mp.id);
                            }
                          }}
                          className={`py-1 px-1.5 text-[10px] rounded-md border cursor-pointer truncate ${
                            active
                              ? "bg-amber-500/20 border-amber-500/60 text-amber-200"
                              : "bg-[#231A15] border-white/[0.07] text-slate-300"
                          }`}
                        >
                          {mp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {!editingText && (
                <button
                  type="button"
                  onClick={() => {
                    if (customText.trim()) {
                      const path = MOTION_PATH_PRESETS.find((p) => p.id === selectedTextPathId);
                      onAddText(customText.trim(), selectedTextStyle, {
                        customColor: selectedTextColor,
                        fontFamily: selectedTextFont,
                        shadowColor: selectedTextShadowColor,
                        shadowBlur: selectedTextShadowBlur,
                        strokeColor: selectedTextStrokeColor,
                        strokeWidth: selectedTextStrokeWidth,
                        bgColor: selectedTextBgColor || undefined,
                        gradientTo: selectedTextGradientTo,
                        animSpeed: selectedTextAnimSpeed,
                        opacity: selectedTextOpacity,
                        scale: selectedTextScale,
                        y: selectedTextY,
                        animIn: selectedTextAnimIn,
                        animOut: selectedTextAnimOut,
                        animDuration: selectedTextAnimDur,
                        animIntensity: selectedTextAnimInt,
                        rotation: selectedTextRotation,
                        motionKeyframes:
                          path && path.keyframes.length > 0 ? path.keyframes : undefined,
                      });
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0E0B0A] rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  افزودن این متن در زمان فعلی
                </button>
              )}

              {/* Ready Persian & English Text Templates */}
              <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
                <div className="text-[11px] font-medium text-slate-300">
                  جملات آماده فارسی و انگلیسی
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TEXT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setCustomText(tpl.text);
                        setSelectedTextStyle(tpl.style);
                        if (editingText) {
                          onUpdateText(editingText.id, {
                            text: tpl.text,
                            style: tpl.style,
                          });
                        } else {
                          onAddText(tpl.text, tpl.style, {
                            customColor: selectedTextColor,
                            scale: selectedTextScale,
                            y: selectedTextY,
                          });
                        }
                      }}
                      className="px-2 py-1.5 text-[11px] font-medium rounded-md bg-[#231A15] hover:bg-white/[0.09] border border-white/[0.07] text-slate-200 cursor-pointer truncate"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active text overlays list for easy restyling */}
              {textOverlays.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
                  <div className="text-[11px] font-medium text-slate-300">
                    متن‌های روی ویدیو ({textOverlays.length}) — برای تغییر استایل کلیک کن
                  </div>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {textOverlays.map((ov) => {
                      const active = selectedTextId === ov.id;
                      const stName =
                        TEXT_STYLE_PRESETS.find((s) => s.id === ov.style)?.name || ov.style;
                      return (
                        <div
                          key={ov.id}
                          onClick={() => onSelectText(ov.id)}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border cursor-pointer text-[11px] ${
                            active
                              ? "bg-amber-500/15 border-amber-500/60 text-amber-100"
                              : "bg-[#231A15] border-white/[0.07] text-slate-300 hover:border-white/20"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium">{ov.text}</div>
                            <div className="text-[10px] text-slate-400">
                              <span className="font-mono-num">
                                {formatCompactClock(ov.start)}
                              </span>{" "}
                              · {stName}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteText(ov.id);
                            }}
                            className="p-1 text-slate-400 hover:text-red-300 shrink-0 cursor-pointer"
                            title="حذف متن"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* AI Subtitles & SRT Section */}
            <div className="space-y-3 pt-4 border-t border-white/[0.08]">
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-100">
                  زیرنویس هوشمند فارسی / SRT
                </h3>
                <p className="text-[11px] leading-5 text-slate-400">
                  {isLongVideo
                    ? "برای ویدیوهای بالای ۱۰ دقیقه، فایل SRT وارد کنید یا موضوع ویدیو را بنویسید."
                    : "صدای ویدیو به زیرنویس فارسی تبدیل می‌شود، یا فایل SRT وارد کنید."}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {TEXT_STYLE_PRESETS.slice(0, 4).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSubStyle(st.id)}
                    className={`py-1.5 px-2 text-[11px] font-medium rounded-lg border cursor-pointer truncate ${
                      subStyle === st.id
                        ? "bg-sky-500/15 border-sky-400/50 text-sky-200"
                        : "bg-[#231A15] border-white/[0.07] text-slate-300"
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>

              {(isDemoMode || isLongVideo) && (
                <textarea
                  rows={2}
                  value={subTopic}
                  onChange={(e) => setSubTopic(e.target.value)}
                  placeholder="موضوع ویدیو برای ساخت تیتر و زیرنویس فارسی..."
                  className="w-full p-2 text-xs bg-[#231A15] border border-white/[0.08] rounded-lg text-slate-100 resize-none"
                />
              )}

              <button
                type="button"
                disabled={subLoading}
                onClick={() => onGenerateAiSubtitles(subStyle, subTopic)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 disabled:opacity-50 rounded-lg cursor-pointer min-h-[40px]"
              >
                {subLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    در حال ساخت زیرنویس...
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    ساخت زیرنویس هوشمند فارسی
                  </>
                )}
              </button>

              {subError && (
                <div className="p-2.5 text-xs text-red-200 bg-red-500/12 border border-red-500/30 rounded-lg">
                  {subError}
                </div>
              )}

              <input
                ref={srtInputRef}
                type="file"
                accept=".srt,text/plain"
                className="hidden"
                onChange={handleSrtUpload}
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => srtInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium bg-[#231A15] border border-white/[0.08] text-slate-200 rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  ورود SRT
                </button>
                <button
                  type="button"
                  disabled={subtitlesCount === 0}
                  onClick={onExportSrt}
                  className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium bg-[#231A15] border border-white/[0.08] text-slate-200 disabled:opacity-40 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  دانلود SRT
                </button>
              </div>
              {subtitlesCount > 0 && (
                <button
                  type="button"
                  onClick={onClearSubtitles}
                  className="w-full py-1.5 text-[11px] text-slate-400 hover:text-red-300 cursor-pointer"
                >
                  پاک کردن همه متن‌ها ({subtitlesCount})
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === "tools" && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#140F0D]">
              {(
                [
                  { id: "presets", label: "سبک‌ها" },
                  { id: "pro", label: "حرفه‌ای" },
                  { id: "aevfx", label: "جلوه‌های AE" },
                  { id: "fx", label: "افکت/نور" },
                  { id: "speed", label: "سرعت" },
                  { id: "track", label: "ردیابی" },
                  { id: "sfx", label: "صداها" },
                  { id: "meme", label: "میم/گیف" },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setToolSubTab(sub.id)}
                  className={`py-2 px-1 text-[10px] font-medium rounded-md cursor-pointer transition-colors truncate ${
                    toolSubTab === sub.id
                      ? "bg-amber-500 text-[#0E0B0A] font-semibold"
                      : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {toolSubTab === "presets" && onApplyStylePreset && (
              <CreativePresetsPanel
                hasActiveSegment={Boolean(activeSegment)}
                activeSegmentLabel={activeSegment?.label}
                onPreviewSfx={(id) => onPreviewSfx(id, sfxVolume, 1)}
                onApplyPreset={onApplyStylePreset}
              />
            )}

            {toolSubTab === "aevfx" && onAddAevfx && onUpdateAevfx && onDeleteAevfx && onDuplicateAevfx && onApplyAevfxPreset && (
              <AevfxPanel
                aevfxClips={aevfxClips}
                activeSegment={activeSegment}
                sourceTime={currentTime}
                duration={duration}
                onAddClip={onAddAevfx}
                onUpdateClip={onUpdateAevfx}
                onDeleteClip={onDeleteAevfx}
                onDuplicateClip={onDuplicateAevfx}
                onApplyPreset={onApplyAevfxPreset}
                onPreviewClipChange={onPreviewAevfxChange}
                onUpdateSegment={onUpdateSegment}
              />
            )}

            {toolSubTab === "pro" && (
              <ProToolsPanel
                selectedSegment={activeSegment ?? undefined}
                selectedAudioClip={selectedAudioClip}
                currentTime={currentTime}
                hasRealVideo={hasRealVideo}
                onUpdateSegment={onUpdateSegment}
                onUpdateAudioClip={onUpdateAudioClip}
                onDuplicateSegment={(id) => onDuplicateSegment?.(id)}
                onReplaceSegmentMedia={(id) => onReplaceSegmentMedia?.(id)}
                onFreezeFrameSegment={(id, at) => onFreezeFrameSegment?.(id, at)}
                onToggleReverseSegment={(id) => onToggleReverseSegment?.(id)}
                onRippleDeleteSegment={(id) => onRippleDeleteSegment?.(id)}
                onSplitAtPlayhead={() => onSplitAtPlayhead?.()}
                onExtractAudioFromVideo={() => onExtractAudioFromVideo?.()}
              />
            )}

            {toolSubTab === "fx" && (
              <div className="space-y-4">
                {activeSegment && (
                  <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                    <span className="truncate max-w-[165px] text-amber-300">
                      {activeSegment.label}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num">
                        {formatCompactClock(activeSegment.start)}
                      </span>
                      {onSeekTo && (
                        <button
                          type="button"
                          onClick={() => onSeekTo(activeSegment.start)}
                          className="text-[10px] text-sky-300 hover:underline cursor-pointer"
                        >
                          پیش‌نمایش
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-200">فیلتر رنگ</h3>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyFilterAll(activeSegment?.filter || "cinematic")
                      }
                      className="text-[11px] text-amber-400 hover:underline cursor-pointer"
                    >
                      اعمال به همه
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {FILTER_PRESETS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onApplyFilter(f.id)}
                        className={`p-1.5 rounded-lg border cursor-pointer ${
                          activeSegment?.filter === f.id
                            ? "border-amber-500 bg-amber-500/12"
                            : "border-white/[0.07] bg-[#231A15]"
                        }`}
                      >
                        <div className={`w-full h-8 rounded bg-gradient-to-br ${f.swatch}`} />
                        <div className="text-[10px] text-slate-200 mt-1 truncate">
                          {f.name}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-200">افکت‌های تصویری</h3>
                    {activeSegment && activeSegment.effect !== "none" && onAddFxClip && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddFxClip(activeSegment.effect, activeSegment.effectIntensity ?? 1)
                        }
                        className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                      >
                        + افزودن به لایه FX
                      </button>
                    )}
                  </div>

                  {activeSegment && (
                    <div className="space-y-1 p-2 rounded-lg bg-[#140F0D] border border-white/[0.07]">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">شدت افکت</span>
                        <span className="font-mono-num text-amber-400">
                          {Math.round((activeSegment.effectIntensity ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={1.5}
                        step={0.05}
                        value={activeSegment.effectIntensity ?? 1}
                        onChange={(e) =>
                          onUpdateSegment(activeSegment.id, {
                            effectIntensity: Number(e.target.value),
                          })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    {EFFECT_PRESETS.map((ef) => (
                      <button
                        key={ef.id}
                        type="button"
                        title={ef.desc}
                        onClick={() => {
                          onApplyEffect(ef.id);
                          if (activeSegment && onSeekTo && ef.id !== "none") {
                            onSeekTo(activeSegment.start + 0.15);
                          }
                        }}
                        className={`py-2 px-2 text-right rounded-lg border cursor-pointer transition-colors ${
                          activeSegment?.effect === ef.id
                            ? "border-amber-500 bg-amber-500/15 text-amber-200"
                            : "border-white/[0.07] bg-[#231A15] text-slate-200 hover:border-white/20"
                        }`}
                      >
                        <div className="text-[11px] font-medium truncate">{ef.name}</div>
                        <div className="text-[9px] text-slate-500 truncate">{ef.mobileCost || "سبک"}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-200">
                      ترنزیشن ورود ({TRANSITION_PRESETS.length})
                    </h3>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={() => setTransitionFavOnly((v) => !v)}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] rounded cursor-pointer ${
                          transitionFavOnly
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-white/[0.05] text-slate-400"
                        }`}
                      >
                        <Star className={`w-3 h-3 ${transitionFavOnly ? "fill-amber-400" : ""}`} />
                        محبوب
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={transitionSearch}
                      onChange={(e) => setTransitionSearch(e.target.value)}
                      placeholder="جستجوی ترنزیشن..."
                      className="w-full pr-8 pl-2.5 py-1.5 text-[11px] bg-[#140F0D] border border-white/[0.09] rounded-md text-slate-100 placeholder:text-slate-500"
                    />
                  </div>
                  {activeSegment && activeSegment.transition !== "cut" && (
                    <div className="space-y-1 p-2 rounded-lg bg-[#140F0D] border border-white/[0.07]">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">مدت ترنزیشن</span>
                        <span className="font-mono-num text-amber-400">
                          {(activeSegment.transitionDuration ?? 0.42).toFixed(2)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={1.2}
                        step={0.05}
                        value={activeSegment.transitionDuration ?? 0.42}
                        onChange={(e) =>
                          onUpdateSegment(activeSegment.id, {
                            transitionDuration: Number(e.target.value),
                          })
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    {TRANSITION_PRESETS.filter((tr) => {
                      const q = transitionSearch.trim().toLowerCase();
                      if (transitionFavOnly && !favorites?.transitions.includes(tr.id)) return false;
                      if (q && !tr.name.toLowerCase().includes(q) && !tr.id.toLowerCase().includes(q)) return false;
                      return true;
                    }).map((tr) => {
                      const isFav = Boolean(favorites?.transitions.includes(tr.id));
                      return (
                        <div key={tr.id} className="relative group">
                          <button
                            type="button"
                            onClick={() => {
                              onApplyTransition(tr.id);
                              if (activeSegment && onSeekTo && tr.id !== "cut") {
                                onSeekTo(activeSegment.start + 0.05);
                              }
                            }}
                            className={`w-full inline-flex items-center justify-center gap-1 py-2 pl-6 pr-1.5 text-[11px] rounded-lg border cursor-pointer truncate ${
                              activeSegment?.transition === tr.id
                                ? "border-amber-500 bg-amber-500/15 text-amber-200"
                                : "border-white/[0.07] bg-[#231A15] text-slate-200 hover:border-white/20"
                            }`}
                          >
                            <Film className="w-3 h-3 shrink-0" />
                            <span className="truncate">{tr.name}</span>
                          </button>
                          {onToggleFavorite && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite("transitions", tr.id);
                              }}
                              aria-label="نشان‌کردن ترنزیشن"
                              className="p-1 absolute left-0.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-amber-300 cursor-pointer"
                            >
                              <Star className={`w-3 h-3 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Animated Overlays, Arrows, Highlights, Goal FX, Smoke, Lightning, Explosion, Particles */}
                {onAddAnimatedOverlay && (
                  <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-slate-200">
                        افکت‌های گل، فلش و پوشش‌های متحرک
                      </h3>
                    </div>

                    {onTriggerGoalFx && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onTriggerGoalFx("our")}
                          className="inline-flex items-center justify-center gap-1 py-2 px-2 text-[11px] font-bold rounded-lg bg-gradient-to-r from-amber-500/25 to-emerald-500/20 border border-amber-400/50 text-amber-200 hover:brightness-110 cursor-pointer"
                        >
                          <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          گل تیم ما!
                        </button>
                        <button
                          type="button"
                          onClick={() => onTriggerGoalFx("opponent")}
                          className="inline-flex items-center justify-center gap-1 py-2 px-2 text-[11px] font-bold rounded-lg bg-red-500/20 border border-red-400/50 text-red-200 hover:brightness-110 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-red-300 shrink-0" />
                          گل حریف!
                        </button>
                      </div>
                    )}

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={overlaySearch}
                        onChange={(e) => setOverlaySearch(e.target.value)}
                        placeholder="جستجوی پوشش متحرک..."
                        className="w-full pr-8 pl-2.5 py-1.5 text-[11px] bg-[#140F0D] border border-white/[0.09] rounded-md text-slate-100 placeholder:text-slate-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(["all", "fav", "فوتبال و گیم", "اکشن", "طنز", "راهنما", "محیطی"] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setOverlayCat(cat)}
                          className={`px-1.5 py-0.5 text-[10px] rounded cursor-pointer ${
                            overlayCat === cat
                              ? "bg-amber-500 text-[#0E0B0A] font-semibold"
                              : "bg-[#231A15] text-slate-300"
                          }`}
                        >
                          {cat === "all" ? "همه" : cat === "fav" ? "★ محبوب" : cat}
                        </button>
                      ))}
                    </div>

                    {selectedOverlay && onUpdateOverlay && (
                      <div className="p-2.5 rounded-lg bg-[#140F0D] border border-amber-500/40 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-amber-300 truncate">
                            {selectedOverlay.label}
                          </span>
                          {onDeleteOverlay && (
                            <button
                              type="button"
                              onClick={() => onDeleteOverlay(selectedOverlay.id)}
                              className="p-1 text-red-400 hover:bg-red-500/15 rounded cursor-pointer"
                              title="حذف پوشش"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-slate-400">شدت</span>
                              <span className="font-mono-num text-amber-300">
                                {Math.round(selectedOverlay.intensity * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              data-testid="overlay-intensity-slider"
                              min={0.2}
                              max={1.5}
                              step={0.05}
                              value={selectedOverlay.intensity}
                              onChange={(e) =>
                                onUpdateOverlay(selectedOverlay.id, {
                                  intensity: Number(e.target.value),
                                })
                              }
                              className="w-full studio-slider"
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-slate-400">سرعت</span>
                              <span className="font-mono-num text-cyan-300">
                                {(selectedOverlay.speed ?? 1).toFixed(2)}x
                              </span>
                            </div>
                            <input
                              type="range"
                              data-testid="overlay-speed-slider"
                              min={0.25}
                              max={3.0}
                              step={0.05}
                              value={selectedOverlay.speed ?? 1}
                              onChange={(e) =>
                                onUpdateOverlay(selectedOverlay.id, {
                                  speed: Number(e.target.value),
                                })
                              }
                              className="w-full studio-slider"
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-slate-400">اندازه</span>
                              <span className="font-mono-num text-amber-300">
                                {Math.round((selectedOverlay.scale ?? 1) * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.4}
                              max={2.0}
                              step={0.05}
                              value={selectedOverlay.scale ?? 1}
                              onChange={(e) =>
                                onUpdateOverlay(selectedOverlay.id, {
                                  scale: Number(e.target.value),
                                })
                              }
                              className="w-full studio-slider"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-slate-400">افقی X</span>
                              <span className="font-mono-num text-slate-300">
                                {Math.round((selectedOverlay.x ?? 0.5) * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.1}
                              max={0.9}
                              step={0.02}
                              value={selectedOverlay.x ?? 0.5}
                              onChange={(e) =>
                                onUpdateOverlay(selectedOverlay.id, {
                                  x: Number(e.target.value),
                                  targetX: Number(e.target.value),
                                })
                              }
                              className="w-full studio-slider"
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-slate-400">عمودی Y</span>
                              <span className="font-mono-num text-slate-300">
                                {Math.round((selectedOverlay.y ?? 0.45) * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.1}
                              max={0.9}
                              step={0.02}
                              value={selectedOverlay.y ?? 0.45}
                              onChange={(e) =>
                                onUpdateOverlay(selectedOverlay.id, {
                                  y: Number(e.target.value),
                                  targetY: Number(e.target.value),
                                })
                              }
                              className="w-full studio-slider"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-slate-400">زاویه / چرخش</span>
                            <span className="font-mono-num text-slate-300">
                              {Math.round(selectedOverlay.rotation ?? -135)}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={5}
                            value={selectedOverlay.rotation ?? -135}
                            onChange={(e) =>
                              onUpdateOverlay(selectedOverlay.id, {
                                rotation: Number(e.target.value),
                              })
                            }
                            className="w-full studio-slider"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-1.5">
                      {ANIMATED_OVERLAY_PRESETS.filter((ov) => {
                        const q = overlaySearch.trim().toLowerCase();
                        if (overlayCat === "fav" && !favorites?.overlays.includes(ov.id)) return false;
                        if (overlayCat !== "all" && overlayCat !== "fav" && ov.category !== overlayCat) return false;
                        if (q && !ov.name.toLowerCase().includes(q) && !ov.desc.toLowerCase().includes(q)) return false;
                        return true;
                      }).map((ov) => {
                        const isFav = Boolean(favorites?.overlays.includes(ov.id));
                        return (
                          <div key={ov.id} className="relative">
                            <button
                              type="button"
                              title={ov.desc}
                              onClick={() =>
                                onAddAnimatedOverlay(ov.id, {
                                  color: ov.defaultColor,
                                  label: ov.name,
                                })
                              }
                              className="w-full p-2 rounded-lg bg-[#231A15] hover:border-amber-500/50 border border-white/[0.07] text-right cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-1 pl-4">
                                <span className="text-[11px] font-medium text-slate-100 truncate">
                                  {ov.name}
                                </span>
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: ov.defaultColor }}
                                />
                              </div>
                              <div className="text-[9px] text-slate-500 truncate mt-0.5">
                                {ov.category} · {ov.mobileCost}
                              </div>
                            </button>
                            {onToggleFavorite && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFavorite("overlays", ov.id);
                                }}
                                aria-label="نشان‌کردن پوشش"
                                className="p-1 absolute left-0.5 top-1 text-slate-500 hover:text-amber-300 cursor-pointer"
                              >
                                <Star className={`w-3 h-3 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {toolSubTab === "track" && (
              <div className="space-y-3">
                {activeSegment ? (
                  <>
                    <div className="text-xs text-slate-400 flex items-center justify-between">
                      <span className="truncate max-w-[180px] text-sky-300 font-medium">
                        {activeSegment.label}
                      </span>
                      <span className="font-mono-num">
                        {formatCompactClock(activeSegment.start)}–{formatCompactClock(activeSegment.end)}
                      </span>
                    </div>
                    <CameraTrackPanel
                      segment={activeSegment}
                      videoEl={videoEl}
                      isDemoMode={isDemoMode}
                      channelMode={channelMode}
                      onUpdateSegment={onUpdateSegment}
                      onSeekTo={onSeekTo}
                    />
                  </>
                ) : (
                  <div className="py-8 px-4 text-center text-xs text-slate-400 bg-[#140F0D] rounded-lg border border-dashed border-white/[0.1]">
                    اول یک بخش از ویدیو را انتخاب کن تا ردیابی دوربین را تنظیم کنی.
                  </div>
                )}
              </div>
            )}

            {toolSubTab === "speed" && (
              <div className="space-y-3">
                {activeSegment ? (
                  <>
                    <div className="text-xs text-slate-400 flex items-center justify-between">
                      <span className="truncate max-w-[180px] text-amber-300 font-medium">
                        {activeSegment.label}
                      </span>
                      <span className="font-mono-num">
                        {formatCompactClock(activeSegment.start)}–{formatCompactClock(activeSegment.end)}
                      </span>
                    </div>
                    <SpeedRampEditor
                      segment={activeSegment}
                      onUpdateSegment={onUpdateSegment}
                      onApplyToAll={onApplySpeedRampAll}
                    />
                  </>
                ) : (
                  <div className="py-8 px-4 text-center text-xs text-slate-400 bg-[#140F0D] rounded-lg border border-dashed border-white/[0.1]">
                    اول یک بخش از ویدیو را انتخاب کن تا سرعت تدریجی (Speed Ramp) آن را تنظیم کنی.
                  </div>
                )}
              </div>
            )}

            {toolSubTab === "sfx" && (
              <div className="space-y-3">
                {/* Global preview/add controls */}
                <div className="p-2.5 rounded-lg bg-[#140F0D] border border-white/[0.08] space-y-2">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-400">بلندی صدا</span>
                        <span className="font-mono-num text-amber-300">
                          {Math.round(sfxVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={1.2}
                        step={0.05}
                        value={sfxVolume}
                        onChange={(e) => setSfxVolume(Number(e.target.value))}
                        className="w-full studio-slider"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-slate-400">مدت</span>
                        <span className="font-mono-num text-amber-300">
                          {sfxDurationScale.toFixed(1)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2.0}
                        step={0.1}
                        value={sfxDurationScale}
                        onChange={(e) => setSfxDurationScale(Number(e.target.value))}
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>

                  {onUploadCustomSfx && (
                    <>
                      <input
                        ref={customSfxInputRef}
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onUploadCustomSfx(file);
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => customSfxInputRef.current?.click()}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-medium bg-[#231A15] hover:bg-white/[0.08] border border-dashed border-amber-500/40 text-amber-200 rounded-lg cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        آپلود افکت صوتی سفارشی (MP3/WAV)
                      </button>
                    </>
                  )}
                  {onOpenSfxCreator && (
                    <button
                      type="button"
                      onClick={onOpenSfxCreator}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold bg-amber-500/18 hover:bg-amber-500/28 border border-amber-500/40 text-amber-200 rounded-lg cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      ساخت افکت صوتی جدید (استودیو سینت)
                    </button>
                  )}
                </div>

                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={sfxSearch}
                    onChange={(e) => setSfxSearch(e.target.value)}
                    placeholder="جستجوی افکت صوتی..."
                    className="w-full pr-8 pl-2.5 py-1.5 text-[11px] bg-[#140F0D] border border-white/[0.09] rounded-md text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                {/* Category Filter */}
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: "all", label: "همه" },
                      { id: "fav", label: "★ محبوب" },
                      { id: "فوتبال و گیم", label: "فوتبال و گیم" },
                      { id: "سینمایی", label: "سینمایی" },
                      { id: "تأکید", label: "بیس و ضربه" },
                      { id: "ترنزیشن", label: "ووش و گلیچ" },
                      { id: "طنز", label: "طنز" },
                      { id: "هیجان", label: "تشویق" },
                      { id: "طبیعی و محیطی", label: "طبیعی/باران" },
                      { id: "حیوانات", label: "حیوانات" },
                      { id: "ماشین", label: "ماشین" },
                      { id: "تایپ", label: "تایپ" },
                      { id: "گیم اور", label: "گیم اور" },
                      { id: "صحبت", label: "صحبت" },
                      { id: "سفارشی", label: "سفارشی" },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSfxFilter(cat.id)}
                      className={`px-2 py-1 text-[10px] font-medium rounded-md cursor-pointer ${
                        sfxFilter === cat.id
                          ? "bg-amber-500 text-[#0E0B0A] font-semibold"
                          : "bg-[#231A15] text-slate-300 hover:bg-white/[0.08]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Saved Custom Synthesized SFX */}
                {(sfxFilter === "all" || sfxFilter === "سفارشی") && customSynthSfxList.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-cyan-300">
                      افکت‌های ساخته‌شده من ({customSynthSfxList.length})
                    </div>
                    {customSynthSfxList.map((spec) => (
                      <div
                        key={spec.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#231A15] border border-cyan-500/25"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-100 truncate">
                            {spec.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {spec.waveform} · {spec.duration.toFixed(2)}s
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPreviewSfx("synth", sfxVolume, 1, undefined, spec)}
                            className="p-1.5 text-slate-200 hover:text-cyan-300 bg-white/[0.06] rounded-md cursor-pointer"
                            title="شنیدن"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAddSfx("synth", spec.name, { volume: sfxVolume, synthSpec: spec })
                            }
                            className="px-2 py-1.5 text-[11px] font-semibold bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 rounded-md cursor-pointer"
                          >
                            افزودن
                          </button>
                          {onDeleteSynthSfx && (
                            <button
                              type="button"
                              onClick={() => onDeleteSynthSfx(spec.id)}
                              className="p-1.5 text-slate-400 hover:text-red-300 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Custom SFX Assets */}
                {(sfxFilter === "all" || sfxFilter === "سفارشی") && customSfxAssets.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-amber-300">
                      صداهای سفارشی من ({customSfxAssets.length})
                    </div>
                    {customSfxAssets.map((asset) => (
                      <div
                        key={asset.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#231A15] border border-amber-500/25"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-100 truncate">
                            {asset.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {asset.duration.toFixed(1)}s
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewSfx("custom", sfxVolume, 1, asset.objectUrl)
                            }
                            className="p-1.5 text-slate-200 hover:text-amber-400 bg-white/[0.06] rounded-md cursor-pointer"
                            title="شنیدن"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                          {onAddCustomSfxEvent && (
                            <button
                              type="button"
                              onClick={() => onAddCustomSfxEvent(asset, sfxVolume)}
                              className="px-2 py-1.5 text-[11px] font-semibold bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 rounded-md cursor-pointer"
                            >
                              افزودن
                            </button>
                          )}
                          {onDeleteCustomSfx && (
                            <button
                              type="button"
                              onClick={() => onDeleteCustomSfx(asset.id)}
                              className="p-1.5 text-slate-400 hover:text-red-300 cursor-pointer"
                              title="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Built-in Procedural SFX */}
                {sfxFilter !== "سفارشی" && (
                  <div className="space-y-1.5">
                    {SFX_PRESETS.filter((s) => {
                      const q = sfxSearch.trim().toLowerCase();
                      if (sfxFilter === "fav" && !favorites?.sfx.includes(s.id)) return false;
                      if (sfxFilter !== "all" && sfxFilter !== "fav" && s.category !== sfxFilter) return false;
                      if (q && !s.name.toLowerCase().includes(q) && !s.category.toLowerCase().includes(q) && !s.id.toLowerCase().includes(q)) return false;
                      return true;
                    }).map((sfx) => {
                      const isFav = Boolean(favorites?.sfx.includes(sfx.id));
                      return (
                        <div
                          key={sfx.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#231A15] border border-white/[0.07]"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              {sfx.name}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {sfx.category} ·{" "}
                              <span className="font-mono-num">
                                {(sfx.duration * sfxDurationScale).toFixed(1)}s
                              </span>
                              {sfx.note ? ` · ${sfx.note}` : ""}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {onToggleFavorite && (
                              <button
                                type="button"
                                onClick={() => onToggleFavorite("sfx", sfx.id)}
                                aria-label="نشان‌کردن صدا"
                                className="p-1 text-slate-500 hover:text-amber-300 cursor-pointer"
                              >
                                <Star className={`w-3.5 h-3.5 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewSfx(sfx.id, sfxVolume, sfxDurationScale)
                              }
                              className="p-2 text-slate-300 hover:text-amber-400 bg-white/[0.06] rounded-md cursor-pointer"
                              title="شنیدن صدا"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onAddSfx(sfx.id, sfx.name, {
                                  volume: sfxVolume,
                                  durationScale: sfxDurationScale,
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 rounded-md cursor-pointer"
                            >
                              افزودن
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {sfxFilter === "سفارشی" && customSfxAssets.length === 0 && customSynthSfxList.length === 0 && (
                  <div className="py-6 text-center text-xs text-slate-400 bg-[#140F0D] rounded-lg border border-dashed border-white/[0.1]">
                    هنوز افکت صوتی سفارشی آپلود یا ساخته نشده است.
                  </div>
                )}
              </div>
            )}

            {toolSubTab === "meme" && (
              <div className="space-y-4">
                {onAddChromaOverlay && (
                  <button
                    type="button"
                    data-testid="sidebar-add-chroma-btn"
                    onClick={onAddChromaOverlay}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/40 text-xs font-bold text-emerald-200 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    افزودن ویدیو / تصویر پرده سبز (کروماکی)
                  </button>
                )}

                {/* Selected Meme Animation, Crop & Keyframes */}
                {selectedMeme && onUpdateMeme && (
                  <div className="p-2.5 rounded-lg bg-[#140F0D] border border-violet-500/40 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-violet-300 truncate">
                        تنظیمات و انیمیشن: {selectedMeme.caption || "استیکر/میم انتخاب‌شده"}
                      </span>
                      {onSeekTo && (
                        <button
                          type="button"
                          onClick={() => onSeekTo(selectedMeme.start)}
                          className="text-[10px] text-amber-300 hover:underline cursor-pointer"
                        >
                          پیش‌نمایش
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={selectedMeme.animation || "pop"}
                        onChange={(e) =>
                          onUpdateMeme(selectedMeme.id, {
                            animation: e.target.value as OverlayAnimationId,
                          })
                        }
                        className="w-full px-2 py-1.5 text-[11px] bg-[#231A15] border border-white/[0.08] rounded-md text-slate-100"
                      >
                        {OVERLAY_ANIMATION_PRESETS.map((a) => (
                          <option key={a.id} value={a.id}>{a.label}</option>
                        ))}
                      </select>
                      <select
                        value={selectedMeme.animOut || "fade"}
                        onChange={(e) =>
                          onUpdateMeme(selectedMeme.id, {
                            animOut: e.target.value as OverlayAnimationId,
                          })
                        }
                        className="w-full px-2 py-1.5 text-[11px] bg-[#231A15] border border-white/[0.08] rounded-md text-slate-100"
                      >
                        {OVERLAY_ANIMATION_PRESETS.map((a) => (
                          <option key={a.id} value={a.id}>{a.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-400 block">برش و مقیاس کادر تصویر</span>
                      <div className="flex flex-wrap gap-1">
                        {CROP_RATIO_PRESETS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              onUpdateMeme(selectedMeme.id, {
                                cropAspect: c.id,
                                crop: computeCenteredCropForAspect(16, 9, c.id as CropRatioId),
                              })
                            }
                            className={`px-2 py-1 rounded text-[10px] font-mono-num cursor-pointer transition-colors ${
                              (selectedMeme.cropAspect || "free") === c.id
                                ? "bg-violet-500 text-white font-bold"
                                : "bg-[#231A15] text-slate-300 hover:bg-white/[0.1]"
                            }`}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-400">مدت</span>
                          <span className="font-mono-num text-amber-300">
                            {(selectedMeme.animDuration ?? 0.28).toFixed(2)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.12}
                          max={1.1}
                          step={0.04}
                          value={selectedMeme.animDuration ?? 0.28}
                          onChange={(e) =>
                            onUpdateMeme(selectedMeme.id, {
                              animDuration: Number(e.target.value),
                            })
                          }
                          className="w-full studio-slider"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-400">چرخش</span>
                          <span className="font-mono-num text-slate-300">
                            {Math.round(selectedMeme.rotation ?? 0)}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-45}
                          max={45}
                          step={1}
                          value={selectedMeme.rotation ?? 0}
                          onChange={(e) =>
                            onUpdateMeme(selectedMeme.id, {
                              rotation: Number(e.target.value),
                            })
                          }
                          className="w-full studio-slider"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {MOTION_PATH_PRESETS.map((mp) => (
                        <button
                          key={mp.id}
                          type="button"
                          onClick={() =>
                            onUpdateMeme(selectedMeme.id, {
                              motionKeyframes: mp.keyframes.length > 0 ? mp.keyframes : undefined,
                            })
                          }
                          className="py-1 px-1.5 text-[10px] rounded-md border border-white/[0.08] bg-[#231A15] hover:border-violet-400/60 text-slate-200 cursor-pointer truncate"
                        >
                          {mp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {/* Photo Vault for Host, Friend & Topic images */}
                <div className="space-y-2.5 p-3 rounded-lg bg-[#140F0D] border border-white/[0.08]">
                  <div className="space-y-0.5">
                    <h3 className="text-xs font-bold text-slate-100">
                      عکس من و رفیقم و تصاویر پروژه
                    </h3>
                    <p className="text-[11px] leading-5 text-slate-400">
                      عکس‌های خودتون رو آپلود کنید تا مستقیم روی ویدیو بذارید یا در پیشنهادهای هوشمند استفاده بشه.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(["host", "friend", "topic"] as PhotoAssetRole[]).map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => onUploadPhotoAsset(role)}
                        className="inline-flex flex-col items-center justify-center gap-1 py-2 px-1 text-[10px] font-medium bg-[#231A15] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 rounded-lg cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        <span className="truncate">{ROLE_LABELS[role]}</span>
                      </button>
                    ))}
                  </div>

                  {photoAssets.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {photoAssets.map((asset) => (
                        <div
                          key={asset.id}
                          className="relative group rounded-lg overflow-hidden bg-[#231A15] border border-white/[0.08]"
                        >
                          <button
                            type="button"
                            onClick={() => onInsertPhotoAsset(asset)}
                            className="w-full text-right cursor-pointer"
                            title="افزودن روی ویدیو در زمان فعلی"
                          >
                            <div className="aspect-square overflow-hidden bg-black">
                              <img
                                src={asset.dataUrl}
                                alt={asset.label}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="p-1.5 text-[10px] text-slate-200 truncate">
                              {asset.label}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePhotoAsset(asset.id)}
                            className="absolute top-1 left-1 p-1 rounded bg-black/75 text-slate-300 hover:text-red-300 cursor-pointer"
                            title="حذف عکس"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onOpenImageSuggestions}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 rounded-lg cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {pendingImageSuggestionsCount > 0
                      ? `پیشنهاد عکس هوشمند (${pendingImageSuggestionsCount} جدید)`
                      : "پیشنهاد عکس با هوش مصنوعی"}
                  </button>
                </div>

                {/* Custom Sticker & Meme Library */}
                <div className="space-y-2.5">
                  <input
                    ref={customMemeInputRef}
                    type="file"
                    accept="image/*,.gif,.webp"
                    className="hidden"
                    onChange={handleMemeUpload}
                  />
                  <button
                    type="button"
                    onClick={() => customMemeInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-medium bg-[#231A15] border border-dashed border-white/20 text-slate-200 rounded-lg cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    آپلود میم یا گیف دلخواه
                  </button>

                  {/* Goal FX Quick Pair (Overlay + SFX) */}
                  {onTriggerGoalFx && (
                    <div className="p-2 rounded-lg bg-[#140F0D] border border-amber-500/25 space-y-1.5">
                      <div className="text-[11px] font-semibold text-amber-200">
                        افکت‌های سریع لحظه گل
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onTriggerGoalFx("our")}
                          className="inline-flex items-center justify-center gap-1 py-2 px-2 text-[11px] font-bold rounded-lg bg-gradient-to-r from-amber-500/25 to-emerald-500/20 border border-amber-400/50 text-amber-200 cursor-pointer"
                        >
                          <Trophy className="w-3.5 h-3.5 shrink-0" />
                          گل تیم ما!
                        </button>
                        <button
                          type="button"
                          onClick={() => onTriggerGoalFx("opponent")}
                          className="inline-flex items-center justify-center gap-1 py-2 px-2 text-[11px] font-bold rounded-lg bg-red-500/20 border border-red-400/50 text-red-200 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          گل حریف!
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={memeSearch}
                      onChange={(e) => setMemeSearch(e.target.value)}
                      placeholder="جستجو در میم، استیکر، فوتبال، گیم..."
                      className="w-full pr-8 pl-2.5 py-1.5 text-[11px] bg-[#140F0D] border border-white/[0.09] rounded-md text-slate-100 placeholder:text-slate-500"
                    />
                  </div>

                  {/* Category Filter Chips for Memes & Stickers */}
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: "all", label: "همه" },
                        { id: "ir_meme", label: "ایرانی طنز" },
                        { id: "en_meme", label: "خارجی وایرال" },
                        { id: "gif", label: "گیف متحرک" },
                        { id: "fav", label: "★ محبوب" },
                        { id: "football", label: "فوتبال" },
                        { id: "gaming", label: "گیمینگ" },
                        { id: "reaction", label: "واکنشی" },
                        { id: "challenge", label: "چالشی" },
                        { id: "animated", label: "متحرک/علامت" },
                        { id: "image", label: "تصویری" },
                        { id: "sticker", label: "استیکر" },
                        { id: "fa", label: "فارسی" },
                        { id: "en", label: "انگلیسی" },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setMemeFilter(cat.id)}
                        className={`px-2 py-1 text-[10px] font-medium rounded-md cursor-pointer transition-colors ${
                          memeFilter === cat.id
                            ? "bg-amber-500 text-[#0E0B0A] font-semibold"
                            : "bg-[#231A15] text-slate-300 hover:bg-white/[0.08]"
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {(() => {
                    const q = memeSearch.trim().toLowerCase();
                    const matchMeme = (m: MemePreset) => {
                      if (memeFilter === "fav" && !favorites?.memes.includes(m.id)) return false;
                      if (memeFilter !== "all" && memeFilter !== "fav" && m.group !== memeFilter) return false;
                      if (!q) return true;
                      return (
                        m.name.toLowerCase().includes(q) ||
                        (m.badgeText || "").toLowerCase().includes(q) ||
                        m.defaultCaption.toLowerCase().includes(q) ||
                        (m.tags || []).some((t) => t.toLowerCase().includes(q))
                      );
                    };

                    const filtered = MEME_PRESETS.filter(matchMeme);
                    if (filtered.length === 0) {
                      return (
                        <div className="py-6 text-center text-xs text-slate-400 bg-[#140F0D] rounded-lg border border-dashed border-white/[0.1]">
                          موردی با این جستجو یا فیلتر پیدا نشد.
                        </div>
                      );
                    }

                    const groupOrder: Array<{
                      id: MemePreset["group"];
                      title: string;
                    }> = [
                      { id: "ir_meme", title: "میم‌های تصویری و گیف طنز ایرانی" },
                      { id: "en_meme", title: "میم‌های تصویری و گیف وایرال خارجی" },
                      { id: "gif", title: "گیف‌های متحرک واکنشی (ایرانی و خارجی)" },
                      { id: "image", title: "میم‌های تصویری کلاسیک" },
                      { id: "football", title: "میم‌ها و استیکرهای فوتبالی" },
                      { id: "gaming", title: "میم‌های گیمینگ" },
                      { id: "reaction", title: "واکنشی، تعجب و خنده" },
                      { id: "challenge", title: "چالشی و برد/باخت" },
                      { id: "animated", title: "ایموجی متحرک، کارتونی و علامت‌ها" },
                      { id: "sticker", title: "استیکرهای آماده" },
                      { id: "fa", title: "میم‌های فارسی" },
                      { id: "en", title: "میم‌های انگلیسی وایرال" },
                    ];

                    const getGifAnimClass = (effect?: MemePreset["gifEffect"]) => {
                      switch (effect) {
                        case "bounce":
                          return "animate-gif-bounce";
                        case "shake":
                          return "animate-gif-shake";
                        case "wobble":
                          return "animate-gif-wobble";
                        case "zoom_loop":
                          return "animate-gif-zoom-loop";
                        case "glitch":
                          return "animate-gif-glitch";
                        case "spin_pop":
                          return "animate-gif-spin-pop";
                        default:
                          return "";
                      }
                    };

                    return groupOrder.map((grp) => {
                      const items = filtered.filter((m) => m.group === grp.id);
                      if (items.length === 0) return null;
                      return (
                        <div key={grp.id} className="space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-300">
                            {grp.title} ({items.length})
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {items.map((meme) => {
                              const isFav = Boolean(favorites?.memes.includes(meme.id));
                              const gifCls = getGifAnimClass(meme.gifEffect);
                              if (meme.imageUrl) {
                                return (
                                  <div key={meme.id} className="relative">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onAddMeme(meme.id, meme.defaultCaption, meme.suggestedSfx)
                                      }
                                      className="w-full p-1.5 rounded-lg bg-[#231A15] border border-white/[0.07] hover:border-amber-500/50 cursor-pointer text-right group"
                                    >
                                      <div className="aspect-square rounded overflow-hidden bg-[#140F0D] flex items-center justify-center relative">
                                        {!failedImages[meme.id] ? (
                                          <img
                                            src={meme.imageUrl}
                                            alt={meme.name}
                                            referrerPolicy="no-referrer"
                                            onError={() =>
                                              setFailedImages((p) => ({ ...p, [meme.id]: true }))
                                            }
                                            className={`w-full h-full object-cover ${gifCls}`}
                                          />
                                        ) : (
                                          <span className="text-xs text-amber-300">{meme.name}</span>
                                        )}
                                        {meme.gifEffect && (
                                          <span className="absolute bottom-1 right-1 px-1 py-0.5 text-[8px] font-mono-num font-bold bg-black/70 text-amber-300 rounded">
                                            GIF
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-1 text-[11px] text-slate-200 truncate">
                                        {meme.name}
                                      </div>
                                    </button>
                                    {onToggleFavorite && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onToggleFavorite("memes", meme.id);
                                        }}
                                        aria-label="نشان‌کردن میم"
                                        className="p-1 absolute top-2 left-2 rounded bg-black/60 text-slate-300 hover:text-amber-300 cursor-pointer"
                                      >
                                        <Star className={`w-3 h-3 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
                                      </button>
                                    )}
                                  </div>
                                );
                              }

                              return (
                                <div key={meme.id} className="relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAddMeme(meme.id, meme.defaultCaption, meme.suggestedSfx)
                                    }
                                    style={{
                                      backgroundColor: meme.cardBg,
                                      borderColor: `${meme.cardAccent}55`,
                                    }}
                                    dir={meme.dir === "ltr" ? "ltr" : "rtl"}
                                    className={`w-full flex flex-col items-center justify-center gap-0.5 py-2.5 px-2 rounded-lg border cursor-pointer hover:brightness-110 transition-all text-center overflow-hidden ${gifCls}`}
                                  >
                                    <div className="flex items-center justify-center gap-1 max-w-full">
                                      {meme.emoji && (
                                        <span className={`text-base leading-none ${meme.animated && !meme.gifEffect ? "animate-pulse" : ""}`}>
                                          {meme.emoji}
                                        </span>
                                      )}
                                      <span
                                        dir={
                                          /^[\x20-\x7E]+$/.test(meme.badgeText || meme.name)
                                            ? "ltr"
                                            : undefined
                                        }
                                        style={{ color: meme.cardAccent }}
                                        className="text-[11px] font-extrabold truncate"
                                      >
                                        {meme.badgeText || meme.name}
                                      </span>
                                    </div>
                                    <span className="text-[9px] text-white/75 truncate max-w-full">
                                      {meme.name}
                                    </span>
                                  </button>
                                  {onToggleFavorite && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleFavorite("memes", meme.id);
                                      }}
                                      aria-label="نشان‌کردن میم"
                                      className="p-0.5 absolute top-1 left-1 rounded bg-black/45 text-slate-300 hover:text-amber-300 cursor-pointer"
                                    >
                                      <Star className={`w-2.5 h-2.5 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
