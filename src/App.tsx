import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Flame,
  GripHorizontal,
  ImagePlus,
  ListChecks,
  Loader2,
  Music2,
  Pause,
  Play,
  Redo2,
  Scissors,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Subtitles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  WifiOff,
} from "lucide-react";
import { sfxEngine } from "./audio/sfxEngine";
import { AccountModal } from "./components/AccountModal";
import { AiDirectorModal } from "./components/AiDirectorModal";
import { ExportModal } from "./components/ExportModal";
import { ImageSuggestionModal } from "./components/ImageSuggestionModal";
import { useAuth } from "./hooks/useAuth";
import { useOnlineStatus } from "./hooks/useOnlineStatus";
import {
  LibrarySidebar,
  type SidebarTab,
  type ToolSubTab,
} from "./components/LibrarySidebar";
import { ProjectManagerModal } from "./components/ProjectManagerModal";
import { SegmentsManager } from "./components/SegmentsManager";
import { SfxCreatorModal } from "./components/SfxCreatorModal";
import { Timeline } from "./components/Timeline";
import { TopBar } from "./components/TopBar";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { getChannelModeConfig } from "./data/channelModes";
import {
  createInitialDemoState,
  createInitialStateForMode,
  EFFECT_PRESETS,
  SFX_PRESETS,
} from "./data/presets";
import type {
  AevfxClip,
  AevfxKind,
  AevfxPreset,
  AiDirectorPlan,
  AiEditVariant,
  AiHistoryEntry,
  AnimatedOverlayClip,
  AnimatedOverlayKind,
  AspectRatio,
  AudioClip,
  CameraMode,
  ChannelModeId,
  CustomSfxAsset,
  CustomSynthSfxSpec,
  EditingStylePreset,
  EditorState,
  EffectId,
  ExportCapabilities,
  ExportProgressInfo,
  ExportResultInfo,
  ExportSettings,
  FacecamConfig,
  FilterId,
  FxLayerClip,
  HookIntroPlan,
  ImageSuggestion,
  MemeEvent,
  MemeId,
  MotionKeyframe,
  OverlayAnimationId,
  OverlayVideoClip,
  PerformanceProfile,
  PhotoAsset,
  PhotoAssetRole,
  ProjectRecord,
  ProjectSnapshot,
  ProxyMediaRecord,
  ProxySettings,
  RetentionBridgePhrase,
  RetentionDropPoint,
  RetentionReport,
  SegmentCategory,
  SelectionTarget,
  SfxEvent,
  SfxId,
  ShortsCandidate,
  SpeedRampConfig,
  TextOverlay,
  TextStyleId,
  TimelineTrackConfig,
  TimelineTrackKind,
  TransitionClip,
  TransitionId,
  VideoSegment,
} from "./types/editor";
import { createAevfxClip } from "./utils/aevfxEngine";
import { renderCompositeFrame } from "./utils/canvasRenderer";
import { loadCloudProject, saveCloudProject } from "./utils/cloudProjects";
import { buildEditorStateFromShort } from "./utils/shortsPlanner";
import { applyEditingStylePresetToState } from "./utils/creativeOps";
import { DEMO_DURATION } from "./utils/demoCanvas";
import type { PresetApplyFlags } from "./components/CreativePresetsPanel";
import {
  probeExportCapabilities,
  runRealVideoExport,
} from "./utils/exportEngine";
import {
  getOrderedKeptSegments,
  getTotalEffectiveKeptDuration,
  mergeAiSegmentsRespectingProtected,
  reorderSegment,
} from "./utils/exportPlanner";
import { LazyVideoDecoderPool } from "./utils/lazyMediaCache";
import {
  DEFAULT_PROXY_SETTINGS,
  DEFAULT_TRACK_IDS,
  deleteClipFromEditorState,
  ensureTracks,
  getMemoryHealthSnapshot,
  isTrackLocked,
  reorderTracks,
  splitAudioClipAt,
  splitRangeClipAt,
} from "./utils/multitrackOps";
import {
  cleanupInterruptedProxies,
  clearAllOpfsProxies,
  deleteMediaFromOpfs,
  deleteProxyFromOpfs,
  deleteProjectSnapshot,
  downloadProjectBackup,
  estimateDeviceStorage,
  listProjectSnapshots,
  listProxyOpfsFiles,
  loadMediaFromOpfs,
  loadProjectRecord,
  loadProxyFromOpfs,
  parseProjectBackup,
  saveMediaToOpfs,
  saveProjectRecord,
  saveProjectSnapshot,
  type StorageEstimateInfo,
} from "./utils/projectStorage";
import { generateStreamingVideoProxy } from "./utils/proxyEngine";
import {
  type LibraryFavorites,
  loadCustomSynthSfxList,
  loadLibraryFavorites,
  saveCustomSynthSfxList,
  toggleFavoriteItem,
} from "./utils/libraryPrefs";
import {
  duplicateSegment,
  rippleDeleteSegment,
  toggleFreezeFrameSegment,
  toggleReverseSegment,
} from "./utils/proEffects";
import { getSpeedAtTime } from "./utils/speedRamp";
import {
  downloadSrtFile,
  extractAudioWavBase64,
  parseSrtToOverlays,
} from "./utils/srt";
import { findSegmentAtTime, formatCompactClock } from "./utils/time";
import {
  createSegmentId,
  extractKeyframes,
  splitSegmentsAt,
} from "./utils/timelineOps";

const PROJECT_ID = "default-remix-project";
const PERF_PROFILE_KEY = "tadvingar_perf_profile";
const MAX_OPFS_AUTO_COPY_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

function getInitialPerfProfile(): PerformanceProfile {
  try {
    const saved = window.localStorage.getItem(PERF_PROFILE_KEY);
    if (saved === "lite" || saved === "balanced" || saved === "high") return saved;
  } catch {
    // ignore
  }
  const isAndroid =
    typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent || "");
  return isAndroid ? "balanced" : "high";
}

function getCanvasSize(
  ratio: AspectRatio,
  profile: PerformanceProfile = "high"
): { width: number; height: number } {
  const scale = profile === "lite" ? 0.5 : profile === "balanced" ? 0.67 : 1;
  const base =
    ratio === "9:16"
      ? { width: 720, height: 1280 }
      : ratio === "1:1"
      ? { width: 1080, height: 1080 }
      : { width: 1280, height: 720 };
  const makeEven = (n: number) => {
    const r = Math.round(n);
    return r % 2 === 0 ? r : r + 1;
  };
  return {
    width: makeEven(base.width * scale),
    height: makeEven(base.height * scale),
  };
}

function getNowClock(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

type MobileSection = "segments" | "timeline" | SidebarTab;

export default function App() {
  const [channelMode, setChannelMode] = useState<ChannelModeId>("football");
  const [projectName, setProjectName] = useState("نجات منچستر — ویدیوی نمونه");
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(DEMO_DURATION);
  const [targetMinutes, setTargetMinutes] = useState(15);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");

  // Dual-Camera Facecam state
  const [facecamFile, setFacecamFile] = useState<Blob | null>(null);
  const [facecamObjectUrl, setFacecamObjectUrl] = useState<string | null>(null);
  const [facecamName, setFacecamName] = useState<string | null>(null);
  const [isDemoFacecam, setIsDemoFacecam] = useState(true);
  const [facecamConfig, setFacecamConfig] = useState<FacecamConfig>({
    enabled: true,
    position: "bottom-right",
    shape: "rounded",
    size: 0.24,
    offsetSeconds: 0,
    mirror: false,
    border: true,
    volume: 1,
    gameplayVolume: 0.55,
  });

  const [state, setState] = useState<EditorState>(() =>
    createInitialDemoState(DEMO_DURATION)
  );
  const [historyPast, setHistoryPast] = useState<EditorState[]>([]);
  const [historyFuture, setHistoryFuture] = useState<EditorState[]>([]);

  const [selection, setSelection] = useState<SelectionTarget>({
    type: "segment",
    id: "seg-1",
  });
  const [desktopTab, setDesktopTab] = useState<SidebarTab>("ai");
  const [requestedToolSubTab, setRequestedToolSubTab] = useState<ToolSubTab | null>(null);
  const [bottomView, setBottomView] = useState<"segments" | "timeline">("timeline");
  const [mobileSection, setMobileSection] = useState<MobileSection>("segments");
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [skipDeleted, setSkipDeleted] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [aiBarOpen, setAiBarOpen] = useState(false);

  // Part 1: Optional Google Auth, Cloud Projects & Welcome screen
  const authState = useAuth();
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("autostart") === "1") return false;
      return window.localStorage.getItem("remix_welcome_seen") !== "1";
    } catch {
      return false;
    }
  });
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudLastSavedAt, setCloudLastSavedAt] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  // Part 2 & 3: AI Shorts Maker & Hook/Retention Studio state
  const [shortsCandidates, setShortsCandidates] = useState<ShortsCandidate[]>([]);
  const [injectedHookText, setInjectedHookText] = useState<string | null>(null);
  const [retentionReport, setRetentionReport] = useState<RetentionReport | null>(null);

  // Resizable bottom dock (desktop & mobile)
  const [desktopDockHeight, setDesktopDockHeight] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem("remix_desktop_dock_h"));
      return Number.isFinite(saved) && saved >= 200 && saved <= 620 ? saved : 332;
    } catch {
      return 332;
    }
  });
  const [mobilePreviewHeight, setMobilePreviewHeight] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem("remix_mobile_preview_h"));
      return Number.isFinite(saved) && saved >= 120 && saved <= 420 ? saved : 210;
    } catch {
      return 210;
    }
  });
  const dockDragRef = useRef<{ mode: "desktop" | "mobile"; startY: number; startSize: number } | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [favorites, setFavorites] = useState<LibraryFavorites>(() => loadLibraryFavorites());
  const [customSynthSfxList, setCustomSynthSfxList] = useState<CustomSynthSfxSpec[]>(() =>
    loadCustomSynthSfxList()
  );
  const [sfxCreatorOpen, setSfxCreatorOpen] = useState(false);
  const [replaceModalSeg, setReplaceModalSeg] = useState<{ id: string; label: string } | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3200);
  }, []);

  // AI Director state
  const [quickPrompt, setQuickPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiHistory, setAiHistory] = useState<AiHistoryEntry[]>([]);
  const [aiDirectorLoading, setAiDirectorLoading] = useState(false);
  const [aiDirectorPlan, setAiDirectorPlan] = useState<AiDirectorPlan | null>(null);
  const [previewAevfxClip, setPreviewAevfxClip] = useState<AevfxClip | null>(null);
  const previewAevfxRef = useRef<AevfxClip | null>(null);
  previewAevfxRef.current = previewAevfxClip;

  // Photo Vault & Permission-First AI Image Suggestions
  const [photoAssets, setPhotoAssets] = useState<PhotoAsset[]>([]);
  const [imageSuggestions, setImageSuggestions] = useState<ImageSuggestion[]>([]);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  // Subtitles state
  const [subLoading, setSubLoading] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);

  // Local persistence, OPFS media references & snapshots
  const isOnline = useOnlineStatus();
  const [performanceProfile, setPerformanceProfile] =
    useState<PerformanceProfile>(getInitialPerfProfile);
  const [sourceVideoSize, setSourceVideoSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [oversizedSourceNotice, setOversizedSourceNotice] = useState<string | null>(
    null
  );
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo | null>(null);
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>([]);
  const [mediaRefs, setMediaRefs] = useState<ProjectRecord["mediaRefs"]>({});

  // Proxy Media System state (never modifies or replaces original source files!)
  const [proxySettings, setProxySettings] = useState<ProxySettings>(DEFAULT_PROXY_SETTINGS);
  const [proxyRecords, setProxyRecords] = useState<ProxyMediaRecord[]>([]);
  const [proxyGenerating, setProxyGenerating] = useState(false);
  const [proxyDiskBytes, setProxyDiskBytes] = useState(0);
  const [mainProxyUrl, setMainProxyUrl] = useState<string | null>(null);
  const [activeDecoderCount, setActiveDecoderCount] = useState(0);

  // Real Export Engine state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportCaps, setExportCaps] = useState<ExportCapabilities | null>(null);
  const [exportProbing, setExportProbing] = useState(false);
  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    format: "mp4",
    resolution: "720p",
    fps: 30,
    quality: "high",
    includeAudio: true,
    codec: "auto",
    mode: "quality",
    targetSizeGb: 4,
    audioBitrateKbps: 160,
  });
  const [exporting, setExporting] = useState(false);
  const [exportProgressInfo, setExportProgressInfo] =
    useState<ExportProgressInfo | null>(null);
  const [exportResult, setExportResult] = useState<ExportResultInfo | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Refs for smooth 60fps canvas rendering
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement>(
    document.createElement("canvas")
  );
  const videoRef = useRef<HTMLVideoElement>(null);
  const facecamVideoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const facecamInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const photoAssetInputRef = useRef<HTMLInputElement>(null);
  const pendingPhotoRoleRef = useRef<PhotoAssetRole>("topic");
  const hydratedRef = useRef(false);
  const skipNextMetadataResetRef = useRef(false);
  const videoAudioConnectedRef = useRef(false);
  const facecamAudioConnectedRef = useRef(false);
  const currentTimeRef = useRef(0);
  const isPlayingRef = useRef(false);
  const stateRef = useRef(state);
  const durationRef = useRef(duration);
  const channelModeRef = useRef<ChannelModeId>(channelMode);
  const isDemoRef = useRef(isDemoMode);
  const isDemoFacecamRef = useRef(isDemoFacecam);
  const facecamConfigRef = useRef(facecamConfig);
  const skipDeletedRef = useRef(skipDeleted);
  const playbackSpeedRef = useRef(playbackSpeed);
  const lastTriggeredSfxRef = useRef<Map<string, number>>(new Map());
  const exportAbortRef = useRef<AbortController | null>(null);
  const exportPauseRef = useRef(false);
  const previewDirtyRef = useRef(true);
  const lastPreviewDrawTsRef = useRef(0);
  const perfProfileRef = useRef<PerformanceProfile>(performanceProfile);
  const mediaRefsRef = useRef<ProjectRecord["mediaRefs"]>(mediaRefs);
  const audioBlobCacheRef = useRef<Map<string, Blob>>(new Map());
  const customSfxBlobCacheRef = useRef<Map<string, Blob>>(new Map());
  const brollBlobCacheRef = useRef<Map<string, Blob>>(new Map());
  const brollInputRef = useRef<HTMLInputElement>(null);
  const proxyAbortRef = useRef<AbortController | null>(null);
  const proxySettingsRef = useRef<ProxySettings>(proxySettings);
  const proxyRecordsRef = useRef<ProxyMediaRecord[]>(proxyRecords);
  const lazyDecoderPoolRef = useRef<LazyVideoDecoderPool>(
    new LazyVideoDecoderPool(getMemoryHealthSnapshot().recommendedMaxDecoders)
  );
  proxySettingsRef.current = proxySettings;
  proxyRecordsRef.current = proxyRecords;
  mediaRefsRef.current = mediaRefs;
  perfProfileRef.current = performanceProfile;

  currentTimeRef.current = currentTime;
  isPlayingRef.current = isPlaying;
  stateRef.current = state;
  durationRef.current = duration;
  channelModeRef.current = channelMode;
  isDemoRef.current = isDemoMode;
  isDemoFacecamRef.current = isDemoFacecam;
  facecamConfigRef.current = facecamConfig;
  skipDeletedRef.current = skipDeleted;
  playbackSpeedRef.current = playbackSpeed;

  const commitState = useCallback(
    (next: EditorState | ((prev: EditorState) => EditorState)) => {
      setState((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        setHistoryPast((p) => [...p.slice(-24), prev]);
        setHistoryFuture([]);
        return resolved;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((f) => [stateRef.current, ...f.slice(0, 24)]);
      setState(previous);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setHistoryPast((p) => [...p.slice(-24), stateRef.current]);
      setState(next);
      return future.slice(1);
    });
  }, []);

  // Hydrate full project state from IndexedDB & relink local media from OPFS
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [record, snaps, storage] = await Promise.all([
          loadProjectRecord(PROJECT_ID).catch(() => null),
          listProjectSnapshots(PROJECT_ID).catch(() => []),
          estimateDeviceStorage().catch(() => null),
        ]);
        if (cancelled) return;
        if (storage) setStorageInfo(storage);
        setSnapshots(snaps);

        if (record && record.editorState?.segments?.length) {
          setProjectName(record.name || "پروژه تدوینگر");
          setChannelMode(record.channelMode);
          channelModeRef.current = record.channelMode;
          setAspectRatio(record.aspectRatio || "16:9");
          setTargetMinutes(record.targetMinutes || 15);
          setDuration(record.duration || DEMO_DURATION);
          setFacecamConfig((prev) => ({ ...prev, ...(record.facecamConfig || {}) }));
          setFacecamName(record.facecamName || null);
          setAiHistory(Array.isArray(record.aiHistory) ? record.aiHistory : []);
          setPhotoAssets(Array.isArray(record.photoAssets) ? record.photoAssets : []);
          setMediaRefs(record.mediaRefs || {});
          setLastSavedAt(record.updatedAt || Date.now());

          // Relink extra audio clips from OPFS without duplicating media
          const relinkedAudioClips: AudioClip[] = [];
          for (const clip of record.editorState.audioClips || []) {
            const ref = record.mediaRefs?.audioClips?.find(
              (m) => m.id === clip.mediaRefId || m.opfsKey === clip.mediaRefId
            );
            let objectUrl: string | undefined;
            if (ref?.opfsKey) {
              const f = await loadMediaFromOpfs(ref.opfsKey);
              if (f) {
                audioBlobCacheRef.current.set(clip.id, f);
                objectUrl = URL.createObjectURL(f);
              }
            }
            relinkedAudioClips.push({ ...clip, objectUrl });
          }

          // Clean up any interrupted partial proxy writes safely on startup
          void cleanupInterruptedProxies().catch(() => {});
          const proxyFiles = await listProxyOpfsFiles().catch(() => []);
          const diskTotal = proxyFiles.reduce((acc, f) => acc + (f.partial ? 0 : f.sizeBytes), 0);
          if (!cancelled) setProxyDiskBytes(diskTotal);
          if (record.proxySettings) {
            setProxySettings({ ...DEFAULT_PROXY_SETTINGS, ...record.proxySettings });
          }
          if (Array.isArray(record.proxyRecords)) {
            const sanitizedRecs: ProxyMediaRecord[] = record.proxyRecords.map((r) =>
              r.status === "generating"
                ? {
                    ...r,
                    status: "interrupted",
                    message: "ساخت قبلی پروکسی نیمه‌کاره ماند و فایل ناقص پاک‌سازی شد.",
                  }
                : r
            );
            setProxyRecords(sanitizedRecs);
            const mainReady = sanitizedRecs.find(
              (r) => r.sourceKind === "main_video" && r.status === "ready" && r.proxyOpfsKey
            );
            if (mainReady?.proxyOpfsKey) {
              const pFile = await loadProxyFromOpfs(mainReady.proxyOpfsKey);
              if (!cancelled && pFile) {
                skipNextMetadataResetRef.current = true;
                setMainProxyUrl(URL.createObjectURL(pFile));
              }
            }
          }

          // Relink B-roll overlay video clips from OPFS lazily
          const relinkedBroll: OverlayVideoClip[] = [];
          for (const clip of record.editorState.videoOverlayClips || []) {
            let objectUrl: string | undefined;
            if (clip.mediaRefId) {
              const ref = record.mediaRefs?.brollVideos?.find(
                (m) => m.id === clip.mediaRefId || m.opfsKey === clip.mediaRefId
              );
              if (ref?.opfsKey) {
                const f = await loadMediaFromOpfs(ref.opfsKey);
                if (f) {
                  brollBlobCacheRef.current.set(clip.id, f);
                  objectUrl = URL.createObjectURL(f);
                }
              }
            }
            relinkedBroll.push({ ...clip, objectUrl });
          }

          setState({
            ...record.editorState,
            tracks: ensureTracks(record.editorState.tracks),
            audioClips: relinkedAudioClips,
            videoOverlayClips: relinkedBroll,
          });
          setSelection({
            type: "segment",
            id: record.editorState.segments[0].id,
          });

          // Relink main video from OPFS if project was using uploaded video
          if (!record.isDemoMode && record.mediaRefs?.mainVideo?.opfsKey) {
            const mainFile = await loadMediaFromOpfs(
              record.mediaRefs.mainVideo.opfsKey
            );
            if (!cancelled && mainFile) {
              skipNextMetadataResetRef.current = true;
              setVideoFile(mainFile);
              setVideoObjectUrl(URL.createObjectURL(mainFile));
              setIsDemoMode(false);
            } else if (!cancelled) {
              setIsDemoMode(true);
            }
          } else {
            setIsDemoMode(record.isDemoMode ?? true);
          }

          // Relink facecam video from OPFS
          if (!record.isDemoFacecam && record.mediaRefs?.facecamVideo?.opfsKey) {
            const fcFile = await loadMediaFromOpfs(
              record.mediaRefs.facecamVideo.opfsKey
            );
            if (!cancelled && fcFile) {
              setFacecamFile(fcFile);
              setFacecamObjectUrl(URL.createObjectURL(fcFile));
              setIsDemoFacecam(false);
            } else if (!cancelled) {
              setIsDemoFacecam(true);
            }
          } else {
            setIsDemoFacecam(record.isDemoFacecam ?? true);
          }
        }
      } catch {
        // Fallback gracefully to fresh demo workspace
      } finally {
        if (!cancelled) {
          hydratedRef.current = true;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const buildCurrentProjectRecord = useCallback((): ProjectRecord => {
    return {
      id: PROJECT_ID,
      name: projectName,
      version: 1,
      updatedAt: Date.now(),
      channelMode,
      aspectRatio,
      targetMinutes,
      duration,
      isDemoMode,
      isDemoFacecam,
      facecamName,
      facecamConfig,
      editorState: stateRef.current,
      aiHistory,
      photoAssets,
      mediaRefs: mediaRefsRef.current,
      proxySettings: proxySettingsRef.current,
      proxyRecords: proxyRecordsRef.current,
    };
  }, [
    aiHistory,
    aspectRatio,
    channelMode,
    duration,
    facecamConfig,
    facecamName,
    isDemoFacecam,
    isDemoMode,
    photoAssets,
    projectName,
    targetMinutes,
  ]);

  // Only persist proxy metadata when status/key changes (not every progress tick)
  const settledProxyKey = useMemo(
    () =>
      proxyRecords
        .map((r) => `${r.mediaId}:${r.status}:${r.proxyOpfsKey ?? ""}`)
        .join("|"),
    [proxyRecords]
  );

  // Debounced auto-save to IndexedDB + immediate emergency flush on close/background
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = window.setTimeout(() => {
      const rec = buildCurrentProjectRecord();
      void saveProjectRecord(rec)
        .then(() => {
          setLastSavedAt(rec.updatedAt);
        })
        .catch(() => {});
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    state,
    buildCurrentProjectRecord,
    mediaRefs,
    proxySettings,
    settledProxyKey,
  ]);

  useEffect(() => {
    const flushNow = () => {
      if (!hydratedRef.current) return;
      const rec = buildCurrentProjectRecord();
      void saveProjectRecord(rec).catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushNow();
    };
    window.addEventListener("pagehide", flushNow);
    window.addEventListener("beforeunload", flushNow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flushNow);
      window.removeEventListener("beforeunload", flushNow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [buildCurrentProjectRecord]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PERF_PROFILE_KEY, performanceProfile);
    } catch {
      // ignore
    }
    previewDirtyRef.current = true;
  }, [performanceProfile]);

  useEffect(() => {
    previewDirtyRef.current = true;
  }, [
    state,
    currentTime,
    aspectRatio,
    channelMode,
    facecamConfig,
    isDemoMode,
    isDemoFacecam,
    selection,
    mainProxyUrl,
    proxySettings,
  ]);

  // Probe real browser WebCodecs / MediaRecorder / storage capabilities when opening Export modal
  useEffect(() => {
    if (!exportOpen) return;
    let cancelled = false;
    setExportProbing(true);
    void probeExportCapabilities(aspectRatio, sourceVideoSize)
      .then((caps) => {
        if (cancelled) return;
        setExportCaps(caps);
        setStorageInfo((prev) => ({
          supported: true,
          opfsAvailable: caps.opfsAvailable,
          opfsWritable: caps.opfsWritable,
          quotaBytes: caps.storageQuotaBytes ?? prev?.quotaBytes ?? null,
          usageBytes: caps.storageUsageBytes ?? prev?.usageBytes ?? null,
          freeBytes: caps.storageFreeBytes ?? prev?.freeBytes ?? null,
        }));
        setExportSettings((prev) => {
          const mp4Ok = caps.webCodecsVideo || caps.mediaRecorderMp4;
          const nextFormat =
            prev.format === "mp4" && !mp4Ok ? "webm" : prev.format;
          const resMeta = caps.resolutions.find(
            (r) => r.resolution === prev.resolution
          );
          const nextFps =
            nextFormat === "mp4" &&
            prev.fps === 60 &&
            resMeta &&
            !resMeta.fps60
              ? 30
              : prev.fps;
          return { ...prev, format: nextFormat, fps: nextFps };
        });
      })
      .finally(() => {
        if (!cancelled) setExportProbing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [exportOpen, aspectRatio, sourceVideoSize]);

  useEffect(() => {
    return () => {
      if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    };
  }, [videoObjectUrl]);

  useEffect(() => {
    return () => {
      if (facecamObjectUrl) URL.revokeObjectURL(facecamObjectUrl);
    };
  }, [facecamObjectUrl]);

  useEffect(() => {
    return () => {
      if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
      if (exportResult?.cleanupTempFile) void exportResult.cleanupTempFile().catch(() => {});
    };
  }, [exportResult]);

  useEffect(() => {
    return () => {
      if (mainProxyUrl) URL.revokeObjectURL(mainProxyUrl);
    };
  }, [mainProxyUrl]);

  useEffect(() => {
    const pool = lazyDecoderPoolRef.current;
    return () => {
      pool.clear();
    };
  }, []);

  useEffect(() => {
    sfxEngine.setMasterVolume(muted ? 0 : 0.9);
    if (videoRef.current) {
      videoRef.current.muted = muted;
      videoRef.current.volume = Math.max(
        0,
        Math.min(1, facecamConfig.gameplayVolume ?? 0.55)
      );
    }
    if (facecamVideoRef.current) {
      facecamVideoRef.current.muted = muted;
      facecamVideoRef.current.volume = Math.max(
        0,
        Math.min(1, facecamConfig.volume ?? 1)
      );
    }
  }, [muted, facecamConfig.volume, facecamConfig.gameplayVolume]);

  const keptDuration = useMemo(
    () => getTotalEffectiveKeptDuration(state.segments),
    [state.segments]
  );

  const activeSegment = useMemo(() => {
    if (selection?.type === "segment") {
      const found = state.segments.find((s) => s.id === selection.id);
      if (found) return found;
    }
    return findSegmentAtTime(state.segments, currentTime);
  }, [selection, state.segments, currentTime]);

  const findNextKeptTime = useCallback(
    (segments: VideoSegment[], time: number): number | null => {
      const ordered = getOrderedKeptSegments(segments);
      for (const seg of ordered) {
        if (time >= seg.start && time < seg.end - 0.04) return time;
      }
      for (const seg of ordered) {
        if (seg.start >= time - 0.02) return seg.start;
      }
      return null;
    },
    []
  );

  const syncFacecamTime = useCallback((mainTime: number) => {
    const fc = facecamVideoRef.current;
    if (!fc || isDemoFacecamRef.current || !facecamConfigRef.current.enabled) {
      return;
    }
    const target = Math.max(
      0,
      Math.min(
        Math.max(0, (fc.duration || 0) - 0.05),
        mainTime + (facecamConfigRef.current.offsetSeconds || 0)
      )
    );
    if (Number.isFinite(target) && Math.abs(fc.currentTime - target) > 0.35) {
      fc.currentTime = target;
    }
  }, []);

  const seekTo = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(durationRef.current, t));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      lastTriggeredSfxRef.current.clear();
      if (!isDemoRef.current && videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
      syncFacecamTime(clamped);
    },
    [syncFacecamTime]
  );

  const togglePlay = useCallback(() => {
    sfxEngine.ensureContext();
    if (!isPlayingRef.current) {
      if (videoRef.current && !videoAudioConnectedRef.current && !isDemoRef.current) {
        sfxEngine.connectVideoElement(videoRef.current);
        videoAudioConnectedRef.current = true;
      }
      if (
        facecamVideoRef.current &&
        !facecamAudioConnectedRef.current &&
        !isDemoFacecamRef.current
      ) {
        sfxEngine.connectVideoElement(facecamVideoRef.current);
        facecamAudioConnectedRef.current = true;
      }

      if (skipDeletedRef.current) {
        const nextValid = findNextKeptTime(
          stateRef.current.segments,
          currentTimeRef.current
        );
        if (nextValid === null) {
          seekTo(findNextKeptTime(stateRef.current.segments, 0) ?? 0);
        } else if (Math.abs(nextValid - currentTimeRef.current) > 0.08) {
          seekTo(nextValid);
        }
      } else if (currentTimeRef.current >= durationRef.current - 0.1) {
        seekTo(0);
      }

      if (!isDemoRef.current && videoRef.current) {
        void videoRef.current.play().catch(() => {});
      }
      if (
        !isDemoFacecamRef.current &&
        facecamVideoRef.current &&
        facecamConfigRef.current.enabled
      ) {
        syncFacecamTime(currentTimeRef.current);
        void facecamVideoRef.current.play().catch(() => {});
      }
      setIsPlaying(true);
    } else {
      if (!isDemoRef.current && videoRef.current) videoRef.current.pause();
      if (!isDemoFacecamRef.current && facecamVideoRef.current) {
        facecamVideoRef.current.pause();
      }
      setIsPlaying(false);
    }
  }, [findNextKeptTime, seekTo, syncFacecamTime]);

  const handleSeekAndPlay = useCallback(
    (time: number) => {
      seekTo(time);
      if (!isPlayingRef.current) {
        togglePlay();
      }
    },
    [seekTo, togglePlay]
  );

  // Real-time dual-camera canvas compositor loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const curState = stateRef.current;
      const dur = durationRef.current;
      let t = currentTimeRef.current;

      if (isPlayingRef.current && !exportPauseRef.current) {
        const seg = findSegmentAtTime(curState.segments, t);
        const rawSpeed = seg ? getSpeedAtTime(seg, t) : 1;
        const speed = Math.max(0.25, Math.min(4, rawSpeed * playbackSpeedRef.current));

        if (!isDemoRef.current && videoRef.current) {
          if (Math.abs(videoRef.current.playbackRate - speed) > 0.04) {
            videoRef.current.playbackRate = speed;
          }
          t = videoRef.current.currentTime;
        } else {
          t += dt * speed;
        }

        if (
          !isDemoFacecamRef.current &&
          facecamVideoRef.current &&
          facecamConfigRef.current.enabled
        ) {
          if (Math.abs(facecamVideoRef.current.playbackRate - speed) > 0.04) {
            facecamVideoRef.current.playbackRate = speed;
          }
          syncFacecamTime(t);
        }

        if (skipDeletedRef.current) {
          const inSeg = findSegmentAtTime(curState.segments, t);
          if (inSeg && !inSeg.keep) {
            const nextKeep = findNextKeptTime(curState.segments, inSeg.end + 0.01);
            if (nextKeep !== null) {
              t = nextKeep;
              if (!isDemoRef.current && videoRef.current) {
                videoRef.current.currentTime = t;
              }
              syncFacecamTime(t);
            } else {
              t = findNextKeptTime(curState.segments, 0) ?? 0;
              setIsPlaying(false);
              videoRef.current?.pause();
              facecamVideoRef.current?.pause();
            }
          }
        }

        if (t >= dur - 0.02) {
          t = findNextKeptTime(curState.segments, 0) ?? 0;
          setIsPlaying(false);
          videoRef.current?.pause();
          facecamVideoRef.current?.pause();
        }

        for (const ev of curState.sfxEvents) {
          const diff = t - ev.time;
          if (diff >= 0 && diff < 0.14) {
            const last = lastTriggeredSfxRef.current.get(ev.id) ?? -100;
            if (now - last > 650) {
              lastTriggeredSfxRef.current.set(ev.id, now);
              if (!muted) {
                const customUrl =
                  ev.sfxId === "custom"
                    ? ev.customAudioUrl ||
                      curState.customSfxAssets?.find((a) => a.id === ev.customAudioRefId)?.objectUrl
                    : undefined;
                sfxEngine.play(
                  ev.sfxId,
                  ev.volume,
                  ev.durationScale ?? 1,
                  customUrl,
                  ev.synthSpec
                );
              }
            }
          }
        }

        currentTimeRef.current = t;
        setCurrentTime(t);
      }

      const canvas = canvasRef.current;
      const profile = perfProfileRef.current;
      const minFrameGapMs = profile === "lite" ? 45 : profile === "balanced" ? 31 : 12;
      const shouldDraw =
        canvas &&
        !exportPauseRef.current &&
        (isPlayingRef.current || previewDirtyRef.current) &&
        (previewDirtyRef.current || now - lastPreviewDrawTsRef.current >= minFrameGapMs);

      if (shouldDraw && canvas) {
        const size = getCanvasSize(aspectRatio, profile);
        if (canvas.width !== size.width || canvas.height !== size.height) {
          canvas.width = size.width;
          canvas.height = size.height;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          // Lazily load only active B-roll decoders (bounded LRU pool for 8GB RAM phones)
          const pool = lazyDecoderPoolRef.current;
          const activeBrollMap = new Map<string, HTMLVideoElement>();
          const neededKeys = new Set<string>();
          for (const clip of curState.videoOverlayClips || []) {
            if (!clip.isDemoPattern && clip.objectUrl && t >= clip.start - 0.5 && t <= clip.end + 0.5) {
              neededKeys.add(clip.id);
              const vEl = pool.getOrLoad(clip.id, clip.objectUrl);
              pool.seekIfNeeded(clip.id, (clip.trimStart || 0) + Math.max(0, t - clip.start), 0.35);
              activeBrollMap.set(clip.id, vEl);
            }
          }
          pool.pruneUnused(neededKeys);
          const count = pool.getActiveCount();
          if (count !== activeDecoderCount) setActiveDecoderCount(count);

          renderCompositeFrame({
            ctx,
            width: canvas.width,
            height: canvas.height,
            sourceTime: t,
            videoEl: videoRef.current,
            isDemoMode: isDemoRef.current,
            channelMode: channelModeRef.current,
            segment: findSegmentAtTime(curState.segments, t),
            memes: curState.memeEvents,
            texts: curState.textOverlays,
            offscreenCanvas: offscreenCanvasRef.current,
            facecamEl: facecamVideoRef.current,
            facecamConfig: facecamConfigRef.current,
            isDemoFacecam: isDemoFacecamRef.current,
            litePreview: profile === "lite",
            tracks: curState.tracks,
            brollClips: curState.videoOverlayClips,
            brollVideoMap: activeBrollMap,
            animatedOverlays: curState.animatedOverlays,
            fxClips: curState.fxClips,
            transitionClips: curState.transitionClips,
            aevfxClips: previewAevfxRef.current
              ? [...(curState.aevfxClips || []), previewAevfxRef.current]
              : curState.aevfxClips,
          });
          previewDirtyRef.current = false;
          lastPreviewDrawTsRef.current = now;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [aspectRatio, findNextKeptTime, muted, syncFacecamTime]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRedo, handleUndo, togglePlay]);

  // Upload main gameplay video (streams into OPFS for safe reload recovery!)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    const url = URL.createObjectURL(file);
    skipNextMetadataResetRef.current = false;
    setVideoFile(file);
    setVideoObjectUrl(url);
    setIsDemoMode(false);
    setIsPlaying(false);
    setProjectName(file.name.replace(/\.[^/.]+$/, ""));
    setAiError(null);
    setSubError(null);
    videoAudioConnectedRef.current = false;
    e.target.value = "";

    // Skip duplicating giant >2 GB files into browser OPFS quota
    if (file.size > MAX_OPFS_AUTO_COPY_BYTES) {
      setOversizedSourceNotice(
        `فایل «${file.name}» بزرگ‌تر از ۲ گیگابایت است (${(file.size / (1024 ** 3)).toFixed(1)} GB). برای جلوگیری از پر شدن حافظه گوشی، بدون کپی اضافه به‌صورت مستقیم خوانده می‌شود — لطفاً فایل اصلی را روی دستگاه نگه دارید.`
      );
      return;
    }

    setOversizedSourceNotice(null);
    // Stream original file safely into OPFS (never into localStorage)
    void saveMediaToOpfs(file, {
      id: "main-video",
      kind: "main_video",
      name: file.name,
      mimeType: file.type || "video/mp4",
      sizeBytes: file.size,
    }).then((ref) => {
      if (ref) {
        setMediaRefs((prev) => ({ ...prev, mainVideo: ref }));
        void estimateDeviceStorage().then(setStorageInfo).catch(() => {});
      }
    });
  };

  // Upload second reaction Facecam video (streams into OPFS)
  const handleFacecamUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (facecamObjectUrl) URL.revokeObjectURL(facecamObjectUrl);
    const url = URL.createObjectURL(file);
    setFacecamFile(file);
    setFacecamObjectUrl(url);
    setFacecamName(file.name.replace(/\.[^/.]+$/, ""));
    setIsDemoFacecam(false);
    setFacecamConfig((prev) => ({ ...prev, enabled: true }));
    facecamAudioConnectedRef.current = false;
    e.target.value = "";

    void saveMediaToOpfs(file, {
      id: "facecam-video",
      kind: "facecam_video",
      name: file.name,
      mimeType: file.type || "video/mp4",
      sizeBytes: file.size,
    }).then((ref) => {
      if (ref) {
        setMediaRefs((prev) => ({ ...prev, facecamVideo: ref }));
        void estimateDeviceStorage().then(setStorageInfo).catch(() => {});
      }
    });
  };

  // Upload extra audio track (music/narration/SFX) stored in OPFS & mixed offline on export
  const handleAudioUploadChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const url = URL.createObjectURL(file);
    let audioDur = 10;
    try {
      audioDur = await new Promise<number>((resolve) => {
        const a = document.createElement("audio");
        a.preload = "metadata";
        a.src = url;
        const done = (val: number) => {
          a.src = "";
          resolve(val);
        };
        const timer = window.setTimeout(() => done(10), 4000);
        a.onloadedmetadata = () => {
          window.clearTimeout(timer);
          done(Math.max(0.2, Number(a.duration) || 10));
        };
        a.onerror = () => {
          window.clearTimeout(timer);
          done(10);
        };
      });
    } catch {
      audioDur = 10;
    }

    const clipId = createSegmentId("aud");
    const savedRef = await saveMediaToOpfs(file, {
      id: clipId,
      kind: "audio_clip",
      name: file.name,
      mimeType: file.type || "audio/mpeg",
      sizeBytes: file.size,
      durationSec: audioDur,
    });

    audioBlobCacheRef.current.set(clipId, file);
    if (savedRef) {
      setMediaRefs((prev) => ({
        ...prev,
        audioClips: [...(prev.audioClips || []), savedRef],
      }));
      void estimateDeviceStorage().then(setStorageInfo).catch(() => {});
    }

    const clip: AudioClip = {
      id: clipId,
      name: file.name.replace(/\.[^/.]+$/, "").slice(0, 42),
      start: Number(Math.max(0, currentTimeRef.current).toFixed(2)),
      duration: Number(audioDur.toFixed(2)),
      trimStart: 0,
      volume: 0.85,
      mediaRefId: savedRef?.id,
      objectUrl: url,
    };
    commitState((prev) => ({
      ...prev,
      audioClips: [...(prev.audioClips || []), clip],
    }));
  };

  const handleVideoLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid || isDemoMode) return;
    previewDirtyRef.current = true;
    if (skipNextMetadataResetRef.current) {
      skipNextMetadataResetRef.current = false;
      if (Number.isFinite(vid.duration) && vid.duration > 0) {
        setDuration(Math.max(1, Number(vid.duration)));
      }
      return;
    }
    if (vid.videoWidth > 0 && vid.videoHeight > 0) {
      setSourceVideoSize({ width: vid.videoWidth, height: vid.videoHeight });
    }
    const dur = Math.max(1, Number(vid.duration) || 60);
    setDuration(dur);

    // Build clean non-destructive chapters scaled for short or 3-hour long videos
    const chunkCount = dur >= 3600 ? 12 : dur >= 600 ? 8 : 4;
    const step = dur / chunkCount;
    const segments: VideoSegment[] = Array.from({ length: chunkCount }, (_, i) => ({
      id: createSegmentId(`ch-${i}`),
      start: Number((i * step).toFixed(2)),
      end: Number(((i + 1) * step).toFixed(2)),
      keep: true,
      label: `بخش ${i + 1} (${formatCompactClock(i * step)})`,
      category: i === 0 ? "intro" : "other",
      speed: 1,
      filter: "none",
      effect: "none",
      transition: "cut",
      zoomLevel: 1,
      order: i,
      protected: false,
    }));

    setState((prev) => ({
      segments,
      sfxEvents: [],
      memeEvents: [],
      textOverlays: [],
      audioClips: prev.audioClips || [],
    }));
    setHistoryPast([]);
    setHistoryFuture([]);
    setSelection({ type: "segment", id: segments[0].id });
    seekTo(0);
    setAspectRatio("16:9");
  };

  const handleChangeChannelMode = (mode: ChannelModeId) => {
    const cfg = getChannelModeConfig(mode);
    setChannelMode(mode);
    channelModeRef.current = mode;
    if (isDemoMode) {
      setIsPlaying(false);
      setProjectName(cfg.defaultProjectName);
      setDuration(DEMO_DURATION);
      const nextState = createInitialStateForMode(DEMO_DURATION, mode);
      setState(nextState);
      setHistoryPast([]);
      setHistoryFuture([]);
      setSelection({ type: "segment", id: nextState.segments[0].id });
      seekTo(0);
    }
  };

  const handleUseDemo = () => {
    const cfg = getChannelModeConfig(channelMode);
    setIsPlaying(false);
    setIsDemoMode(true);
    setVideoFile(null);
    if (videoObjectUrl) {
      URL.revokeObjectURL(videoObjectUrl);
      setVideoObjectUrl(null);
    }
    setProjectName(cfg.defaultProjectName);
    setDuration(DEMO_DURATION);
    const demo = createInitialStateForMode(DEMO_DURATION, channelMode);
    setState(demo);
    setSelection({ type: "segment", id: demo.segments[0].id });
    setAspectRatio("16:9");
    seekTo(0);
  };

  const handleClearMainVideo = () => {
    const oldOpfsKey = mediaRefs?.mainVideo?.opfsKey;
    if (oldOpfsKey) {
      void deleteMediaFromOpfs(oldOpfsKey).catch(() => {});
    }
    if (mainProxyUrl) {
      URL.revokeObjectURL(mainProxyUrl);
      setMainProxyUrl(null);
    }
    setMediaRefs((prev) => {
      const next = { ...(prev || {}) };
      delete next.mainVideo;
      return next;
    });
    setOversizedSourceNotice(null);
    setSourceVideoSize(null);
    handleUseDemo();
    showToast("ویدیوی آپلودشده پاک شد و محیط به حالت پیش‌فرض بازگشت.");
  };

  const createSnapshot = useCallback(
    async (label: string, reason: ProjectSnapshot["reason"]) => {
      const snap: ProjectSnapshot = {
        id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        projectId: PROJECT_ID,
        label,
        reason,
        createdAt: Date.now(),
        keptDurationSec: getTotalEffectiveKeptDuration(stateRef.current.segments),
        segmentCount: stateRef.current.segments.length,
        editorState: stateRef.current,
        facecamConfig: facecamConfigRef.current,
        aspectRatio,
        targetMinutes,
        channelMode: channelModeRef.current,
      };
      try {
        await saveProjectSnapshot(snap);
        const list = await listProjectSnapshots(PROJECT_ID);
        setSnapshots(list);
      } catch {
        // Non-fatal
      }
    },
    [aspectRatio, targetMinutes]
  );

  const handleSaveProject = () => {
    const rec = buildCurrentProjectRecord();
    void saveProjectRecord(rec)
      .then(() => {
        setLastSavedAt(rec.updatedAt);
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 1800);
        void estimateDeviceStorage().then(setStorageInfo).catch(() => {});
      })
      .catch(() => {});
  };

  const handleRestoreSnapshot = (snap: ProjectSnapshot) => {
    setChannelMode(snap.channelMode);
    channelModeRef.current = snap.channelMode;
    setAspectRatio(snap.aspectRatio);
    setTargetMinutes(snap.targetMinutes);
    setFacecamConfig(snap.facecamConfig);
    commitState(snap.editorState);
    if (snap.editorState.segments[0]) {
      setSelection({ type: "segment", id: snap.editorState.segments[0].id });
    }
    setProjectModalOpen(false);
  };

  const handleDeleteSnapshot = (id: string) => {
    void deleteProjectSnapshot(id)
      .then(() => listProjectSnapshots(PROJECT_ID))
      .then(setSnapshots)
      .catch(() => {});
  };

  const handleDownloadBackup = () => {
    downloadProjectBackup(buildCurrentProjectRecord(), snapshots);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const backup = parseProjectBackup(text);
      const p = backup.project;
      await createSnapshot("قبل از بازیابی فایل بکاپ", "recovery");
      setProjectName(p.name || projectName);
      setChannelMode(p.channelMode || channelMode);
      channelModeRef.current = p.channelMode || channelMode;
      setAspectRatio(p.aspectRatio || aspectRatio);
      setTargetMinutes(p.targetMinutes || targetMinutes);
      setDuration(p.duration || duration);
      if (p.facecamConfig) setFacecamConfig(p.facecamConfig);
      if (Array.isArray(p.aiHistory)) setAiHistory(p.aiHistory);
      if (Array.isArray(p.photoAssets)) setPhotoAssets(p.photoAssets);
      commitState(p.editorState);
      if (p.editorState.segments[0]) {
        setSelection({ type: "segment", id: p.editorState.segments[0].id });
      }
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
      setProjectModalOpen(false);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : "بازیابی فایل پشتیبان ناموفق بود.");
    }
  };

  // Run AI Director (/api/ai-edit) with long-form, channel-mode & protected-clip safety
  const handleRunAiEdit = async (prompt: string, priorities?: string) => {
    const trimmed = prompt.trim();
    if (!trimmed || aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    setIsPlaying(false);

    try {
      // Save automatic recovery snapshot before AI modifies timeline
      await createSnapshot(`قبل از دستور: ${trimmed.slice(0, 28)}`, "pre_ai");

      const keyframes = await extractKeyframes(
        videoRef.current,
        isDemoMode,
        duration,
        duration >= 1800 ? 4 : 5
      );

      const response = await fetch("/api/ai-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          channelMode,
          duration,
          targetMinutes,
          keepPriorities: priorities,
          videoTitle: projectName,
          segments: stateRef.current.segments.map((s) => ({
            start: s.start,
            end: s.end,
            keep: s.keep,
            label: s.label,
            protected: Boolean(s.protected),
          })),
          keyframes,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "خطا در دریافت برنامه تدوین.");
      }

      const aiSegments: VideoSegment[] = (data.segments || []).map(
        (s: Omit<VideoSegment, "id">, idx: number) => ({
          ...s,
          id: createSegmentId(`ai-${idx}`),
          order: idx,
        })
      );

      const mergedSegments = mergeAiSegmentsRespectingProtected(
        stateRef.current.segments,
        aiSegments.length > 0 ? aiSegments : stateRef.current.segments
      );

      commitState({
        ...stateRef.current,
        segments: mergedSegments,
        sfxEvents: Array.isArray(data.sfxEvents) ? data.sfxEvents : [],
        memeEvents: Array.isArray(data.memeEvents) ? data.memeEvents : [],
        textOverlays: Array.isArray(data.textOverlays) ? data.textOverlays : [],
        audioClips: stateRef.current.audioClips || [],
      });

      // Permission-first: store AI image proposals for user approval instead of auto-generating
      if (Array.isArray(data.imageSuggestions) && data.imageSuggestions.length > 0) {
        const proposals: ImageSuggestion[] = data.imageSuggestions.map(
          (
            sug: {
              title: string;
              reason: string;
              visualPrompt: string;
              caption: string;
              time: number;
              duration?: number;
              includeHosts?: boolean;
            },
            idx: number
          ) => ({
            id: createSegmentId(`isug-${idx}`),
            title: sug.title,
            reason: sug.reason,
            visualPrompt: sug.visualPrompt,
            caption: sug.caption,
            time: sug.time,
            duration: sug.duration || 3,
            includeHosts: Boolean(sug.includeHosts),
            status: "pending",
          })
        );
        setImageSuggestions((prev) => [
          ...proposals,
          ...prev.filter((p) => p.status !== "rejected"),
        ]);
        setImageModalOpen(true);
      }

      const firstKeep = mergedSegments.find((s) => s.keep);
      if (firstKeep) {
        setSelection({ type: "segment", id: firstKeep.id });
        seekTo(firstKeep.start);
      }

      setAiHistory((prev) => [
        {
          id: `hist-${Date.now()}`,
          prompt: trimmed,
          summary: data.summary || "تدوین انجام شد.",
          timestamp: getNowClock(),
        },
        ...prev.slice(0, 10),
      ]);
      setQuickPrompt("");
      setBottomView("segments");
      setMobileSection("segments");
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : "خطا در اجرای دستور تدوین.");
      setDesktopTab("ai");
      setMobileSection("ai");
    } finally {
      setAiLoading(false);
    }
  };

  // AE VFX Stack Handlers (all go through commitState for real Undo/Redo & autosave)
  const handleAddAevfx = (kind: AevfxKind) => {
    const start = Number(Math.max(0, Math.min(Math.max(0, duration - 1), currentTime)).toFixed(2));
    const end = Number(Math.min(duration, Math.max(start + 1.5, start + 4)).toFixed(2));
    const clip = createAevfxClip(kind, start, end);
    commitState((prev) => ({
      ...prev,
      aevfxClips: [...(prev.aevfxClips || []), clip],
    }));
    setPreviewAevfxClip(null);
    previewDirtyRef.current = true;
    showToast(`جلوه «${clip.label}» اضافه شد.`);
  };

  const handleUpdateAevfx = (id: string, patch: Partial<AevfxClip>) => {
    commitState((prev) => ({
      ...prev,
      aevfxClips: (prev.aevfxClips || []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
    previewDirtyRef.current = true;
  };

  const handleDeleteAevfx = (id: string) => {
    commitState((prev) => ({
      ...prev,
      aevfxClips: (prev.aevfxClips || []).filter((c) => c.id !== id),
    }));
    previewDirtyRef.current = true;
    showToast("جلوه AE حذف شد.");
  };

  const handleDuplicateAevfx = (id: string) => {
    const target = (stateRef.current.aevfxClips || []).find((c) => c.id === id);
    if (!target) return;
    const copy: AevfxClip = {
      ...target,
      id: `aevfx_copy_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: `${target.label} (کپی)`,
      start: Number(Math.min(Math.max(0, duration - 0.8), target.start + 0.5).toFixed(2)),
      end: Number(Math.min(duration, target.end + 0.5).toFixed(2)),
      keyframes: target.keyframes ? target.keyframes.map((k) => ({ ...k })) : [],
    };
    commitState((prev) => ({
      ...prev,
      aevfxClips: [...(prev.aevfxClips || []), copy],
    }));
    previewDirtyRef.current = true;
  };

  const handleApplyAevfxPreset = (preset: AevfxPreset) => {
    const start = Number(Math.max(0, Math.min(Math.max(0, duration - 1), currentTime)).toFixed(2));
    const end = Number(Math.min(duration, Math.max(start + 1.5, start + 4)).toFixed(2));
    const clip = createAevfxClip(preset.kind, start, end, {
      ...preset.params,
      label: preset.name,
    });
    commitState((prev) => ({
      ...prev,
      aevfxClips: [...(prev.aevfxClips || []), clip],
    }));
    previewDirtyRef.current = true;
    showToast(`پریست «${preset.name}» اعمال شد.`);
  };

  const handlePreviewAevfxChange = (clip: AevfxClip | null) => {
    setPreviewAevfxClip(clip);
    previewAevfxRef.current = clip;
    previewDirtyRef.current = true;
  };

  // Human-AI Co-Editing Director (calls /api/ai-director, shows 2-3 variants & conflicts modal before modifying state)
  const handleRunAiDirector = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setAiDirectorLoading(true);
    setAiError(null);
    setIsPlaying(false);
    try {
      const keyframes = await extractKeyframes(
        videoRef.current,
        isDemoMode,
        duration,
        duration >= 1800 ? 3 : 4
      );
      const response = await fetch("/api/ai-director", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          duration,
          channelMode,
          videoTitle: projectName,
          segments: stateRef.current.segments.map((s) => ({
            start: s.start,
            end: s.end,
            keep: s.keep,
            label: s.label,
            filter: s.filter,
            effect: s.effect,
            protected: Boolean(s.protected),
          })),
          activeAevfx: (stateRef.current.aevfxClips || []).map((v) => ({
            kind: v.kind,
            label: v.label,
            start: v.start,
            end: v.end,
          })),
          aiHistory: aiHistory.slice(0, 6).map((h) => ({ prompt: h.prompt, summary: h.summary })),
          keyframes,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "خطا در ارتباط با کارگردان هوشمند.");
      }
      if (!Array.isArray(data?.variants) || data.variants.length === 0) {
        throw new Error("نسخه پیشنهادی معتبری از کارگردان دریافت نشد.");
      }
      setAiDirectorPlan(data as AiDirectorPlan);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطا در اجرای کارگردان هوشمند.";
      setAiError(msg);
      showToast(msg);
      setDesktopTab("ai");
      setMobileSection("ai");
    } finally {
      setAiDirectorLoading(false);
    }
  };

  const handleApplyAiVariant = async (selection: {
    variant: AiEditVariant;
    applySegments: boolean;
    aevfxClips: AevfxClip[];
    sfxEvents: SfxEvent[];
    memeEvents: MemeEvent[];
    textOverlays: TextOverlay[];
  }) => {
    const planPrompt = aiDirectorPlan?.prompt || selection.variant.title;
    await createSnapshot(`قبل از کارگردان: ${selection.variant.title}`, "pre_ai");

    commitState((prev) => {
      const mergedSegments = selection.applySegments
        ? mergeAiSegmentsRespectingProtected(
            prev.segments,
            selection.variant.segments.map((s, idx) => ({
              ...s,
              id: s.id || createSegmentId(`dir-${idx}`),
              order: idx,
            }))
          )
        : prev.segments;

      return {
        ...prev,
        segments: mergedSegments,
        aevfxClips: [...(prev.aevfxClips || []), ...selection.aevfxClips],
        sfxEvents: [...prev.sfxEvents, ...selection.sfxEvents],
        memeEvents: [...prev.memeEvents, ...selection.memeEvents],
        textOverlays: [...prev.textOverlays, ...selection.textOverlays],
      };
    });

    setAiHistory((prev) => [
      {
        id: `dir-hist-${Date.now()}`,
        prompt: planPrompt,
        summary: `اعمال «${selection.variant.title}» (+${selection.aevfxClips.length} جلوه AE، +${selection.sfxEvents.length} صدا)`,
        timestamp: getNowClock(),
      },
      ...prev.slice(0, 10),
    ]);
    setAiDirectorPlan(null);
    setQuickPrompt("");
    previewDirtyRef.current = true;
    showToast(`نسخه «${selection.variant.title}» اعمال شد (امکان Undo فعال است).`);
  };

  // Photo Vault handlers (host, friend, topic) with MIME & size validation
  const handleTriggerPhotoAssetUpload = (role: PhotoAssetRole) => {
    pendingPhotoRoleRef.current = role;
    photoAssetInputRef.current?.click();
  };

  const handlePhotoAssetFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setSuggestError("فقط فایل‌های تصویری JPG، PNG یا WebP پشتیبانی می‌شوند.");
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      setSuggestError("حجم تصویر باید کمتر از ۴.۵ مگابایت باشد.");
      return;
    }
    const role = pendingPhotoRoleRef.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const defaultLabel =
        role === "host"
          ? "عکس من"
          : role === "friend"
          ? "عکس رفیقم"
          : file.name.replace(/\.[^/.]+$/, "").slice(0, 24) || "عکس موضوعی";
      const asset: PhotoAsset = {
        id: createSegmentId(`photo-${role}`),
        role,
        label: defaultLabel,
        dataUrl: reader.result,
      };
      setSuggestError(null);
      setPhotoAssets((prev) =>
        role === "topic"
          ? [asset, ...prev].slice(0, 12)
          : [asset, ...prev.filter((p) => p.role !== role)]
      );
    };
    reader.readAsDataURL(file);
  };

  const handleInsertPhotoAsset = (asset: PhotoAsset) => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 3).toFixed(2));
    const ev: MemeEvent = {
      id: createSegmentId("uimg"),
      start,
      end,
      memeId: "custom",
      caption: asset.label.slice(0, 28),
      x: 0.28,
      y: 0.34,
      scale: 0.92,
      animation: "pop",
      customImageUrl: asset.dataUrl,
    };
    commitState((prev) => ({ ...prev, memeEvents: [...prev.memeEvents, ev] }));
    setSelection({ type: "meme", id: ev.id });
  };

  const handleDeletePhotoAsset = (id: string) => {
    setPhotoAssets((prev) => prev.filter((p) => p.id !== id));
  };

  // Permission-first AI Image Suggestion handlers
  const handleRequestImageSuggestions = async (note: string) => {
    if (suggestLoading) return;
    setSuggestLoading(true);
    setSuggestError(null);
    try {
      const response = await fetch("/api/suggest-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelMode,
          videoTitle: projectName,
          duration,
          topicNote: note,
          hasHostPhotos: photoAssets.some((p) => p.role !== "topic"),
          segments: stateRef.current.segments.map((s) => ({
            start: s.start,
            end: s.end,
            label: s.label,
            keep: s.keep,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "خطا در دریافت پیشنهاد عکس.");
      }
      const next: ImageSuggestion[] = Array.isArray(data.suggestions)
        ? data.suggestions.map(
            (
              sug: {
                title: string;
                reason: string;
                visualPrompt: string;
                caption: string;
                time: number;
                duration?: number;
                includeHosts?: boolean;
              },
              idx: number
            ) => ({
              id: createSegmentId(`sug-${idx}`),
              title: sug.title,
              reason: sug.reason,
              visualPrompt: sug.visualPrompt,
              caption: sug.caption,
              time: sug.time,
              duration: sug.duration || 3,
              includeHosts: Boolean(sug.includeHosts),
              status: "pending",
            })
          )
        : [];
      if (next.length === 0) {
        setSuggestError("پیشنهاد جدیدی برگردانده نشد. موضوع را کمی واضح‌تر بنویس.");
      } else {
        setImageSuggestions((prev) => [
          ...next,
          ...prev.filter((p) => p.status !== "rejected"),
        ]);
      }
    } catch (err: unknown) {
      setSuggestError(
        err instanceof Error ? err.message : "خطا در دریافت پیشنهاد عکس."
      );
    } finally {
      setSuggestLoading(false);
    }
  };

  const handleUpdateImageSuggestion = (
    id: string,
    patch: Partial<ImageSuggestion>
  ) => {
    setImageSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const handleRejectImageSuggestion = (id: string) => {
    setImageSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "rejected" } : s))
    );
  };

  const handleApproveImageSuggestion = async (suggestion: ImageSuggestion) => {
    handleUpdateImageSuggestion(suggestion.id, {
      status: "generating",
      error: undefined,
    });
    try {
      const referenceImages = suggestion.includeHosts
        ? photoAssets
            .filter((p) => p.role === "host" || p.role === "friend")
            .slice(0, 2)
            .map((p) => ({
              dataUrl: p.dataUrl,
              role: p.role,
              label: p.label,
            }))
        : [];

      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approved: true,
          visualPrompt: suggestion.visualPrompt,
          referenceImages,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.imageUrl) {
        throw new Error(data?.error || "ساخت تصویر ناموفق بود.");
      }

      const start = Number(
        Math.max(0, Math.min(duration - 0.8, suggestion.time)).toFixed(2)
      );
      const end = Number(
        Math.min(duration, start + Math.max(1.8, Math.min(8, suggestion.duration || 3))).toFixed(2)
      );
      const ev: MemeEvent = {
        id: createSegmentId("aiimg"),
        start,
        end,
        memeId: "custom",
        caption: suggestion.caption.slice(0, 32),
        x: 0.25,
        y: 0.3,
        scale: 0.95,
        animation: "pop",
        customImageUrl: data.imageUrl,
      };
      commitState((prev) => ({
        ...prev,
        memeEvents: [...prev.memeEvents, ev],
      }));
      setSelection({ type: "meme", id: ev.id });
      seekTo(start);
      handleUpdateImageSuggestion(suggestion.id, {
        status: "added",
        error: undefined,
      });
    } catch (err: unknown) {
      handleUpdateImageSuggestion(suggestion.id, {
        status: "pending",
        error:
          err instanceof Error
            ? err.message
            : "خطا در ساخت تصویر. کلید API یا اعتبار سرویس را بررسی کنید.",
      });
    }
  };

  // Safe Persian Subtitle generation (skips full WAV decode on giant 3-hour files!)
  const handleGenerateAiSubtitles = async (
    style: TextStyleId,
    topicHint: string
  ) => {
    if (subLoading) return;
    setSubLoading(true);
    setSubError(null);

    try {
      let audioBase64: string | undefined;
      let mimeType: string | undefined;

      const isTooLargeForBrowserDecode =
        !isDemoMode && videoFile && (videoFile.size > 60 * 1024 * 1024 || duration > 300);

      if (!isDemoMode && videoFile && !isTooLargeForBrowserDecode) {
        try {
          const extracted = await extractAudioWavBase64(videoFile, 90);
          audioBase64 = extracted.base64;
          mimeType = extracted.mimeType;
        } catch {
          if (!topicHint.trim()) {
            throw new Error(
              "استخراج صدا از این فایل ممکن نشد. می‌توانید فایل SRT آپلود کنید یا موضوع ویدیو را بنویسید."
            );
          }
        }
      }

      const response = await fetch("/api/ai-subtitles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          duration: Math.min(duration, 1800),
          style,
          topicHint: isTooLargeForBrowserDecode || isDemoMode ? topicHint : topicHint || projectName,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "خطا در تولید زیرنویس فارسی.");
      }

      const newSubs: TextOverlay[] = Array.isArray(data.subtitles)
        ? data.subtitles
        : [];
      if (newSubs.length === 0) throw new Error("زیرنویسی تولید نشد.");

      commitState((prev) => ({
        ...prev,
        textOverlays: [...prev.textOverlays, ...newSubs],
      }));
      setSelection({ type: "text", id: newSubs[0].id });
      seekTo(newSubs[0].start);
    } catch (err: unknown) {
      setSubError(err instanceof Error ? err.message : "خطا در ساخت زیرنویس.");
    } finally {
      setSubLoading(false);
    }
  };

  const handleImportSrt = async (file: File, style: TextStyleId) => {
    try {
      const content = await file.text();
      const parsed = parseSrtToOverlays(content, duration, style);
      if (parsed.length === 0) {
        setSubError("فایل SRT معتبر نیست.");
        return;
      }
      setSubError(null);
      commitState((prev) => ({
        ...prev,
        textOverlays: [...prev.textOverlays, ...parsed],
      }));
      seekTo(parsed[0].start);
    } catch {
      setSubError("خواندن فایل SRT ناموفق بود.");
    }
  };

  // Segment CRUD + non-destructive restore + AI lock & reordering
  const handleToggleKeepSegment = (id: string) => {
    commitState((prev) => {
      const target = prev.segments.find((s) => s.id === id);
      if (!target) return prev;
      const next = prev.segments.map((s) =>
        s.id === id ? { ...s, keep: !s.keep } : s
      );
      if (next.every((s) => !s.keep)) return prev;
      return { ...prev, segments: next };
    });
  };

  const handleToggleProtectSegment = (id: string) => {
    commitState((prev) => ({
      ...prev,
      segments: prev.segments.map((s) =>
        s.id === id ? { ...s, protected: !s.protected } : s
      ),
    }));
  };

  const handleMoveSegment = (id: string, direction: "up" | "down") => {
    commitState((prev) => ({
      ...prev,
      segments: reorderSegment(prev.segments, id, direction),
    }));
  };

  const handleAddManualRange = (
    fromSec: number,
    toSec: number,
    mode: "remove" | "keep",
    label: string,
    category: SegmentCategory
  ) => {
    commitState((prev) => {
      let updated = splitSegmentsAt(prev.segments, fromSec);
      updated = splitSegmentsAt(updated, toSec);
      const mapped = updated.map((seg) => {
        const mid = (seg.start + seg.end) / 2;
        if (mid >= fromSec && mid <= toSec) {
          return { ...seg, keep: mode === "keep", label, category };
        }
        return seg;
      });
      if (mapped.every((s) => !s.keep)) return prev;
      return { ...prev, segments: mapped };
    });
  };

  const handleUpdateCategory = (id: string, category: SegmentCategory) => {
    commitState((prev) => ({
      ...prev,
      segments: prev.segments.map((s) => (s.id === id ? { ...s, category } : s)),
    }));
  };

  const handleUpdateCamMode = (id: string, camMode: CameraMode) => {
    commitState((prev) => ({
      ...prev,
      segments: prev.segments.map((s) => (s.id === id ? { ...s, camMode } : s)),
    }));
  };

  const handleUpdateSegment = (id: string, patch: Partial<VideoSegment>) => {
    commitState((prev) => {
      const next = prev.segments.map((s) => (s.id === id ? { ...s, ...patch } : s));
      if (next.every((s) => !s.keep)) return prev;
      return { ...prev, segments: next };
    });
  };

  const handleApplySpeedRampAll = (
    ramp: SpeedRampConfig | undefined,
    speed: number
  ) => {
    commitState((prev) => ({
      ...prev,
      segments: prev.segments.map((s) => ({
        ...s,
        speed,
        speedRamp: ramp
          ? {
              ...ramp,
              points: ramp.points.map((p) => ({ ...p })),
            }
          : undefined,
      })),
    }));
  };

  const handleOpenSpeedRamp = (id: string) => {
    setSelection({ type: "segment", id });
    setRequestedToolSubTab("speed");
    setDesktopTab("tools");
    setMobileSection("tools");
  };

  const handleKeepOnlySegment = (id: string) => {
    commitState((prev) => ({
      ...prev,
      segments: prev.segments.map((s) => ({ ...s, keep: s.id === id })),
    }));
    const seg = state.segments.find((s) => s.id === id);
    if (seg) seekTo(seg.start);
  };

  const handleRestoreAllSegments = () => {
    commitState((prev) => ({
      ...prev,
      segments: prev.segments.map((s) => ({ ...s, keep: true })),
    }));
  };

  const handleAddSfx = (
    sfxId: SfxId,
    label: string,
    options?: { volume?: number; durationScale?: number; synthSpec?: CustomSynthSfxSpec }
  ) => {
    const vol = options?.volume ?? 0.8;
    const durScale = options?.durationScale ?? 1;
    sfxEngine.play(sfxId, vol, durScale, undefined, options?.synthSpec);
    const ev: SfxEvent = {
      id: createSegmentId("sfx"),
      time: Number(Math.max(0, Math.min(duration - 0.1, currentTime)).toFixed(2)),
      sfxId,
      volume: vol,
      durationScale: durScale,
      synthSpec: options?.synthSpec,
      label: label || SFX_PRESETS.find((p) => p.id === sfxId)?.name || sfxId,
    };
    commitState((prev) => ({ ...prev, sfxEvents: [...prev.sfxEvents, ev] }));
  };

  const handleDuplicateSegment = (id: string) => {
    const res = duplicateSegment(stateRef.current.segments, id);
    if (!res.newId) return;
    commitState((prev) => ({ ...prev, segments: res.segments }));
    setSelection({ type: "segment", id: res.newId });
    showToast("یک کپی از بخش انتخاب‌شده ساخته شد.");
  };

  const handleFreezeFrameSegment = (id: string, freezeAt?: number) => {
    commitState((prev) => ({
      ...prev,
      segments: toggleFreezeFrameSegment(prev.segments, id, freezeAt ?? currentTimeRef.current),
    }));
    showToast("حالت فریز فریم روی این بخش تغییر کرد.");
  };

  const handleToggleReverseSegment = (id: string) => {
    commitState((prev) => ({
      ...prev,
      segments: toggleReverseSegment(prev.segments, id),
    }));
    showToast("حالت پخش معکوس (Reverse) روی این بخش تغییر کرد.");
  };

  const handleRippleDeleteSegment = (id: string) => {
    const res = rippleDeleteSegment(stateRef.current.segments, id);
    if (!res.removed) {
      showToast("حداقل یک بخش باید در ویدیو باقی بماند.");
      return;
    }
    commitState((prev) => ({ ...prev, segments: res.segments }));
    if (selection?.type === "segment" && selection.id === id) {
      setSelection(res.segments[0] ? { type: "segment", id: res.segments[0].id } : null);
    }
    showToast("بخش به‌طور کامل حذف شد و شکاف آن بسته شد (Ripple Delete).");
  };

  const handleReplaceSegmentMedia = (id: string) => {
    const seg = stateRef.current.segments.find((s) => s.id === id);
    if (!seg) return;
    setReplaceModalSeg({ id, label: seg.sourceLabel || seg.label });
  };

  const handleExtractAudioFromVideo = async () => {
    if (isDemoMode || !videoFile) {
      showToast("برای استخراج صدا ابتدا یک فایل ویدیویی واقعی بارگذاری کنید.");
      return;
    }
    try {
      showToast("در حال استخراج صدای ویدیو...");
      const wavRes = await extractAudioWavBase64(videoFile, Math.min(300, Math.ceil(duration)));
      const binStr = atob(wavRes.base64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const blob = new Blob([bytes], { type: wavRes.mimeType });
      const file = new File([blob], `${projectName}_audio.wav`, { type: wavRes.mimeType });
      const url = URL.createObjectURL(file);
      const clipId = createSegmentId("aud");
      const savedRef = await saveMediaToOpfs(file, {
        id: clipId,
        kind: "audio_clip",
        name: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        durationSec: wavRes.durationSec,
      });
      audioBlobCacheRef.current.set(clipId, file);
      if (savedRef) {
        setMediaRefs((prev) => ({
          ...prev,
          audioClips: [...(prev.audioClips || []), savedRef],
        }));
      }
      const clip: AudioClip = {
        id: clipId,
        name: "صدای استخراج‌شده از ویدیو",
        start: 0,
        duration: Number(wavRes.durationSec.toFixed(2)),
        trimStart: 0,
        volume: 1,
        mediaRefId: savedRef?.id,
        objectUrl: url,
        extractedFromVideo: true,
      };
      commitState((prev) => ({
        ...prev,
        audioClips: [...(prev.audioClips || []), clip],
        segments: prev.segments.map((s) => ({
          ...s,
          audioFx: { ...(s.audioFx || {}), muted: true },
        })),
      }));
      setSelection({ type: "audio", id: clipId });
      showToast("صدای ویدیو روی لایه جداگانه قرار گرفت و آماده ویرایش است.");
    } catch {
      showToast("استخراج صدا از این فایل ویدیویی ناموفق بود.");
    }
  };

  const handleToggleFavorite = (bucket: keyof LibraryFavorites, id: string) => {
    setFavorites((prev) => toggleFavoriteItem(prev, bucket, id));
  };

  const handleSaveSynthSfx = (spec: CustomSynthSfxSpec) => {
    setCustomSynthSfxList((prev) => {
      const next = [spec, ...prev.filter((s) => s.id !== spec.id)];
      saveCustomSynthSfxList(next);
      return next;
    });
    showToast(`افکت صوتی «${spec.name}» در کتابخانه ذخیره شد.`);
  };

  const handleDeleteSynthSfx = (id: string) => {
    setCustomSynthSfxList((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveCustomSynthSfxList(next);
      return next;
    });
  };

  const handleTriggerGoalFx = (team: "our" | "opponent") => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 3.2).toFixed(2));
    const isOur = team === "our";
    const ov: AnimatedOverlayClip = {
      id: createSegmentId("aov"),
      trackId: DEFAULT_TRACK_IDS.overlay,
      kind: isOur ? "goal_our_team" : "goal_opponent",
      label: isOur ? "گل تیم ما! (جشن)" : "گل حریف! (شوک)",
      start,
      end,
      intensity: 1,
      opacity: 0.96,
      color: isOur ? "#FBBF24" : "#EF4444",
      x: 0.5,
      y: 0.5,
      scale: 1,
    };
    const sfxId: SfxId = isOur ? "goal_horn" : "sad_fail_buzz";
    const sfxEv: SfxEvent = {
      id: createSegmentId("sfx"),
      time: start,
      sfxId,
      volume: 0.9,
      label: isOur ? "بوق استادیوم (گل!)" : "بوق باخت / گل حریف",
    };
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks),
      animatedOverlays: [...(prev.animatedOverlays || []), ov],
      sfxEvents: [...prev.sfxEvents, sfxEv],
    }));
    sfxEngine.play(sfxId, 0.85);
    setSelection({ type: "overlay", id: ov.id });
    showToast(
      isOur
        ? "افکت جشن گل تیم ما + بوق استادیوم اضافه شد!"
        : "افکت شوک گل حریف + بوق خطا اضافه شد!"
    );
  };

  const handleUploadCustomSfx = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    let audioDur = 1.5;
    try {
      const probe = new Audio();
      probe.preload = "metadata";
      probe.src = objectUrl;
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        probe.addEventListener("loadedmetadata", done, { once: true });
        probe.addEventListener("error", done, { once: true });
        setTimeout(done, 1500);
      });
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        audioDur = Math.max(0.1, probe.duration);
      }
    } catch {
      // keep fallback duration
    }
    const id = createSegmentId("csfx");
    customSfxBlobCacheRef.current.set(id, file);
    const asset: CustomSfxAsset = {
      id,
      name: file.name.replace(/\.[^/.]+$/, "").slice(0, 40) || "افکت سفارشی",
      duration: Number(audioDur.toFixed(2)),
      mimeType: file.type || "audio/mpeg",
      sizeBytes: file.size,
      objectUrl,
      createdAt: Date.now(),
    };
    commitState((prev) => ({
      ...prev,
      customSfxAssets: [asset, ...(prev.customSfxAssets || [])],
    }));
    sfxEngine.play("custom", 0.85, 1, objectUrl);
  };

  const handleAddCustomSfxEvent = (asset: CustomSfxAsset, volume = 0.85) => {
    if (asset.objectUrl) {
      sfxEngine.play("custom", volume, 1, asset.objectUrl);
    }
    const ev: SfxEvent = {
      id: createSegmentId("sfx"),
      time: Number(Math.max(0, Math.min(duration - 0.1, currentTime)).toFixed(2)),
      sfxId: "custom",
      volume,
      label: asset.name,
      customAudioRefId: asset.id,
      customAudioUrl: asset.objectUrl,
    };
    commitState((prev) => ({ ...prev, sfxEvents: [...prev.sfxEvents, ev] }));
  };

  const handleDeleteCustomSfx = (assetId: string) => {
    const existing = stateRef.current.customSfxAssets?.find((a) => a.id === assetId);
    if (existing?.objectUrl) {
      sfxEngine.clearCustomCache(existing.objectUrl);
      URL.revokeObjectURL(existing.objectUrl);
    }
    customSfxBlobCacheRef.current.delete(assetId);
    commitState((prev) => ({
      ...prev,
      customSfxAssets: (prev.customSfxAssets || []).filter((a) => a.id !== assetId),
      sfxEvents: prev.sfxEvents.filter((s) => s.customAudioRefId !== assetId),
    }));
  };

  const handleApplyStylePreset = (
    preset: EditingStylePreset,
    scope: "segment" | "all",
    flags: PresetApplyFlags
  ) => {
    commitState((prev) => {
      const next = applyEditingStylePresetToState(
        { ...prev, tracks: ensureTracks(prev.tracks) },
        preset,
        {
          scope,
          targetSegmentId: activeSegment?.id,
          playheadTime: currentTimeRef.current,
          duration: durationRef.current,
          ...flags,
          idFactory: createSegmentId,
          overlayTrackId: DEFAULT_TRACK_IDS.overlay,
          sfxTrackId: DEFAULT_TRACK_IDS.sfx,
          textTrackId: DEFAULT_TRACK_IDS.text,
        }
      );
      return next;
    });
    if (flags.addSfx) {
      sfxEngine.play(preset.sfxPrimary, 0.78);
    }
  };

  const handleAddMeme = (
    memeId: Exclude<MemeId, "custom">,
    caption: string,
    suggestedSfx?: SfxId
  ) => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 2.6).toFixed(2));
    const ev: MemeEvent = {
      id: createSegmentId("meme"),
      start,
      end,
      memeId,
      caption,
      x: 0.24,
      y: 0.3,
      scale: 0.88,
      animation: "pop",
    };
    commitState((prev) => ({
      ...prev,
      memeEvents: [...prev.memeEvents, ev],
      sfxEvents: suggestedSfx
        ? [
            ...prev.sfxEvents,
            {
              id: createSegmentId("sfx"),
              time: start,
              sfxId: suggestedSfx,
              volume: 0.72,
              label:
                SFX_PRESETS.find((p) => p.id === suggestedSfx)?.name || suggestedSfx,
            },
          ]
        : prev.sfxEvents,
    }));
    if (suggestedSfx) sfxEngine.play(suggestedSfx, 0.7);
  };

  const handleUploadCustomMeme = (dataUrl: string, label: string) => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 2.5).toFixed(2));
    const ev: MemeEvent = {
      id: createSegmentId("cmeme"),
      start,
      end,
      memeId: "custom",
      caption: label.slice(0, 28),
      x: 0.28,
      y: 0.36,
      scale: 0.9,
      animation: "pop",
      customImageUrl: dataUrl,
    };
    commitState((prev) => ({ ...prev, memeEvents: [...prev.memeEvents, ev] }));
  };

  const handleAddText = (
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
  ) => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 3).toFixed(2));
    const ov: TextOverlay = {
      id: createSegmentId("txt"),
      start,
      end,
      text,
      style,
      x: 0.5,
      y:
        options?.y ??
        (style === "meme_top" ? 0.14 : style === "cinematic_title" ? 0.5 : 0.82),
      scale: options?.scale ?? 1,
      customColor: options?.customColor,
      fontFamily: options?.fontFamily,
      shadowColor: options?.shadowColor,
      shadowBlur: options?.shadowBlur,
      strokeColor: options?.strokeColor,
      strokeWidth: options?.strokeWidth,
      bgColor: options?.bgColor,
      gradientTo: options?.gradientTo,
      animSpeed: options?.animSpeed,
      opacity: options?.opacity,
      animIn: options?.animIn ?? "pop",
      animOut: options?.animOut ?? "fade",
      animDuration: options?.animDuration ?? 0.28,
      animIntensity: options?.animIntensity ?? 1,
      rotation: options?.rotation ?? 0,
      motionKeyframes: options?.motionKeyframes,
    };
    commitState((prev) => ({ ...prev, textOverlays: [...prev.textOverlays, ov] }));
    setSelection({ type: "text", id: ov.id });
  };

  const handleUpdateText = (id: string, patch: Partial<TextOverlay>) => {
    commitState((prev) => ({
      ...prev,
      textOverlays: prev.textOverlays.map((t) =>
        t.id === id ? { ...t, ...patch } : t
      ),
    }));
  };

  const handleDeleteText = (id: string) => {
    commitState((prev) => ({
      ...prev,
      textOverlays: prev.textOverlays.filter((t) => t.id !== id),
    }));
    if (selection?.type === "text" && selection.id === id) {
      setSelection(null);
    }
  };

  // Multi-track & Proxy handlers
  const handleUpdateTrack = (trackId: string, patch: Partial<TimelineTrackConfig>) => {
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks).map((t) =>
        t.id === trackId ? { ...t, ...patch } : t
      ),
    }));
  };

  const handleReorderTrack = (trackId: string, direction: "up" | "down") => {
    commitState((prev) => ({
      ...prev,
      tracks: reorderTracks(ensureTracks(prev.tracks), trackId, direction),
    }));
  };

  const handleMoveClip = (
    type: Exclude<NonNullable<SelectionTarget>["type"], "segment">,
    id: string,
    start: number,
    end: number
  ) => {
    setState((prev) => {
      if (type === "audio") {
        return {
          ...prev,
          audioClips: (prev.audioClips || []).map((c) =>
            c.id === id ? { ...c, start, duration: Number(Math.max(0.3, end - start).toFixed(2)) } : c
          ),
        };
      }
      if (type === "broll") {
        return {
          ...prev,
          videoOverlayClips: (prev.videoOverlayClips || []).map((c) =>
            c.id === id ? { ...c, start, end } : c
          ),
        };
      }
      if (type === "overlay") {
        return {
          ...prev,
          animatedOverlays: (prev.animatedOverlays || []).map((c) =>
            c.id === id ? { ...c, start, end } : c
          ),
        };
      }
      if (type === "fx") {
        return {
          ...prev,
          fxClips: (prev.fxClips || []).map((c) => (c.id === id ? { ...c, start, end } : c)),
        };
      }
      if (type === "transition") {
        return {
          ...prev,
          transitionClips: (prev.transitionClips || []).map((c) =>
            c.id === id ? { ...c, start, end } : c
          ),
        };
      }
      if (type === "meme") {
        return {
          ...prev,
          memeEvents: prev.memeEvents.map((c) => (c.id === id ? { ...c, start, end } : c)),
        };
      }
      if (type === "text") {
        return {
          ...prev,
          textOverlays: prev.textOverlays.map((c) => (c.id === id ? { ...c, start, end } : c)),
        };
      }
      return prev;
    });
  };

  const handleAddBrollDemoOrUpload = () => {
    // Let users immediately add a B-roll layer clip (and upload real B-roll video via hidden input)
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 3.5).toFixed(2));
    const clip: OverlayVideoClip = {
      id: createSegmentId("broll"),
      trackId: DEFAULT_TRACK_IDS.broll,
      name: `کلیپ B-roll ${(state.videoOverlayClips?.length || 0) + 1}`,
      start,
      end,
      trimStart: 0,
      sourceDuration: 3.5,
      x: 0.74,
      y: 0.24,
      width: 0.32,
      opacity: 0.96,
      volume: 0.8,
      isDemoPattern: true,
      accentColor: "#38BDF8",
    };
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks),
      videoOverlayClips: [...(prev.videoOverlayClips || []), clip],
    }));
    setSelection({ type: "broll", id: clip.id });
  };

  const handleBrollFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    let dur = 5;
    try {
      dur = await new Promise<number>((resolve) => {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.src = url;
        const done = (val: number) => {
          v.src = "";
          resolve(val);
        };
        const timer = window.setTimeout(() => done(5), 4000);
        v.onloadedmetadata = () => {
          window.clearTimeout(timer);
          done(Math.max(0.5, Number(v.duration) || 5));
        };
        v.onerror = () => {
          window.clearTimeout(timer);
          done(5);
        };
      });
    } catch {
      dur = 5;
    }
    const id = createSegmentId("broll");
    brollBlobCacheRef.current.set(id, file);
    const savedRef =
      file.size <= MAX_OPFS_AUTO_COPY_BYTES
        ? await saveMediaToOpfs(file, {
            id,
            kind: "broll_video",
            name: file.name,
            mimeType: file.type || "video/mp4",
            sizeBytes: file.size,
            durationSec: dur,
          })
        : null;
    if (savedRef) {
      setMediaRefs((prev) => ({
        ...prev,
        brollVideos: [...(prev.brollVideos || []), savedRef],
      }));
    }
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + Math.min(6, dur)).toFixed(2));
    const clip: OverlayVideoClip = {
      id,
      trackId: DEFAULT_TRACK_IDS.broll,
      name: file.name.replace(/\.[^/.]+$/, "").slice(0, 32),
      start,
      end,
      trimStart: 0,
      sourceDuration: dur,
      x: 0.24,
      y: 0.28,
      width: 0.34,
      opacity: 1,
      volume: 0.75,
      mediaRefId: savedRef?.id,
      objectUrl: url,
      isDemoPattern: false,
      accentColor: "#38BDF8",
    };
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks),
      videoOverlayClips: [...(prev.videoOverlayClips || []), clip],
    }));
    setSelection({ type: "broll", id });
  };

  const handleAddAnimatedOverlay = (kind: AnimatedOverlayKind) => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 3).toFixed(2));
    const labelMap: Record<AnimatedOverlayKind, string> = {
      goal_our_team: "گل تیم ما (جشن طلایی)",
      goal_opponent: "گل تیم حریف (شوک قرمز)",
      var_check: "بررسی VAR",
      red_card_flash: "کارت قرمز!",
      trophy_rain: "باران جام و ستاره",
      gaming_killfeed: "اعلان کیل/امتیاز گیم",
      comic_shock_lines: "خطوط شوک انیمه",
      rec_badge: "نشان REC",
      confetti: "کاغذ رنگی",
      speed_lines: "خطوط سرعت",
      light_leak: "نور سینمایی",
      floating_hearts: "قلب شناور",
      pulse_ring: "حلقه موجی",
      matrix_rain: "باران دیجیتال",
      smoke_plume: "توده دود",
      lightning_bolt: "صاعقه الکتریکی",
      explosion_burst: "موج انفجار",
      magic_particles: "ذرات نورانی",
      cartoon_burst: "انفجار کمیک",
      arrow_pointer: "فلش متحرک",
      highlight_circle: "دایره هایلایت",
      highlight_box: "کادر هایلایت",
    };
    const ov: AnimatedOverlayClip = {
      id: createSegmentId("aov"),
      trackId: DEFAULT_TRACK_IDS.overlay,
      kind,
      label: labelMap[kind] || kind,
      start,
      end,
      opacity: 0.9,
      intensity: 1,
      x: 0.5,
      y: 0.45,
      targetX: 0.5,
      targetY: 0.45,
      scale: 1,
      rotation: kind === "arrow_pointer" ? -135 : 0,
    };
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks),
      animatedOverlays: [...(prev.animatedOverlays || []), ov],
    }));
    setSelection({ type: "overlay", id: ov.id });
  };

  const handleAddAnimatedOverlayWithOptions = (
    kind: AnimatedOverlayKind,
    options?: Partial<AnimatedOverlayClip>
  ) => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 2.6).toFixed(2));
    const ov: AnimatedOverlayClip = {
      id: createSegmentId("aov"),
      trackId: DEFAULT_TRACK_IDS.overlay,
      kind,
      label: options?.label || kind,
      start,
      end,
      opacity: options?.opacity ?? 0.92,
      intensity: options?.intensity ?? 1,
      color: options?.color,
      x: options?.x ?? 0.5,
      y: options?.y ?? 0.45,
      targetX: options?.targetX ?? options?.x ?? 0.5,
      targetY: options?.targetY ?? options?.y ?? 0.45,
      scale: options?.scale ?? 1,
      rotation: options?.rotation ?? (kind === "arrow_pointer" ? -135 : 0),
    };
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks),
      animatedOverlays: [...(prev.animatedOverlays || []), ov],
    }));
    setSelection({ type: "overlay", id: ov.id });
  };

  const handleAddFxClip = (effect: EffectId, intensity = 1) => {
    const start = Number(Math.max(0, Math.min(duration - 0.8, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 2.4).toFixed(2));
    const fxPresetName = EFFECT_PRESETS.find((e) => e.id === effect)?.name || effect;
    const fx: FxLayerClip = {
      id: createSegmentId("fx"),
      trackId: DEFAULT_TRACK_IDS.fx,
      effect,
      label: `افکت: ${fxPresetName}`,
      start,
      end,
      intensity,
    };
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks),
      fxClips: [...(prev.fxClips || []), fx],
    }));
    setSelection({ type: "fx", id: fx.id });
  };

  const handleAddTransitionClip = (transition: TransitionId) => {
    const start = Number(Math.max(0, Math.min(duration - 0.5, currentTime)).toFixed(2));
    const end = Number(Math.min(duration, start + 0.8).toFixed(2));
    const tr: TransitionClip = {
      id: createSegmentId("tr"),
      trackId: DEFAULT_TRACK_IDS.transition,
      transition,
      label: `ترنزیشن ${transition}`,
      start,
      end,
    };
    commitState((prev) => ({
      ...prev,
      tracks: ensureTracks(prev.tracks),
      transitionClips: [...(prev.transitionClips || []), tr],
    }));
    setSelection({ type: "transition", id: tr.id });
  };

  const handleSplitSelectedAtPlayhead = () => {
    const t = currentTimeRef.current;
    const sel = selection;
    commitState((prev) => {
      if (sel?.type === "audio" && !isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.audioMusic)) {
        return { ...prev, audioClips: splitAudioClipAt(prev.audioClips || [], sel.id, t) };
      }
      if (sel?.type === "broll" && !isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.broll)) {
        return {
          ...prev,
          videoOverlayClips: splitRangeClipAt(prev.videoOverlayClips || [], sel.id, t, "broll"),
        };
      }
      if (sel?.type === "overlay" && !isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.overlay)) {
        return {
          ...prev,
          animatedOverlays: splitRangeClipAt(prev.animatedOverlays || [], sel.id, t, "aov"),
        };
      }
      if (sel?.type === "fx" && !isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.fx)) {
        return { ...prev, fxClips: splitRangeClipAt(prev.fxClips || [], sel.id, t, "fx") };
      }
      if (sel?.type === "transition" && !isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.transition)) {
        return {
          ...prev,
          transitionClips: splitRangeClipAt(prev.transitionClips || [], sel.id, t, "tr"),
        };
      }
      if (sel?.type === "text" && !isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.text)) {
        return { ...prev, textOverlays: splitRangeClipAt(prev.textOverlays, sel.id, t, "txt") };
      }
      if (sel?.type === "meme" && !isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.image)) {
        return { ...prev, memeEvents: splitRangeClipAt(prev.memeEvents, sel.id, t, "meme") };
      }
      if (!isTrackLocked(prev.tracks, DEFAULT_TRACK_IDS.video)) {
        return { ...prev, segments: splitSegmentsAt(prev.segments, t) };
      }
      return prev;
    });
  };

  const handleDeleteSelected = () => {
    if (!selection) return;
    if (selection.type === "segment") {
      if (!isTrackLocked(state.tracks, DEFAULT_TRACK_IDS.video)) {
        handleToggleKeepSegment(selection.id);
      }
      return;
    }
    commitState((prev) => deleteClipFromEditorState(prev, selection));
    setSelection(null);
  };

  const handleDeleteSelectedPermanent = () => {
    if (!selection) return;
    if (selection.type === "segment") {
      if (isTrackLocked(state.tracks, DEFAULT_TRACK_IDS.video)) {
        showToast("لایه ویدیو قفل است.");
        return;
      }
      handleRippleDeleteSegment(selection.id);
      return;
    }
    commitState((prev) => deleteClipFromEditorState(prev, selection));
    setSelection(null);
    showToast("مورد انتخاب‌شده پاک شد.");
  };

  const handleUpdateSfxEvent = (id: string, patch: Partial<SfxEvent>) => {
    commitState((prev) => ({
      ...prev,
      sfxEvents: prev.sfxEvents.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleDuplicateSelected = () => {
    if (!selection) return;
    if (selection.type === "segment") {
      handleDuplicateSegment(selection.id);
      return;
    }
    const offset = 1;
    const dur = Math.max(1, duration);
    commitState((prev) => {
      if (selection.type === "text") {
        const orig = prev.textOverlays.find((x) => x.id === selection.id);
        if (!orig) return prev;
        const len = Math.max(0.5, orig.end - orig.start);
        const start = Math.min(dur - 0.5, orig.start + offset);
        return {
          ...prev,
          textOverlays: [...prev.textOverlays, { ...orig, id: createSegmentId("txt"), start, end: Math.min(dur, start + len) }],
        };
      }
      if (selection.type === "meme") {
        const orig = prev.memeEvents.find((x) => x.id === selection.id);
        if (!orig) return prev;
        const len = Math.max(0.5, orig.end - orig.start);
        const start = Math.min(dur - 0.5, orig.start + offset);
        return {
          ...prev,
          memeEvents: [...prev.memeEvents, { ...orig, id: createSegmentId("mem"), start, end: Math.min(dur, start + len) }],
        };
      }
      if (selection.type === "audio") {
        const orig = (prev.audioClips || []).find((x) => x.id === selection.id);
        if (!orig) return prev;
        return {
          ...prev,
          audioClips: [...(prev.audioClips || []), { ...orig, id: createSegmentId("aud"), start: Math.min(dur - 0.5, orig.start + offset) }],
        };
      }
      if (selection.type === "broll") {
        const orig = (prev.videoOverlayClips || []).find((x) => x.id === selection.id);
        if (!orig) return prev;
        const len = Math.max(0.5, orig.end - orig.start);
        const start = Math.min(dur - 0.5, orig.start + offset);
        return {
          ...prev,
          videoOverlayClips: [...(prev.videoOverlayClips || []), { ...orig, id: createSegmentId("broll"), start, end: Math.min(dur, start + len) }],
        };
      }
      if (selection.type === "overlay") {
        const orig = (prev.animatedOverlays || []).find((x) => x.id === selection.id);
        if (!orig) return prev;
        const len = Math.max(0.5, orig.end - orig.start);
        const start = Math.min(dur - 0.5, orig.start + offset);
        return {
          ...prev,
          animatedOverlays: [...(prev.animatedOverlays || []), { ...orig, id: createSegmentId("ovl"), start, end: Math.min(dur, start + len) }],
        };
      }
      if (selection.type === "fx") {
        const orig = (prev.fxClips || []).find((x) => x.id === selection.id);
        if (!orig) return prev;
        const len = Math.max(0.5, orig.end - orig.start);
        const start = Math.min(dur - 0.5, orig.start + offset);
        return {
          ...prev,
          fxClips: [...(prev.fxClips || []), { ...orig, id: createSegmentId("fx"), start, end: Math.min(dur, start + len) }],
        };
      }
      if (selection.type === "transition") {
        const orig = (prev.transitionClips || []).find((x) => x.id === selection.id);
        if (!orig) return prev;
        const len = Math.max(0.4, orig.end - orig.start);
        const start = Math.min(dur - 0.4, orig.start + offset);
        return {
          ...prev,
          transitionClips: [...(prev.transitionClips || []), { ...orig, id: createSegmentId("tr"), start, end: Math.min(dur, start + len) }],
        };
      }
      if (selection.type === "sfx") {
        const orig = prev.sfxEvents.find((x) => x.id === selection.id);
        if (!orig) return prev;
        return {
          ...prev,
          sfxEvents: [...prev.sfxEvents, { ...orig, id: createSegmentId("sfx"), time: Math.min(dur, orig.time + offset) }],
        };
      }
      return prev;
    });
    showToast("کپی جدید در تایم‌لاین اضافه شد.");
  };

  const handleClearTrack = (kind: TimelineTrackKind) => {
    if (kind === "video") {
      handleClearMainVideo();
      return;
    }
    if (kind === "facecam") {
      const oldFacecamKey = mediaRefs?.facecamVideo?.opfsKey;
      if (oldFacecamKey) {
        void deleteMediaFromOpfs(oldFacecamKey).catch(() => {});
      }
      if (facecamObjectUrl) URL.revokeObjectURL(facecamObjectUrl);
      setFacecamFile(null);
      setFacecamObjectUrl(null);
      setFacecamName(null);
      setIsDemoFacecam(false);
      setFacecamConfig((prev) => ({ ...prev, enabled: false }));
      setMediaRefs((prev) => {
        const next = { ...(prev || {}) };
        delete next.facecamVideo;
        return next;
      });
      showToast("لایه فیس‌کم پاک شد.");
      return;
    }
    commitState((prev) => {
      switch (kind) {
        case "text":
          return { ...prev, textOverlays: [] };
        case "image":
          return { ...prev, memeEvents: [] };
        case "sfx":
          return { ...prev, sfxEvents: [] };
        case "audio":
          return { ...prev, audioClips: [] };
        case "broll":
          return { ...prev, videoOverlayClips: [] };
        case "overlay":
          return { ...prev, animatedOverlays: [] };
        case "fx":
          return { ...prev, fxClips: [] };
        case "transition":
          return { ...prev, transitionClips: [] };
        default:
          return prev;
      }
    });
    setSelection(null);
    showToast("تمام موارد این لایه پاک شد (قابل واگرد با Undo).");
  };

  const handleZoomFit = () => {
    const targetZoom = Math.max(0.25, Math.min(2.5, Number((820 / (Math.max(10, duration) * 44)).toFixed(2))));
    setTimelineZoom(targetZoom);
  };

  const refreshProxyDiskUsage = async () => {
    const files = await listProxyOpfsFiles().catch(() => []);
    setProxyDiskBytes(files.reduce((acc, f) => acc + (f.partial ? 0 : f.sizeBytes), 0));
  };

  const handleGenerateMainProxy = async () => {
    if (proxyGenerating) return;
    const ctrl = new AbortController();
    proxyAbortRef.current = ctrl;
    setProxyGenerating(true);
    try {
      const res = await generateStreamingVideoProxy({
        mediaId: "main-video",
        sourceName: projectName,
        sourceKind: "main_video",
        sourceObjectUrl: videoObjectUrl,
        sourceSizeBytes: videoFile?.size ?? 0,
        sourceWidth: sourceVideoSize?.width ?? 1280,
        sourceHeight: sourceVideoSize?.height ?? 720,
        sourceDurationSec: duration,
        isDemoSource: isDemoMode,
        channelMode,
        resolution: proxySettings.resolution,
        quality: proxySettings.quality,
        signal: ctrl.signal,
        onProgress: (rec) => {
          setProxyRecords((prev) => [
            rec,
            ...prev.filter((r) => r.mediaId !== rec.mediaId),
          ]);
        },
      });
      if (res.proxyUrl) {
        if (mainProxyUrl) URL.revokeObjectURL(mainProxyUrl);
        skipNextMetadataResetRef.current = true;
        setMainProxyUrl(res.proxyUrl);
      }
      await refreshProxyDiskUsage();
    } finally {
      proxyAbortRef.current = null;
      setProxyGenerating(false);
    }
  };

  const handleCancelProxy = () => {
    proxyAbortRef.current?.abort();
  };

  const handleDeleteProxy = async (mediaId: string) => {
    const rec = proxyRecords.find((r) => r.mediaId === mediaId);
    if (rec?.proxyOpfsKey) {
      await deleteProxyFromOpfs(rec.proxyOpfsKey);
    }
    if (mediaId === "main-video" && mainProxyUrl) {
      URL.revokeObjectURL(mainProxyUrl);
      skipNextMetadataResetRef.current = true;
      setMainProxyUrl(null);
    }
    setProxyRecords((prev) => prev.filter((r) => r.mediaId !== mediaId));
    await refreshProxyDiskUsage();
  };

  const handleClearAllProxies = async () => {
    await clearAllOpfsProxies();
    if (mainProxyUrl) {
      URL.revokeObjectURL(mainProxyUrl);
      skipNextMetadataResetRef.current = true;
      setMainProxyUrl(null);
    }
    setProxyRecords([]);
    setProxyDiskBytes(0);
  };

  // Real Offline WebCodecs MP4 Video Export Engine (ALWAYS uses original source media!)
  const handleStartExport = async () => {
    if (exporting) return;
    setExportError(null);
    setExportProgressInfo(null);
    if (exportResult?.url) {
      URL.revokeObjectURL(exportResult.url);
      if (exportResult.cleanupTempFile) void exportResult.cleanupTempFile().catch(() => {});
      setExportResult(null);
    }

    const keptSegs = getOrderedKeptSegments(stateRef.current.segments);
    if (keptSegs.length === 0) {
      setExportError("هیچ بخشی برای خروجی گرفتن انتخاب نشده است.");
      return;
    }

    // Save pre-export recovery snapshot (never alter original project on failure)
    await createSnapshot("قبل از خروجی نهایی", "pre_export");

    let caps = exportCaps;
    if (!caps) {
      caps = await probeExportCapabilities(aspectRatio, sourceVideoSize);
      setExportCaps(caps);
    }

    const abortController = new AbortController();
    exportAbortRef.current = abortController;
    setIsPlaying(false);
    videoRef.current?.pause();
    facecamVideoRef.current?.pause();
    exportPauseRef.current = true;
    setExporting(true);

    try {
      const res = await runRealVideoExport({
        projectName,
        aspectRatio,
        channelMode,
        settings: exportSettings,
        capabilities: caps,
        editorState: stateRef.current,
        isDemoMode,
        isDemoFacecam,
        mainVideoUrl: videoObjectUrl,
        mainVideoBlob: videoFile,
        facecamUrl: facecamObjectUrl,
        facecamBlob: facecamFile,
        facecamConfig,
        sourceSize: sourceVideoSize,
        resolveAudioClipBlob: async (clip) => {
          const cached = audioBlobCacheRef.current.get(clip.id);
          if (cached) return cached;
          const ref = mediaRefsRef.current.audioClips?.find(
            (m) => m.id === clip.mediaRefId || m.opfsKey === clip.mediaRefId
          );
          if (ref?.opfsKey) {
            const loaded = await loadMediaFromOpfs(ref.opfsKey);
            if (loaded) {
              audioBlobCacheRef.current.set(clip.id, loaded);
              return loaded;
            }
          }
          return null;
        },
        resolveBrollClipBlob: async (clip) => {
          const cached = brollBlobCacheRef.current.get(clip.id);
          if (cached) return cached;
          const ref = mediaRefsRef.current.brollVideos?.find(
            (m) => m.id === clip.mediaRefId || m.opfsKey === clip.mediaRefId
          );
          if (ref?.opfsKey) {
            const loaded = await loadMediaFromOpfs(ref.opfsKey);
            if (loaded) {
              brollBlobCacheRef.current.set(clip.id, loaded);
              return loaded;
            }
          }
          return null;
        },
        resolveCustomSfxBlob: async (sfx) => {
          if (sfx.customAudioRefId) {
            const cached = customSfxBlobCacheRef.current.get(sfx.customAudioRefId);
            if (cached) return cached;
          }
          const assetUrl =
            sfx.customAudioUrl ||
            stateRef.current.customSfxAssets?.find((a) => a.id === sfx.customAudioRefId)?.objectUrl;
          if (assetUrl) {
            try {
              const res = await fetch(assetUrl);
              if (res.ok) return await res.blob();
            } catch {
              return null;
            }
          }
          return null;
        },
        signal: abortController.signal,
        onProgress: (info) => setExportProgressInfo(info),
      });
      setExportResult(res);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setExportError("خروجی لغو شد. پروژه اصلی بدون تغییر باقی ماند.");
      } else {
        setExportError(
          err instanceof Error
            ? err.message
            : "خروجی گرفتن با مشکل مواجه شد. پروژه اصلی دست‌نخورده باقی ماند."
        );
      }
    } finally {
      exportAbortRef.current = null;
      exportPauseRef.current = false;
      setExporting(false);
    }
  };

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const pendingImageSuggestionsCount = useMemo(
    () => imageSuggestions.filter((s) => s.status === "pending").length,
    [imageSuggestions]
  );

  const activeModeConfig = useMemo(
    () => getChannelModeConfig(channelMode),
    [channelMode]
  );

  const sharedSidebarProps = {
    channelMode,
    onChangeChannelMode: handleChangeChannelMode,
    requestedToolSubTab,
    onClearRequestedSubTab: () => setRequestedToolSubTab(null),
    duration,
    targetMinutes,
    onChangeTargetMinutes: setTargetMinutes,
    activeSegment,
    aiLoading,
    aiError,
    aiHistory,
    onRunAiEdit: (p: string, prio?: string) => void handleRunAiEdit(p, prio),
    onUpdateSegment: handleUpdateSegment,
    onApplySpeedRampAll: handleApplySpeedRampAll,
    onApplyFilter: (filter: FilterId) =>
      activeSegment && handleUpdateSegment(activeSegment.id, { filter }),
    onApplyEffect: (effect: EffectId) =>
      activeSegment && handleUpdateSegment(activeSegment.id, { effect }),
    onApplyTransition: (transition: TransitionId) =>
      activeSegment && handleUpdateSegment(activeSegment.id, { transition }),
    onApplyFilterAll: (filter: FilterId) =>
      commitState((prev) => ({
        ...prev,
        segments: prev.segments.map((s) => ({ ...s, filter })),
      })),
    onPreviewSfx: (
      id: SfxId,
      volume = 0.8,
      durationScale = 1,
      customUrl?: string,
      synthSpec?: CustomSynthSfxSpec
    ) => sfxEngine.play(id, volume, durationScale, customUrl, synthSpec),
    onAddSfx: handleAddSfx,
    customSfxAssets: state.customSfxAssets || [],
    onUploadCustomSfx: (file: File) => void handleUploadCustomSfx(file),
    onAddCustomSfxEvent: handleAddCustomSfxEvent,
    onDeleteCustomSfx: handleDeleteCustomSfx,
    customSynthSfxList,
    onOpenSfxCreator: () => setSfxCreatorOpen(true),
    onDeleteSynthSfx: handleDeleteSynthSfx,
    favorites,
    onToggleFavorite: handleToggleFavorite,
    onTriggerGoalFx: handleTriggerGoalFx,
    onAddFxClip: handleAddFxClip,
    onAddAnimatedOverlay: handleAddAnimatedOverlayWithOptions,
    selectedOverlay:
      selection?.type === "overlay"
        ? (state.animatedOverlays || []).find((o) => o.id === selection.id) || null
        : null,
    onUpdateOverlay: (id: string, patch: Partial<AnimatedOverlayClip>) =>
      commitState((prev) => ({
        ...prev,
        animatedOverlays: (prev.animatedOverlays || []).map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      })),
    onDeleteOverlay: (id: string) => {
      commitState((prev) => ({
        ...prev,
        animatedOverlays: (prev.animatedOverlays || []).filter((c) => c.id !== id),
      }));
      if (selection?.type === "overlay" && selection.id === id) {
        setSelection(null);
      }
    },
    onApplyStylePreset: handleApplyStylePreset,
    onAddMeme: handleAddMeme,
    onUploadCustomMeme: handleUploadCustomMeme,
    selectedMeme:
      selection?.type === "meme"
        ? state.memeEvents.find((m) => m.id === selection.id) || null
        : null,
    onUpdateMeme: (id: string, patch: Partial<MemeEvent>) =>
      commitState((prev) => ({
        ...prev,
        memeEvents: prev.memeEvents.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      })),
    photoAssets,
    onUploadPhotoAsset: handleTriggerPhotoAssetUpload,
    onInsertPhotoAsset: handleInsertPhotoAsset,
    onDeletePhotoAsset: handleDeletePhotoAsset,
    pendingImageSuggestionsCount,
    onOpenImageSuggestions: () => setImageModalOpen(true),
    onAddText: handleAddText,
    textOverlays: state.textOverlays,
    selectedTextId: selection?.type === "text" ? selection.id : null,
    onSelectText: (id: string) => {
      if (!id) {
        setSelection(null);
      } else {
        setSelection({ type: "text", id });
        const target = state.textOverlays.find((t) => t.id === id);
        if (target) seekTo(target.start + 0.1);
      }
    },
    onUpdateText: handleUpdateText,
    onDeleteText: handleDeleteText,
    subtitlesCount: state.textOverlays.length,
    subLoading,
    subError,
    isDemoMode,
    onGenerateAiSubtitles: handleGenerateAiSubtitles,
    onImportSrt: handleImportSrt,
    onExportSrt: () => downloadSrtFile(state.textOverlays, `${projectName}.srt`),
    onClearSubtitles: () => commitState((prev) => ({ ...prev, textOverlays: [] })),
    facecamConfig,
    facecamName,
    isDemoFacecam,
    onFacecamChange: (patch: Partial<FacecamConfig>) =>
      setFacecamConfig((prev) => ({ ...prev, ...patch })),
    onUploadFacecam: () => facecamInputRef.current?.click(),
    onUseDemoFacecam: () => {
      setIsDemoFacecam(true);
      setFacecamName(null);
      setFacecamConfig((prev) => ({ ...prev, enabled: true }));
    },
    onRemoveFacecam: () => {
      const oldFacecamKey = mediaRefs?.facecamVideo?.opfsKey;
      if (oldFacecamKey) {
        void deleteMediaFromOpfs(oldFacecamKey).catch(() => {});
      }
      if (facecamObjectUrl) URL.revokeObjectURL(facecamObjectUrl);
      setFacecamFile(null);
      setFacecamObjectUrl(null);
      setFacecamName(null);
      setIsDemoFacecam(false);
      setFacecamConfig((prev) => ({ ...prev, enabled: false }));
      setMediaRefs((prev) => {
        const next = { ...(prev || {}) };
        delete next.facecamVideo;
        return next;
      });
      showToast("ویدیو / لایه فیس‌کم پاک شد.");
    },
    videoEl: videoRef.current,
    onSeekTo: seekTo,
    selectedAudioClip:
      selection?.type === "audio"
        ? (state.audioClips || []).find((c) => c.id === selection.id)
        : undefined,
    currentTime,
    hasRealVideo: Boolean(!isDemoMode && videoFile),
    onUpdateAudioClip: (id: string, patch: Partial<AudioClip>) =>
      commitState((prev) => ({
        ...prev,
        audioClips: (prev.audioClips || []).map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      })),
    onDuplicateSegment: handleDuplicateSegment,
    onReplaceSegmentMedia: handleReplaceSegmentMedia,
    onFreezeFrameSegment: handleFreezeFrameSegment,
    onToggleReverseSegment: handleToggleReverseSegment,
    onRippleDeleteSegment: handleRippleDeleteSegment,
    onSplitAtPlayhead: handleSplitSelectedAtPlayhead,
    onExtractAudioFromVideo: () => void handleExtractAudioFromVideo(),
    aevfxClips: state.aevfxClips || [],
    onAddAevfx: handleAddAevfx,
    onUpdateAevfx: handleUpdateAevfx,
    onDeleteAevfx: handleDeleteAevfx,
    onDuplicateAevfx: handleDuplicateAevfx,
    onApplyAevfxPreset: handleApplyAevfxPreset,
    onPreviewAevfxChange: handlePreviewAevfxChange,
    onRunAiDirector: (promptText: string) => void handleRunAiDirector(promptText),
    aiDirectorLoading,
    onExtractAudio: (source: "facecam" | "main") => {
      if (source === "main") {
        void handleExtractAudioFromVideo();
        return;
      }
      if (isDemoFacecam || !facecamFile) {
        showToast("برای استخراج صدای فیس‌کم ابتدا ویدیوی دوربین دوم را آپلود کنید.");
        return;
      }
      void (async () => {
        try {
          showToast("در حال استخراج صدای فیس‌کم...");
          const facecamSrcFile =
            facecamFile instanceof File
              ? facecamFile
              : new File([facecamFile], facecamName || "facecam.mp4", {
                  type: facecamFile.type || "video/mp4",
                });
          const wavRes = await extractAudioWavBase64(facecamSrcFile, Math.min(300, Math.ceil(duration)));
          const binStr = atob(wavRes.base64);
          const bytes = new Uint8Array(binStr.length);
          for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
          const file = new File([new Blob([bytes], { type: wavRes.mimeType })], "facecam_voice.wav", {
            type: wavRes.mimeType,
          });
          const url = URL.createObjectURL(file);
          const clipId = createSegmentId("fcam_aud");
          const savedRef = await saveMediaToOpfs(file, {
            id: clipId,
            kind: "audio_clip",
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            durationSec: wavRes.durationSec,
          });
          audioBlobCacheRef.current.set(clipId, file);
          if (savedRef) {
            setMediaRefs((prev) => ({
              ...prev,
              audioClips: [...(prev.audioClips || []), savedRef],
            }));
          }
          commitState((prev) => ({
            ...prev,
            audioClips: [
              ...(prev.audioClips || []),
              {
                id: clipId,
                name: "صدای استخراج‌شده فیس‌کم",
                start: Math.max(0, facecamConfig.offsetSeconds || 0),
                duration: Number(wavRes.durationSec.toFixed(2)),
                trimStart: 0,
                volume: facecamConfig.volume ?? 1,
                noiseReduction: facecamConfig.noiseReduction ?? 0,
                mediaRefId: savedRef?.id,
                objectUrl: url,
                extractedFromVideo: true,
              },
            ],
          }));
          setFacecamConfig((prev) => ({ ...prev, volume: 0 }));
          setSelection({ type: "audio", id: clipId });
          showToast("صدای فیس‌کم استخراج شد و روی لایه صوتی قرار گرفت.");
        } catch {
          showToast("استخراج صدای فیس‌کم ناموفق بود.");
        }
      })();
    },
    onAddRecordedDub: (blob: Blob, durationSec: number) => {
      void (async () => {
        try {
          const ext = blob.type.includes("mp4") ? "m4a" : "webm";
          const file = new File([blob], `dub_${Date.now()}.${ext}`, {
            type: blob.type || "audio/webm",
          });
          const url = URL.createObjectURL(file);
          const clipId = createSegmentId("dub");
          const savedRef = await saveMediaToOpfs(file, {
            id: clipId,
            kind: "audio_clip",
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            durationSec,
          });
          audioBlobCacheRef.current.set(clipId, file);
          if (savedRef) {
            setMediaRefs((prev) => ({
              ...prev,
              audioClips: [...(prev.audioClips || []), savedRef],
            }));
          }
          commitState((prev) => ({
            ...prev,
            audioClips: [
              ...(prev.audioClips || []),
              {
                id: clipId,
                name: "دوبله ضبط‌شده",
                start: Number(currentTime.toFixed(2)),
                duration: Number(Math.max(0.5, durationSec).toFixed(2)),
                trimStart: 0,
                volume: 1,
                noiseReduction: facecamConfig.noiseReduction ?? 0,
                mediaRefId: savedRef?.id,
                objectUrl: url,
              },
            ],
          }));
          setSelection({ type: "audio", id: clipId });
          showToast("صدای دوبله روی تایم‌لاین اضافه شد.");
        } catch {
          showToast("ذخیره صدای دوبله ناموفق بود.");
        }
      })();
    },
    projectName,
    segments: state.segments,
    shortsCandidates,
    onShortsCandidatesChange: setShortsCandidates,
    injectedHookText,
    onClearInjectedHook: () => setInjectedHookText(null),
    onPreviewShortRange: (start: number, _end: number) => {
      handleSeekAndPlay(start);
      showToast("پیش‌نمایش از ابتدای شورت انتخابی شروع شد.");
    },
    onTransferShortToTimeline: (candidate: ShortsCandidate) => {
      void createSnapshot("قبل از انتقال شورت به تایم‌لاین", "pre_ai");
      const transferred = buildEditorStateFromShort(candidate, { tracks: state.tracks });
      commitState(() => transferred);
      setAspectRatio("9:16");
      setBottomView("timeline");
      setMobileSection("timeline");
      seekTo(candidate.start);
      showToast(`شورت «${candidate.title}» با تمام لایه‌ها به تایم‌لاین ۹:۱۶ منتقل شد.`);
    },
    onExportShort: (candidate: ShortsCandidate) => {
      void createSnapshot("قبل از خروجی شورت", "pre_export");
      const transferred = buildEditorStateFromShort(candidate, { tracks: state.tracks });
      commitState(() => transferred);
      setAspectRatio("9:16");
      setProjectName(`${candidate.title} (Shorts)`);
      setExportOpen(true);
    },
    retentionReport,
    onRetentionReportChange: setRetentionReport,
    onSendHookToShorts: (hookText: string) => {
      setInjectedHookText(hookText);
      setDesktopTab("shorts");
      setMobileSection("shorts");
      showToast("قلاب انتخابی به سازنده شورتز (AI Shorts) ارسال شد.");
    },
    onApplyIntroPlan: (plan: HookIntroPlan) => {
      commitState((prev) => ({
        ...prev,
        textOverlays: [
          ...prev.textOverlays,
          {
            id: createSegmentId("intro_hook"),
            start: 0,
            end: Math.min(4.5, Math.max(1.8, plan.totalDuration * 0.55)),
            text: plan.onScreenHook || plan.hookText,
            style: "bold_pop",
            x: 0.5,
            y: 0.18,
            scale: 1.05,
            customColor: "#FBBF24",
            animIn: "pop",
            animOut: "fade",
          },
        ],
      }));
      seekTo(0);
      showToast(`قلاب و تیتر اینترو (${plan.style}) در ابتدای تایم‌لاین درج شد.`);
    },
    onAddBridgeToTimeline: (bridge: RetentionBridgePhrase) => {
      commitState((prev) => ({
        ...prev,
        textOverlays: [
          ...prev.textOverlays,
          {
            id: createSegmentId("bridge_txt"),
            start: Number(Math.max(0, bridge.time).toFixed(2)),
            end: Number(Math.min(duration, bridge.time + 3.2).toFixed(2)),
            text: bridge.text,
            style: "callout",
            x: 0.5,
            y: 0.2,
            scale: 0.96,
            animIn: "slide_up",
            animOut: "fade",
          },
        ],
      }));
      seekTo(bridge.time);
      showToast("جمله پل نگه‌دارنده به تایم‌لاین اضافه شد.");
    },
    onApplyDropFix: (drop: RetentionDropPoint) => {
      commitState((prev) => ({
        ...prev,
        segments: prev.segments.map((s) =>
          s.start <= drop.time && s.end >= drop.time
            ? {
                ...s,
                zoomLevel: Math.max(s.zoomLevel || 1, 1.12),
                effect: s.effect === "none" ? "punch_in" : s.effect,
              }
            : s
        ),
        ...(drop.suggestedText
          ? {
              textOverlays: [
                ...prev.textOverlays,
                {
                  id: createSegmentId("drop_fix"),
                  start: Number(drop.time.toFixed(2)),
                  end: Number(Math.min(duration, drop.time + 2.6).toFixed(2)),
                  text: drop.suggestedText,
                  style: "bold_pop" as TextStyleId,
                  x: 0.5,
                  y: 0.78,
                  scale: 0.92,
                },
              ],
            }
          : {}),
      }));
      seekTo(drop.time);
      showToast("پیشنهاد کاهش افت ریتم روی تایم‌لاین اعمال شد.");
    },
  };

  const handleSyncCurrentToCloud = async () => {
    if (!authState.user) {
      setAccountModalOpen(true);
      return;
    }
    setCloudSyncing(true);
    setCloudError(null);
    try {
      await saveCloudProject(authState.user.uid, {
        projectId: PROJECT_ID,
        name: projectName,
        channelMode,
        aspectRatio,
        targetMinutes,
        duration,
        version: 1,
        isDemoMode,
        isDemoFacecam,
        facecamName,
        facecamConfig,
        editorState: state,
      });
      setCloudLastSavedAt(Date.now());
      showToast("پروژه در فضای ابری اختصاصی حساب شما ذخیره شد.");
    } catch (err) {
      setCloudError(
        err instanceof Error
          ? err.message
          : "ذخیره ابری انجام نشد. تنظیمات اتصال یا قوانین Firestore را بررسی کنید."
      );
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleLoadCloudProject = async (projectId: string) => {
    if (!authState.user) return;
    setCloudError(null);
    try {
      const docData = await loadCloudProject(authState.user.uid, projectId);
      if (!docData) {
        setCloudError("پروژه ابری مورد نظر یافت نشد.");
        return;
      }
      setProjectName(docData.name);
      setChannelMode(docData.channelMode);
      setAspectRatio(docData.aspectRatio);
      setTargetMinutes(docData.targetMinutes);
      setDuration(Math.max(10, docData.duration || DEMO_DURATION));
      setFacecamConfig(docData.facecamConfig);
      commitState(() => docData.editorState);
      setCloudLastSavedAt(docData.updatedAtMs);
      showToast(`پروژه ابری «${docData.name}» بازیابی شد.`);
    } catch {
      setCloudError("باز کردن پروژه ابری ناموفق بود.");
    }
  };

  const handleDockDragStart = (mode: "desktop" | "mobile", e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dockDragRef.current = {
      mode,
      startY: e.clientY,
      startSize: mode === "desktop" ? desktopDockHeight : mobilePreviewHeight,
    };
  };

  const handleDockDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dockDragRef.current;
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    if (drag.mode === "desktop") {
      // Dragging handle UP (negative dy) makes bottom dock taller
      const next = Math.max(200, Math.min(620, Math.round(drag.startSize - dy)));
      setDesktopDockHeight(next);
    } else {
      // Dragging handle DOWN (positive dy) makes mobile preview taller
      const next = Math.max(120, Math.min(420, Math.round(drag.startSize + dy)));
      setMobilePreviewHeight(next);
    }
  };

  const handleDockDragEnd = () => {
    const drag = dockDragRef.current;
    if (!drag) return;
    dockDragRef.current = null;
    try {
      if (drag.mode === "desktop") {
        window.localStorage.setItem("remix_desktop_dock_h", String(desktopDockHeight));
      } else {
        window.localStorage.setItem("remix_mobile_preview_h", String(mobilePreviewHeight));
      }
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="h-[100dvh] w-full max-w-[100vw] flex flex-col overflow-hidden bg-[#0B0D11] text-slate-100">
      {/* Hidden file inputs & dual video sources */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={facecamInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleFacecamUploadChange}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => void handleAudioUploadChange(e)}
      />
      <input
        ref={brollInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => void handleBrollFileChange(e)}
      />
      <input
        ref={photoAssetInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handlePhotoAssetFileChange}
      />
      {(proxySettings.enabled && mainProxyUrl ? mainProxyUrl : videoObjectUrl) && (
        <video
          ref={videoRef}
          src={proxySettings.enabled && mainProxyUrl ? mainProxyUrl : videoObjectUrl || undefined}
          playsInline
          onLoadedMetadata={handleVideoLoadedMetadata}
          className="hidden"
        />
      )}
      {facecamObjectUrl && (
        <video
          ref={facecamVideoRef}
          src={facecamObjectUrl}
          playsInline
          className="hidden"
        />
      )}

      <TopBar
        projectName={projectName}
        isDemoMode={isDemoMode}
        keptDurationLabel={formatCompactClock(keptDuration)}
        sourceDurationLabel={formatCompactClock(duration)}
        onUploadClick={() => fileInputRef.current?.click()}
        onClearVideo={handleClearMainVideo}
        onUseDemo={handleUseDemo}
        onSaveProject={handleSaveProject}
        onOpenProjectManager={() => {
          void estimateDeviceStorage().then(setStorageInfo).catch(() => {});
          void listProjectSnapshots(PROJECT_ID).then(setSnapshots).catch(() => {});
          setProjectModalOpen(true);
        }}
        onOpenAccount={() => setAccountModalOpen(true)}
        onExportClick={() => setExportOpen(true)}
        savedNotice={savedNotice}
        signedInLabel={
          authState.user
            ? authState.user.displayName || authState.user.email?.split("@")[0] || "حساب فعال"
            : null
        }
      />

      {/* Main Responsive Workspace */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Desktop Right Sidebar (Tools & AI) */}
        <div className="hidden lg:flex h-full shrink-0">
          <LibrarySidebar
            activeTab={desktopTab}
            onChangeTab={setDesktopTab}
            {...sharedSidebarProps}
          />
        </div>

        {/* Center Monitor + Dock */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Preview Monitor Frame (resizable on mobile) */}
          <div
            style={{ height: undefined }}
            className="shrink-0 lg:flex-1 lg:min-h-[220px] flex flex-col bg-[#080A0E]"
          >
            {/* Clean Main Video Source Strip (makes uploading & deleting video effortless) */}
            <div className="shrink-0 px-3 sm:px-4 h-9 flex items-center justify-between gap-2 bg-[#0B0E14] border-b border-white/[0.06] text-[11px]">
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isDemoMode ? "bg-slate-500" : "bg-emerald-400"
                  }`}
                />
                <span className="truncate font-medium text-slate-200">
                  {isDemoMode ? "ویدیوی نمونه (آماده برای آپلود ویدیوی اصلی)" : projectName}
                </span>
                {sourceVideoSize && !isDemoMode && (
                  <span className="hidden sm:inline font-mono-num text-[10px] text-slate-500 shrink-0">
                    {sourceVideoSize.width}×{sourceVideoSize.height}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/[0.06] hover:bg-amber-500/20 hover:text-amber-200 text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3 h-3" />
                  {isDemoMode ? "آپلود ویدیو" : "تغییر ویدیو"}
                </button>
                {!isDemoMode && (
                  <button
                    type="button"
                    onClick={handleClearMainVideo}
                    data-testid="clear-main-video-btn"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3 h-3" />
                    پاک کردن ویدیو
                  </button>
                )}
              </div>
            </div>

            <div
              className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-3 overflow-hidden lg:h-auto"
              style={
                typeof window !== "undefined" && window.innerWidth < 1024
                  ? { height: `${mobilePreviewHeight}px` }
                  : undefined
              }
            >
              <div
                className={`relative rounded-xl overflow-hidden border border-white/[0.1] bg-black shadow-2xl ${
                  aspectRatio === "9:16"
                    ? "h-[210px] sm:h-[260px] lg:h-full aspect-[9/16]"
                    : aspectRatio === "1:1"
                    ? "h-[210px] sm:h-[260px] lg:h-full aspect-square"
                    : "w-full max-w-[820px] aspect-video max-h-[38vh] lg:max-h-full"
                }`}
              >
                <canvas
                  ref={canvasRef}
                  onClick={togglePlay}
                  className="w-full h-full object-contain cursor-pointer block"
                />
              </div>
            </div>

            {/* Clean Transport Bar with finer manual step & speed controls */}
            <div className="h-11 shrink-0 px-3 sm:px-4 flex items-center justify-between gap-2 border-t border-white/[0.06] bg-[#0D1016]">
              <div className="flex items-center gap-1 text-[11px] sm:text-xs font-mono-num min-w-0 shrink-0">
                <span className="text-amber-400 font-semibold">
                  {formatCompactClock(currentTime)}
                </span>
                <span className="text-slate-600">/</span>
                <span className="text-slate-400">
                  {formatCompactClock(duration)}
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => seekTo(Math.max(0, currentTime - 10))}
                  className="p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
                  title="۱۰ ثانیه عقب"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(Math.max(0, currentTime - 1))}
                  className="hidden sm:inline-flex px-1.5 py-1 text-[10px] font-mono-num text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] rounded cursor-pointer"
                  title="۱ ثانیه عقب"
                >
                  -1s
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-full bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer shadow-md"
                  title="پخش / توقف (Space)"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current -mr-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(Math.min(duration, currentTime + 1))}
                  className="hidden sm:inline-flex px-1.5 py-1 text-[10px] font-mono-num text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] rounded cursor-pointer"
                  title="۱ ثانیه جلو"
                >
                  +1s
                </button>
                <button
                  type="button"
                  onClick={() => seekTo(Math.min(duration, currentTime + 10))}
                  className="p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
                  title="۱۰ ثانیه جلو"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <select
                  value={String(playbackSpeed)}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                  aria-label="سرعت پخش"
                  title="سرعت پیش‌نمایش"
                  className="hidden sm:inline-block h-7 px-1.5 text-[11px] font-mono-num bg-white/[0.05] border border-white/[0.08] rounded text-slate-200 cursor-pointer"
                >
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((sp) => (
                    <option key={sp} value={String(sp)}>
                      {sp}x
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={historyPast.length === 0}
                  onClick={handleUndo}
                  className="p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                  title="واگرد (Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={historyFuture.length === 0}
                  onClick={handleRedo}
                  className="p-1.5 text-slate-400 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                  title="ازنو (Ctrl+Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="p-1.5 text-slate-300 hover:text-amber-400 cursor-pointer"
                  title={muted ? "وصل صدا" : "قطع صدا"}
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Desktop Manual Quick-Edit Bar (clean, zero clutter; AI prompt expands on demand) */}
            <div className="hidden lg:flex h-10 shrink-0 px-3 items-center justify-between gap-2 border-t border-white/[0.06] bg-[#10141C]">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={handleSplitSelectedAtPlayhead}
                  className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium bg-white/[0.06] hover:bg-amber-500/20 hover:text-amber-200 text-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Scissors className="w-3.5 h-3.5 text-amber-400" />
                  برش در زمان فعلی
                </button>
                <button
                  type="button"
                  onClick={() => handleAddText("متن جدید", "bold_pop")}
                  className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Type className="w-3.5 h-3.5 text-sky-300" />
                  متن
                </button>
                <button
                  type="button"
                  onClick={() => handleAddMeme("shocked_cat", "واکنش!")}
                  className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Smile className="w-3.5 h-3.5 text-pink-300" />
                  میم
                </button>
                <button
                  type="button"
                  onClick={() => handleAddFxClip("shake")}
                  className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-orange-300" />
                  افکت
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Music2 className="w-3.5 h-3.5 text-emerald-300" />
                  صدا
                </button>
                <button
                  type="button"
                  disabled={!selection}
                  onClick={handleDeleteSelectedPermanent}
                  className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-semibold bg-red-500/12 hover:bg-red-500/24 text-red-300 border border-red-500/25 disabled:opacity-35 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  پاک کردن انتخاب
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {pendingImageSuggestionsCount > 0 && !imageModalOpen && (
                  <button
                    type="button"
                    onClick={() => setImageModalOpen(true)}
                    className="inline-flex items-center gap-1 h-7 px-2 text-[11px] font-semibold bg-amber-500/18 hover:bg-amber-500/28 border border-amber-500/40 text-amber-200 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <ImagePlus className="w-3 h-3" />
                    عکس ({pendingImageSuggestionsCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAiBarOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-semibold rounded-md border cursor-pointer whitespace-nowrap ${
                    aiBarOpen
                      ? "bg-amber-500/20 border-amber-500/45 text-amber-300"
                      : "bg-white/[0.04] border-white/[0.1] text-slate-300 hover:border-amber-500/40"
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  دستیار AI
                </button>
              </div>
            </div>

            {/* Collapsible AI Prompt Bar (hidden by default so manual editing gets maximum screen space) */}
            {aiBarOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleRunAiEdit(quickPrompt);
                }}
                className="hidden lg:flex h-11 shrink-0 px-3 items-center gap-2 border-t border-white/[0.06] bg-[#131722]"
              >
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() =>
                    void handleRunAiEdit(
                      `این ویدیو (${activeModeConfig.name}) را به یک ویدیوی جذاب حدود ${targetMinutes} دقیقه‌ای خلاصه کن با تمرکز روی لحظات کلیدی و رمپ سرعت مناسب.`
                    )
                  }
                  className="h-7 px-2.5 text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
                >
                  خلاصه {targetMinutes} دقیقه‌ای
                </button>
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder={activeModeConfig.aiPromptPlaceholder}
                  className="flex-1 min-w-0 h-7 px-3 text-xs bg-[#171B24] border border-white/[0.08] rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !quickPrompt.trim()}
                  className="inline-flex items-center gap-1 h-7 px-3 text-[11px] font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#0B0D11] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  اجرا
                </button>
              </form>
            )}
          </div>

          {/* Desktop Resizable Splitter Handle */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="تنظیم ارتفاع بخش پایین و تایم‌لاین"
            data-testid="desktop-dock-resizer"
            onPointerDown={(e) => handleDockDragStart("desktop", e)}
            onPointerMove={handleDockDragMove}
            onPointerUp={handleDockDragEnd}
            onPointerCancel={handleDockDragEnd}
            className="hidden lg:flex h-2 shrink-0 items-center justify-center bg-[#0D1016] hover:bg-amber-500/20 border-t border-white/[0.08] cursor-ns-resize touch-none transition-colors group"
          >
            <GripHorizontal className="w-4 h-3 text-slate-600 group-hover:text-amber-300" />
          </div>

          {/* Desktop Bottom Dock: Switch cleanly between Segments List & Timeline */}
          <div
            style={{ height: `${desktopDockHeight}px` }}
            data-testid="desktop-bottom-dock"
            className="hidden lg:flex flex-col shrink-0 bg-[#0D1016] min-h-0"
          >
            <div className="h-9 shrink-0 px-3 flex items-center justify-between border-b border-white/[0.07] bg-[#11141B]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setBottomView("segments")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    bottomView === "segments"
                      ? "bg-amber-500/15 text-amber-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  لیست بخش‌ها (حذف و بازگردانی)
                </button>
                <button
                  type="button"
                  onClick={() => setBottomView("timeline")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    bottomView === "timeline"
                      ? "bg-amber-500/15 text-amber-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  تایم‌لاین
                </button>
              </div>

              <div className="flex items-center gap-1 bg-white/[0.04] p-0.5 rounded">
                {(["16:9", "9:16", "1:1"] as AspectRatio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`px-2 py-0.5 text-[10px] font-mono-num rounded cursor-pointer ${
                      aspectRatio === r
                        ? "bg-amber-500 text-[#0B0D11] font-semibold"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              {bottomView === "segments" ? (
                <SegmentsManager
                  channelMode={channelMode}
                  duration={duration}
                  targetMinutes={targetMinutes}
                  segments={state.segments}
                  selectedSegmentId={
                    selection?.type === "segment" ? selection.id : null
                  }
                  onSelectSegment={(id) => setSelection({ type: "segment", id })}
                  onSeekAndPlay={handleSeekAndPlay}
                  onToggleKeep={handleToggleKeepSegment}
                  onRestoreAll={handleRestoreAllSegments}
                  onAddManualRange={handleAddManualRange}
                  onUpdateCategory={handleUpdateCategory}
                  onUpdateCamMode={handleUpdateCamMode}
                  onOpenSpeedRamp={handleOpenSpeedRamp}
                  onToggleProtect={handleToggleProtectSegment}
                  onMoveSegment={handleMoveSegment}
                  onDuplicateSegment={handleDuplicateSegment}
                  onFreezeFrameSegment={(id) => handleFreezeFrameSegment(id)}
                  onToggleReverseSegment={handleToggleReverseSegment}
                  onReplaceSegmentMedia={handleReplaceSegmentMedia}
                  onRippleDeleteSegment={handleRippleDeleteSegment}
                />
              ) : (
                <Timeline
                  duration={duration}
                  currentTime={currentTime}
                  zoom={timelineZoom}
                  skipDeleted={skipDeleted}
                  canUndo={historyPast.length > 0}
                  canRedo={historyFuture.length > 0}
                  proxyActive={Boolean(proxySettings.enabled && mainProxyUrl)}
                  tracks={state.tracks}
                  segments={state.segments}
                  brollClips={state.videoOverlayClips}
                  audioClips={state.audioClips}
                  animatedOverlays={state.animatedOverlays}
                  fxClips={state.fxClips}
                  transitionClips={state.transitionClips}
                  sfxEvents={state.sfxEvents}
                  memeEvents={state.memeEvents}
                  textOverlays={state.textOverlays}
                  selection={selection}
                  onZoomChange={setTimelineZoom}
                  onSeek={seekTo}
                  onSelect={setSelection}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onSplitAtPlayhead={handleSplitSelectedAtPlayhead}
                  onToggleDeleteSelected={handleDeleteSelected}
                  onDeleteSelectedPermanent={handleDeleteSelectedPermanent}
                  onDuplicateSelected={handleDuplicateSelected}
                  onZoomFit={handleZoomFit}
                  onClearTrack={handleClearTrack}
                  onKeepOnlySelected={() => {
                    if (selection?.type === "segment") {
                      handleKeepOnlySegment(selection.id);
                    }
                  }}
                  onToggleSkipDeleted={() => setSkipDeleted((v) => !v)}
                  onRestoreAllSegments={handleRestoreAllSegments}
                  onUpdateTrack={handleUpdateTrack}
                  onReorderTrack={handleReorderTrack}
                  onMoveClip={handleMoveClip}
                  onAddAudioTrackFile={() => audioInputRef.current?.click()}
                  onAddBrollClip={handleAddBrollDemoOrUpload}
                  onUploadBrollFile={() => brollInputRef.current?.click()}
                  onAddAnimatedOverlay={handleAddAnimatedOverlay}
                  onAddFxClip={handleAddFxClip}
                  onAddTransitionClip={handleAddTransitionClip}
                  onAddQuickText={() => handleAddText("متن جدید", "bold_pop")}
                  onAddQuickMeme={() => handleAddMeme("shocked_cat", "واکنش!")}
                  onAddQuickSfx={() => handleAddSfx("whoosh", "ووش")}
                  onUpdateAudioClip={(id, patch) =>
                    commitState((prev) => ({
                      ...prev,
                      audioClips: (prev.audioClips || []).map((c) =>
                        c.id === id ? { ...c, ...patch } : c
                      ),
                    }))
                  }
                  onUpdateBrollClip={(id, patch) =>
                    commitState((prev) => ({
                      ...prev,
                      videoOverlayClips: (prev.videoOverlayClips || []).map((c) =>
                        c.id === id ? { ...c, ...patch } : c
                      ),
                    }))
                  }
                  onUpdateAnimatedOverlay={(id, patch) =>
                    commitState((prev) => ({
                      ...prev,
                      animatedOverlays: (prev.animatedOverlays || []).map((c) =>
                        c.id === id ? { ...c, ...patch } : c
                      ),
                    }))
                  }
                  onUpdateFxClip={(id, patch) =>
                    commitState((prev) => ({
                      ...prev,
                      fxClips: (prev.fxClips || []).map((c) =>
                        c.id === id ? { ...c, ...patch } : c
                      ),
                    }))
                  }
                  onUpdateTransitionClip={(id, patch) =>
                    commitState((prev) => ({
                      ...prev,
                      transitionClips: (prev.transitionClips || []).map((c) =>
                        c.id === id ? { ...c, ...patch } : c
                      ),
                    }))
                  }
                  onUpdateMemeEvent={(id, patch) =>
                    commitState((prev) => ({
                      ...prev,
                      memeEvents: prev.memeEvents.map((m) =>
                        m.id === id ? { ...m, ...patch } : m
                      ),
                    }))
                  }
                  onUpdateTextOverlay={handleUpdateText}
                  onUpdateSegment={handleUpdateSegment}
                  onUpdateSfxEvent={handleUpdateSfxEvent}
                  onOpenProxyManager={() => {
                    void refreshProxyDiskUsage();
                    setProjectModalOpen(true);
                  }}
                />
              )}
            </div>
          </div>

          {/* Mobile Resizable Splitter Handle */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="تنظیم اندازه پیش‌نمایش و پنل پایین در موبایل"
            data-testid="mobile-dock-resizer"
            onPointerDown={(e) => handleDockDragStart("mobile", e)}
            onPointerMove={handleDockDragMove}
            onPointerUp={handleDockDragEnd}
            onPointerCancel={handleDockDragEnd}
            className="lg:hidden h-3 shrink-0 flex items-center justify-center bg-[#11141B] border-t border-white/[0.08] cursor-ns-resize touch-none"
          >
            <div className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Mobile Active Section Panel */}
          <div className="flex-1 min-h-0 lg:hidden overflow-hidden border-t border-white/[0.08]">
            {mobileSection === "segments" ? (
              <SegmentsManager
                channelMode={channelMode}
                duration={duration}
                targetMinutes={targetMinutes}
                segments={state.segments}
                selectedSegmentId={
                  selection?.type === "segment" ? selection.id : null
                }
                onSelectSegment={(id) => setSelection({ type: "segment", id })}
                onSeekAndPlay={handleSeekAndPlay}
                onToggleKeep={handleToggleKeepSegment}
                onRestoreAll={handleRestoreAllSegments}
                onAddManualRange={handleAddManualRange}
                onUpdateCategory={handleUpdateCategory}
                onUpdateCamMode={handleUpdateCamMode}
                onOpenSpeedRamp={handleOpenSpeedRamp}
                onToggleProtect={handleToggleProtectSegment}
                onMoveSegment={handleMoveSegment}
                onDuplicateSegment={handleDuplicateSegment}
                onFreezeFrameSegment={(id) => handleFreezeFrameSegment(id)}
                onToggleReverseSegment={handleToggleReverseSegment}
                onReplaceSegmentMedia={handleReplaceSegmentMedia}
                onRippleDeleteSegment={handleRippleDeleteSegment}
              />
            ) : mobileSection === "timeline" ? (
              <Timeline
                duration={duration}
                currentTime={currentTime}
                zoom={timelineZoom}
                skipDeleted={skipDeleted}
                canUndo={historyPast.length > 0}
                canRedo={historyFuture.length > 0}
                proxyActive={Boolean(proxySettings.enabled && mainProxyUrl)}
                tracks={state.tracks}
                segments={state.segments}
                brollClips={state.videoOverlayClips}
                audioClips={state.audioClips}
                animatedOverlays={state.animatedOverlays}
                fxClips={state.fxClips}
                transitionClips={state.transitionClips}
                sfxEvents={state.sfxEvents}
                memeEvents={state.memeEvents}
                textOverlays={state.textOverlays}
                selection={selection}
                onZoomChange={setTimelineZoom}
                onSeek={seekTo}
                onSelect={setSelection}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onSplitAtPlayhead={handleSplitSelectedAtPlayhead}
                onToggleDeleteSelected={handleDeleteSelected}
                onDeleteSelectedPermanent={handleDeleteSelectedPermanent}
                onDuplicateSelected={handleDuplicateSelected}
                onZoomFit={handleZoomFit}
                onClearTrack={handleClearTrack}
                onKeepOnlySelected={() => {
                  if (selection?.type === "segment") {
                    handleKeepOnlySegment(selection.id);
                  }
                }}
                onToggleSkipDeleted={() => setSkipDeleted((v) => !v)}
                onRestoreAllSegments={handleRestoreAllSegments}
                onUpdateTrack={handleUpdateTrack}
                onReorderTrack={handleReorderTrack}
                onMoveClip={handleMoveClip}
                onAddAudioTrackFile={() => audioInputRef.current?.click()}
                onAddBrollClip={handleAddBrollDemoOrUpload}
                onUploadBrollFile={() => brollInputRef.current?.click()}
                onAddAnimatedOverlay={handleAddAnimatedOverlay}
                onAddFxClip={handleAddFxClip}
                onAddTransitionClip={handleAddTransitionClip}
                onAddQuickText={() => handleAddText("متن جدید", "bold_pop")}
                onAddQuickMeme={() => handleAddMeme("shocked_cat", "واکنش!")}
                onAddQuickSfx={() => handleAddSfx("whoosh", "ووش")}
                onUpdateAudioClip={(id, patch) =>
                  commitState((prev) => ({
                    ...prev,
                    audioClips: (prev.audioClips || []).map((c) =>
                      c.id === id ? { ...c, ...patch } : c
                    ),
                  }))
                }
                onUpdateBrollClip={(id, patch) =>
                  commitState((prev) => ({
                    ...prev,
                    videoOverlayClips: (prev.videoOverlayClips || []).map((c) =>
                      c.id === id ? { ...c, ...patch } : c
                    ),
                  }))
                }
                onUpdateAnimatedOverlay={(id, patch) =>
                  commitState((prev) => ({
                    ...prev,
                    animatedOverlays: (prev.animatedOverlays || []).map((c) =>
                      c.id === id ? { ...c, ...patch } : c
                    ),
                  }))
                }
                onUpdateFxClip={(id, patch) =>
                  commitState((prev) => ({
                    ...prev,
                    fxClips: (prev.fxClips || []).map((c) =>
                      c.id === id ? { ...c, ...patch } : c
                    ),
                  }))
                }
                onUpdateTransitionClip={(id, patch) =>
                  commitState((prev) => ({
                    ...prev,
                    transitionClips: (prev.transitionClips || []).map((c) =>
                      c.id === id ? { ...c, ...patch } : c
                    ),
                  }))
                }
                onUpdateMemeEvent={(id, patch) =>
                  commitState((prev) => ({
                    ...prev,
                    memeEvents: prev.memeEvents.map((m) =>
                      m.id === id ? { ...m, ...patch } : m
                    ),
                  }))
                }
                onUpdateTextOverlay={handleUpdateText}
                onUpdateSegment={handleUpdateSegment}
                onUpdateSfxEvent={handleUpdateSfxEvent}
                onOpenProxyManager={() => {
                  void refreshProxyDiskUsage();
                  setProjectModalOpen(true);
                }}
              />
            ) : (
              <LibrarySidebar
                activeTab={mobileSection}
                onChangeTab={(t) => setMobileSection(t)}
                hideTabs
                {...sharedSidebarProps}
              />
            )}
          </div>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden h-[58px] shrink-0 flex items-stretch overflow-x-auto bg-[#0F1219] border-t border-white/[0.09] px-1 gap-0.5">
        {(
          [
            { id: "segments", label: "بخش‌ها", icon: ListChecks },
            { id: "timeline", label: "تایم‌لاین", icon: SlidersHorizontal },
            { id: "shorts", label: "شورتز", icon: Scissors },
            { id: "retention", label: "قلاب", icon: Flame },
            { id: "ai", label: "هوشمند", icon: Wand2 },
            { id: "facecam", label: "فیس‌کم", icon: Camera },
            { id: "subtitles", label: "متن", icon: Subtitles },
            { id: "tools", label: "افکت‌ها", icon: Sparkles },
          ] as Array<{ id: MobileSection; label: string; icon: typeof Wand2 }>
        ).map((item) => {
          const Icon = item.icon;
          const active = mobileSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMobileSection(item.id)}
              className={`flex-1 min-w-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer transition-colors shrink-0 ${
                active ? "text-amber-400" : "text-slate-400"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {showWelcome && (
        <WelcomeScreen
          user={authState.user}
          signingIn={authState.signingIn}
          onStartEditing={(dontShowAgain) => {
            if (dontShowAgain) {
              try {
                window.localStorage.setItem("remix_welcome_seen", "1");
              } catch {
                // ignore
              }
            }
            setShowWelcome(false);
          }}
          onSignIn={() => void authState.signInWithGoogle()}
        />
      )}

      <AccountModal
        open={accountModalOpen}
        user={authState.user}
        signingIn={authState.signingIn}
        authError={authState.authError}
        currentProjectId={PROJECT_ID}
        currentProjectName={projectName}
        cloudSyncing={cloudSyncing}
        cloudLastSavedAt={cloudLastSavedAt}
        cloudError={cloudError}
        onClose={() => setAccountModalOpen(false)}
        onSignIn={() => void authState.signInWithGoogle()}
        onLogout={() => void authState.logout()}
        onSyncCurrentToCloud={handleSyncCurrentToCloud}
        onLoadCloudProject={handleLoadCloudProject}
      />

      <ExportModal
        open={exportOpen}
        aspectRatio={aspectRatio}
        keptDuration={keptDuration}
        sourceSize={sourceVideoSize}
        sourceFileBytes={videoFile?.size ?? null}
        capabilities={exportCaps}
        probing={exportProbing}
        settings={exportSettings}
        onChangeSettings={(patch) =>
          setExportSettings((prev) => ({ ...prev, ...patch }))
        }
        exporting={exporting}
        progress={exportProgressInfo}
        result={exportResult}
        error={exportError}
        onClose={() => {
          if (!exporting) setExportOpen(false);
        }}
        onStartExport={() => void handleStartExport()}
        onCancelExport={handleCancelExport}
        onExportSrt={() => downloadSrtFile(state.textOverlays, `${projectName}.srt`)}
        subtitlesCount={state.textOverlays.length}
      />

      <ProjectManagerModal
        open={projectModalOpen}
        projectName={projectName}
        lastSavedAt={lastSavedAt}
        storageInfo={storageInfo}
        snapshots={snapshots}
        mediaRefs={mediaRefs}
        onClose={() => setProjectModalOpen(false)}
        onCreateSnapshot={(label) => void createSnapshot(label, "manual")}
        onRestoreSnapshot={handleRestoreSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        onDownloadBackup={handleDownloadBackup}
        onImportBackup={(file) => void handleImportBackup(file)}
        onAddAudioTrack={() => audioInputRef.current?.click()}
        performanceProfile={performanceProfile}
        onChangePerformanceProfile={setPerformanceProfile}
        isOnline={isOnline}
        oversizedSourceNotice={oversizedSourceNotice}
        sourceSizeBytes={videoFile?.size ?? 0}
        sourceDurationSec={duration}
        sourceWidth={sourceVideoSize?.width}
        sourceHeight={sourceVideoSize?.height}
        isDemoMode={isDemoMode}
        proxySettings={proxySettings}
        proxyRecords={proxyRecords}
        proxyGenerating={proxyGenerating}
        proxyDiskBytes={proxyDiskBytes}
        activeDecoderCount={activeDecoderCount}
        onChangeProxySettings={(patch) => {
          if (patch.enabled !== undefined && patch.enabled !== proxySettings.enabled && mainProxyUrl) {
            skipNextMetadataResetRef.current = true;
          }
          setProxySettings((prev) => ({ ...prev, ...patch }));
        }}
        onGenerateMainProxy={() => void handleGenerateMainProxy()}
        onCancelProxy={handleCancelProxy}
        onDeleteProxy={(id) => void handleDeleteProxy(id)}
        onClearAllProxies={() => void handleClearAllProxies()}
        onRelinkOriginal={() => fileInputRef.current?.click()}
      />

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-[66px] lg:bottom-4 left-3 z-40 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-amber-500 text-[#0B0D11] rounded-lg shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5" />
          حالت آفلاین — تغییرات روی دستگاه ذخیره می‌شود
        </div>
      )}

      <ImageSuggestionModal
        open={imageModalOpen}
        suggestions={imageSuggestions}
        photoAssets={photoAssets}
        suggestLoading={suggestLoading}
        suggestError={suggestError}
        onClose={() => setImageModalOpen(false)}
        onRequestNewSuggestions={(note) => void handleRequestImageSuggestions(note)}
        onApproveSuggestion={(sug) => void handleApproveImageSuggestion(sug)}
        onRejectSuggestion={handleRejectImageSuggestion}
        onUpdateSuggestion={handleUpdateImageSuggestion}
        onUploadHostPhoto={(role) => handleTriggerPhotoAssetUpload(role)}
      />

      <SfxCreatorModal
        open={sfxCreatorOpen}
        onClose={() => setSfxCreatorOpen(false)}
        onSaveSpec={handleSaveSynthSfx}
        onAddSpecToTimeline={(spec) => {
          handleAddSfx("synth", spec.name, { volume: 0.85, synthSpec: spec });
          setSfxCreatorOpen(false);
        }}
      />

      {aiDirectorPlan && (
        <AiDirectorModal
          plan={aiDirectorPlan}
          currentSegments={state.segments}
          currentAevfxCount={(state.aevfxClips || []).length}
          onApply={(sel) => void handleApplyAiVariant(sel)}
          onClose={() => setAiDirectorPlan(null)}
        />
      )}

      {replaceModalSeg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setReplaceModalSeg(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#11151E] border border-white/15 p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-slate-100">جایگزینی عنوان / برچسب بخش</h3>
            <p className="text-[11px] text-slate-400">
              نام منبع جدید این بخش را وارد کنید یا برای تغییر تصویر از لایه B-roll استفاده کنید.
            </p>
            <input
              type="text"
              value={replaceModalSeg.label}
              onChange={(e) =>
                setReplaceModalSeg((prev) => (prev ? { ...prev, label: e.target.value } : null))
              }
              className="w-full px-3 py-2 text-xs bg-[#171B24] border border-white/15 rounded-lg text-slate-100"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplaceModalSeg(null)}
                className="px-3 py-1.5 text-xs rounded-lg bg-white/[0.06] text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  const val = replaceModalSeg.label.trim();
                  if (val) {
                    handleUpdateSegment(replaceModalSeg.id, {
                      label: val,
                      sourceLabel: val,
                    });
                    showToast("برچسب بخش جایگزین شد.");
                  }
                  setReplaceModalSeg(null);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 text-[#0B0D11] cursor-pointer"
              >
                ذخیره
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1A202C] border border-amber-400/50 text-xs font-medium text-amber-200 shadow-xl whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
