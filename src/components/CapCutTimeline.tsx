import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Copy,
  Eye,
  EyeOff,
  Film,
  Layers,
  Lock,
  Maximize2,
  Mic,
  Music2,
  Plus,
  RotateCcw,
  Scissors,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ANIMATED_OVERLAY_PRESETS,
  EFFECT_PRESETS,
  FILTER_PRESETS,
  FONT_FAMILY_PRESETS,
  MEME_PRESETS,
  OVERLAY_ANIMATION_PRESETS,
  SFX_PRESETS,
  TRANSITION_PRESETS,
} from "../data/presets";
import type {
  AnimatedOverlayClip,
  AnimatedOverlayKind,
  AudioClip,
  CameraMode,
  EffectId,
  FilterId,
  FxLayerClip,
  MemeEvent,
  OverlayAnimationId,
  OverlayVideoClip,
  SelectionTarget,
  SfxEvent,
  TextOverlay,
  TimelineTrackConfig,
  TimelineTrackKind,
  TransitionClip,
  TransitionId,
  VideoSegment,
} from "../types/editor";
import {
  computeCenteredCropForAspect,
  CROP_RATIO_PRESETS,
  type CropRatioId,
} from "../utils/cropPresets";
import {
  DEFAULT_TRACK_IDS,
  ensureTracks,
  isTrackLocked,
  moveRange,
  resizeRange,
} from "../utils/multitrackOps";
import { getSegmentSpeedSummary } from "../utils/speedRamp";
import { formatTimecode, getKeptDuration, getRemovedDuration } from "../utils/time";

export interface CapCutTimelineProps {
  duration: number;
  currentTime: number;
  zoom: number;
  skipDeleted: boolean;
  isDemoMode: boolean;
  muted: boolean;
  tracks?: TimelineTrackConfig[];
  segments: VideoSegment[];
  brollClips?: OverlayVideoClip[];
  audioClips?: AudioClip[];
  animatedOverlays?: AnimatedOverlayClip[];
  fxClips?: FxLayerClip[];
  transitionClips?: TransitionClip[];
  sfxEvents: SfxEvent[];
  memeEvents: MemeEvent[];
  textOverlays: TextOverlay[];
  selection: SelectionTarget;
  onZoomChange: (zoom: number) => void;
  onZoomFit?: () => void;
  onSeek: (time: number) => void;
  onSelect: (target: SelectionTarget) => void;
  onToggleMute: () => void;
  onSplitAtPlayhead: () => void;
  onToggleDeleteSelected: () => void;
  onDeleteSelectedPermanent?: () => void;
  onDuplicateSelected?: () => void;
  onClearTrack?: (trackKind: TimelineTrackKind) => void;
  onToggleSkipDeleted: () => void;
  onRestoreAllSegments: () => void;
  onUploadMainVideo: () => void;
  onClearMainVideo?: () => void;
  onUpdateTrack: (trackId: string, patch: Partial<TimelineTrackConfig>) => void;
  onMoveClip: (
    type: Exclude<NonNullable<SelectionTarget>["type"], "segment">,
    id: string,
    start: number,
    end: number
  ) => void;
  onAddAudioTrackFile: () => void;
  onAddBrollClip: () => void;
  onAddChromaOverlay?: () => void;
  onAddAnimatedOverlay: (kind: AnimatedOverlayKind) => void;
  onAddFxClip: (effect: EffectId) => void;
  onAddTransitionClip: (transition: TransitionId) => void;
  onAddQuickText: () => void;
  onAddQuickMeme: () => void;
  onAddQuickSfx: () => void;
  onOpenFacecam?: () => void;
  onUpdateSegment?: (id: string, patch: Partial<VideoSegment>) => void;
  onUpdateAudioClip: (id: string, patch: Partial<AudioClip>) => void;
  onUpdateBrollClip: (id: string, patch: Partial<OverlayVideoClip>) => void;
  onUpdateAnimatedOverlay: (id: string, patch: Partial<AnimatedOverlayClip>) => void;
  onUpdateFxClip: (id: string, patch: Partial<FxLayerClip>) => void;
  onUpdateTransitionClip: (id: string, patch: Partial<TransitionClip>) => void;
  onUpdateMemeEvent: (id: string, patch: Partial<MemeEvent>) => void;
  onUpdateTextOverlay: (id: string, patch: Partial<TextOverlay>) => void;
  onUpdateSfxEvent?: (id: string, patch: Partial<SfxEvent>) => void;
  noiseReduction?: number;
  onNoiseReductionChange?: (value: number) => void;
  timelinePanelHeight?: number;
  onChangeTimelinePanelHeight?: (height: number) => void;
  timelinePanelMin?: number;
  timelinePanelMax?: number;
}

type DragState =
  | {
      type: "audio" | "broll" | "overlay" | "fx" | "transition" | "meme" | "text";
      id: string;
      mode: "move" | "trim-start" | "trim-end";
      originClientX: number;
      origStart: number;
      origEnd: number;
    }
  | {
      type: "sfx";
      id: string;
      mode: "sfx-move" | "sfx-resize";
      originClientX: number;
      origTime: number;
      origScale: number;
      baseDuration: number;
    }
  | {
      type: "segment";
      id: string;
      mode: "seg-trim-start" | "seg-trim-end";
      originClientX: number;
      origStart: number;
      origEnd: number;
    };

type HeightDragState = {
  key: string;
  originClientY: number;
  origHeight: number;
  min: number;
  max: number;
};

const TRACK_HEIGHTS_STORAGE_KEY = "tadvingar_track_heights_v1";
const TRACK_HEADER_WIDTH_KEY = "tadvingar_track_header_w_v1";

const ANIM_OVERLAY_OPTIONS = ANIMATED_OVERLAY_PRESETS.map((p) => ({
  id: p.id,
  label: p.name,
}));

export function CapCutTimeline({
  duration,
  currentTime,
  zoom,
  skipDeleted,
  isDemoMode,
  muted,
  tracks,
  segments,
  brollClips = [],
  audioClips = [],
  animatedOverlays = [],
  fxClips = [],
  transitionClips = [],
  sfxEvents,
  memeEvents,
  textOverlays,
  selection,
  onZoomChange,
  onZoomFit,
  onSeek,
  onSelect,
  onToggleMute,
  onSplitAtPlayhead,
  onToggleDeleteSelected,
  onDeleteSelectedPermanent,
  onDuplicateSelected,
  onClearTrack,
  onToggleSkipDeleted,
  onRestoreAllSegments,
  onUploadMainVideo,
  onClearMainVideo,
  onUpdateTrack,
  onMoveClip,
  onAddAudioTrackFile,
  onAddBrollClip,
  onAddChromaOverlay,
  onAddAnimatedOverlay,
  onAddFxClip,
  onAddTransitionClip,
  onAddQuickText,
  onAddQuickMeme,
  onAddQuickSfx,
  onOpenFacecam,
  onUpdateSegment,
  onUpdateAudioClip,
  onUpdateBrollClip,
  onUpdateAnimatedOverlay,
  onUpdateFxClip,
  onUpdateTransitionClip,
  onUpdateMemeEvent,
  onUpdateTextOverlay,
  onUpdateSfxEvent,
  noiseReduction = 0,
  onNoiseReductionChange,
  timelinePanelHeight,
  onChangeTimelinePanelHeight,
  timelinePanelMin = 180,
  timelinePanelMax = 520,
}: CapCutTimelineProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const trackContainerRef = useRef<HTMLDivElement>(null);
  const laneRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const isDraggingPlayhead = useRef(false);
  const dragRef = useRef<DragState | null>(null);
  const heightDragRef = useRef<HeightDragState | null>(null);
  const headerWidthDragRef = useRef<{ originClientX: number; origWidth: number } | null>(null);
  const [showAllTracks, setShowAllTracks] = useState(false);
  const [showNoisePanel, setShowNoisePanel] = useState(false);
  const [showHeightPanel, setShowHeightPanel] = useState(false);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const justAddedTimerRef = useRef<number | null>(null);
  const [headerWidth, setHeaderWidth] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(TRACK_HEADER_WIDTH_KEY));
      if (Number.isFinite(raw) && raw >= 76 && raw <= 180) return raw;
    } catch {
      // ignore storage errors
    }
    return typeof window !== "undefined" && window.innerWidth < 640 ? 84 : 114;
  });
  const [trackHeights, setTrackHeights] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(TRACK_HEIGHTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(TRACK_HEIGHTS_STORAGE_KEY, JSON.stringify(trackHeights));
    } catch {
      // ignore
    }
  }, [trackHeights]);

  useEffect(() => {
    const onResize = () => {
      try {
        if (localStorage.getItem(TRACK_HEADER_WIDTH_KEY)) return;
      } catch {
        // ignore
      }
      setHeaderWidth(window.innerWidth < 640 ? 84 : 114);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const beginHeaderWidthDrag = (e: React.PointerEvent) => {
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    headerWidthDragRef.current = { originClientX: e.clientX, origWidth: headerWidth };
  };

  const handleHeaderWidthDragMove = (e: React.PointerEvent) => {
    const hd = headerWidthDragRef.current;
    if (!hd) return;
    // In RTL, headers sit on the RIGHT side, so dragging LEFT widens them
    const deltaX = hd.originClientX - e.clientX;
    setHeaderWidth(Math.round(Math.max(70, Math.min(180, hd.origWidth + deltaX))));
  };

  const endHeaderWidthDrag = (e: React.PointerEvent) => {
    if (!headerWidthDragRef.current) return;
    headerWidthDragRef.current = null;
    try {
      localStorage.setItem(TRACK_HEADER_WIDTH_KEY, String(headerWidth));
    } catch {
      // ignore
    }
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const getTrackHeight = (key: string): number => {
    if (key === "video") {
      return Math.max(40, Math.min(118, trackHeights.video ?? 56));
    }
    return Math.max(30, Math.min(82, trackHeights[key] ?? trackHeights.__subDefault ?? 40));
  };

  const currentSubTrackDefault = Math.round(trackHeights.__subDefault ?? 40);

  const applyTrackHeightPreset = (preset: "compact" | "normal" | "tall") => {
    if (preset === "compact") {
      setTrackHeights({ video: 44, __subDefault: 32 });
    } else if (preset === "normal") {
      setTrackHeights({ video: 56, __subDefault: 40 });
    } else {
      setTrackHeights({ video: 78, __subDefault: 56 });
    }
  };

  const applyUniformSubHeight = (subPx: number) => {
    const clamped = Math.round(Math.max(30, Math.min(80, subPx)));
    const videoPx = Math.round(Math.max(42, Math.min(118, clamped * 1.4)));
    setTrackHeights({ video: videoPx, __subDefault: clamped });
  };

  const resetAllTrackHeights = () => {
    setTrackHeights({ video: 56, __subDefault: 40 });
    setHeaderWidth(typeof window !== "undefined" && window.innerWidth < 640 ? 84 : 114);
  };

  const beginHeightDrag = (
    e: React.PointerEvent,
    key: string,
    min: number,
    max: number
  ) => {
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    heightDragRef.current = {
      key,
      originClientY: e.clientY,
      origHeight: getTrackHeight(key),
      min,
      max,
    };
  };

  const handleHeightDragMove = (e: React.PointerEvent) => {
    const hd = heightDragRef.current;
    if (!hd) return;
    const next = Math.round(
      Math.max(hd.min, Math.min(hd.max, hd.origHeight + (e.clientY - hd.originClientY)))
    );
    setTrackHeights((prev) => ({ ...prev, [hd.key]: next }));
  };

  const endHeightDrag = (e: React.PointerEvent) => {
    if (!heightDragRef.current) return;
    heightDragRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const orderedTracks = useMemo(() => ensureTracks(tracks), [tracks]);
  const safeDuration = Math.max(1, duration);
  const pxPerSecond = 26 * zoom;
  const totalWidth = Math.max(760, Math.ceil(safeDuration * pxPerSecond));

  const keptSec = useMemo(() => getKeptDuration(segments), [segments]);
  const removedSec = useMemo(() => getRemovedDuration(segments), [segments]);

  // Auto-scroll newly added clips/items into full vertical & horizontal view so nothing looks half-clipped
  const totalSubItemsRef = useRef(
    audioClips.length +
      brollClips.length +
      animatedOverlays.length +
      fxClips.length +
      transitionClips.length +
      sfxEvents.length +
      memeEvents.length +
      textOverlays.length
  );

  useEffect(() => {
    const nextCount =
      audioClips.length +
      brollClips.length +
      animatedOverlays.length +
      fxClips.length +
      transitionClips.length +
      sfxEvents.length +
      memeEvents.length +
      textOverlays.length;
    const added = nextCount > totalSubItemsRef.current;
    totalSubItemsRef.current = nextCount;
    if (!added || !selection) return;

    const kindMap: Record<string, string> = {
      audio: "audio",
      broll: "broll",
      overlay: "overlay",
      fx: "fx",
      transition: "transition",
      sfx: "sfx",
      meme: "image",
      text: "text",
      segment: "video",
    };
    const laneKey = kindMap[selection.type];
    setJustAddedId(selection.id);
    if (justAddedTimerRef.current !== null) {
      window.clearTimeout(justAddedTimerRef.current);
    }
    justAddedTimerRef.current = window.setTimeout(() => {
      setJustAddedId(null);
      justAddedTimerRef.current = null;
    }, 2400);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const scrollEl = scrollAreaRef.current;
        const laneEl = laneKey ? laneRefs.current[laneKey] : null;
        if (!scrollEl) return;

        let targetTop = scrollEl.scrollTop;
        if (laneEl) {
          const sRect = scrollEl.getBoundingClientRect();
          const lRect = laneEl.getBoundingClientRect();
          const stickyRulerH = 28;
          // Scroll only when the lane is partially clipped by the sticky ruler or bottom scrollbar
          if (lRect.top < sRect.top + stickyRulerH) {
            targetTop = Math.max(0, scrollEl.scrollTop + (lRect.top - (sRect.top + stickyRulerH)) - 6);
          } else if (lRect.bottom > sRect.bottom - 20) {
            targetTop = Math.max(0, scrollEl.scrollTop + (lRect.bottom - (sRect.bottom - 20)) + 6);
          }
        }

        let targetLeft = scrollEl.scrollLeft;
        let focusTime: number | null = null;
        if (selection.type === "audio") focusTime = audioClips.find((c) => c.id === selection.id)?.start ?? null;
        else if (selection.type === "broll") focusTime = brollClips.find((c) => c.id === selection.id)?.start ?? null;
        else if (selection.type === "overlay") focusTime = animatedOverlays.find((c) => c.id === selection.id)?.start ?? null;
        else if (selection.type === "fx") focusTime = fxClips.find((c) => c.id === selection.id)?.start ?? null;
        else if (selection.type === "transition") focusTime = transitionClips.find((c) => c.id === selection.id)?.start ?? null;
        else if (selection.type === "meme") focusTime = memeEvents.find((c) => c.id === selection.id)?.start ?? null;
        else if (selection.type === "text") focusTime = textOverlays.find((c) => c.id === selection.id)?.start ?? null;
        else if (selection.type === "sfx") focusTime = sfxEvents.find((c) => c.id === selection.id)?.time ?? null;

        if (focusTime !== null) {
          const targetX = (focusTime / safeDuration) * totalWidth;
          const usableW = Math.max(120, scrollEl.clientWidth - headerWidth);
          if (targetX < scrollEl.scrollLeft + 20 || targetX > scrollEl.scrollLeft + usableW - 90) {
            targetLeft = Math.max(0, targetX - usableW * 0.28);
          }
        }

        scrollEl.scrollTo({ left: targetLeft, top: targetTop, behavior: "smooth" });
      });
    });
  }, [
    audioClips,
    brollClips,
    animatedOverlays,
    fxClips,
    transitionClips,
    sfxEvents,
    memeEvents,
    textOverlays,
    selection,
    safeDuration,
    totalWidth,
  ]);

  useEffect(() => {
    return () => {
      if (justAddedTimerRef.current !== null) {
        window.clearTimeout(justAddedTimerRef.current);
      }
    };
  }, []);

  const { majorTicks, minorTicks } = useMemo(() => {
    const majorStep =
      zoom >= 3.0
        ? 1
        : zoom >= 1.8
        ? 2
        : zoom >= 0.9
        ? 5
        : zoom >= 0.45
        ? 10
        : 30;
    const minorStep = majorStep >= 10 ? majorStep / 5 : majorStep / 2;
    const major: number[] = [];
    const minor: number[] = [];
    for (let t = 0; t <= safeDuration + 0.001; t += majorStep) {
      major.push(Number(t.toFixed(2)));
    }
    if (minorStep >= 0.5 && safeDuration / minorStep <= 240) {
      for (let t = minorStep; t < safeDuration; t += minorStep) {
        const rounded = Number(t.toFixed(2));
        if (!major.some((m) => Math.abs(m - rounded) < 0.01)) {
          minor.push(rounded);
        }
      }
    }
    return { majorTicks: major, minorTicks: minor };
  }, [safeDuration, zoom]);

  const trackHasItems = (kind: TimelineTrackKind): boolean => {
    switch (kind) {
      case "video":
        return true;
      case "audio":
        return audioClips.length > 0;
      case "text":
        return textOverlays.length > 0;
      case "image":
        return memeEvents.length > 0;
      case "broll":
        return brollClips.length > 0;
      case "overlay":
        return animatedOverlays.length > 0;
      case "fx":
        return fxClips.length > 0;
      case "transition":
        return transitionClips.length > 0;
      case "sfx":
        return sfxEvents.length > 0;
      case "facecam":
        return false;
      default:
        return false;
    }
  };

  // CapCut philosophy: show Main Video + tracks with clips (or all 11 when expanded!)
  const visibleSubTracks = useMemo(() => {
    const subs = orderedTracks.filter((t) => t.kind !== "video");
    if (showAllTracks) return subs;
    return subs.filter((t) => trackHasItems(t.kind));
  }, [
    orderedTracks,
    showAllTracks,
    audioClips.length,
    textOverlays.length,
    memeEvents.length,
    brollClips.length,
    animatedOverlays.length,
    fxClips.length,
    transitionClips.length,
    sfxEvents.length,
  ]);

  const videoTrack = useMemo(
    () => orderedTracks.find((t) => t.kind === "video"),
    [orderedTracks]
  );

  const selectedSegment =
    selection?.type === "segment"
      ? segments.find((s) => s.id === selection.id)
      : undefined;
  const selectedAudio =
    selection?.type === "audio"
      ? audioClips.find((c) => c.id === selection.id)
      : undefined;
  const selectedBroll =
    selection?.type === "broll"
      ? brollClips.find((c) => c.id === selection.id)
      : undefined;
  const selectedOverlay =
    selection?.type === "overlay"
      ? animatedOverlays.find((c) => c.id === selection.id)
      : undefined;
  const selectedFx =
    selection?.type === "fx"
      ? fxClips.find((c) => c.id === selection.id)
      : undefined;
  const selectedTrans =
    selection?.type === "transition"
      ? transitionClips.find((c) => c.id === selection.id)
      : undefined;
  const selectedMeme =
    selection?.type === "meme"
      ? memeEvents.find((m) => m.id === selection.id)
      : undefined;
  const selectedText =
    selection?.type === "text"
      ? textOverlays.find((t) => t.id === selection.id)
      : undefined;
  const selectedSfx =
    selection?.type === "sfx"
      ? sfxEvents.find((s) => s.id === selection.id)
      : undefined;

  const seekFromClientX = (clientX: number) => {
    const el = trackContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const t = (x / rect.width) * safeDuration;
    onSeek(Number(t.toFixed(2)));
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingPlayhead.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    seekFromClientX(e.clientX);
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPlayhead.current) return;
    seekFromClientX(e.clientX);
  };

  const handleRulerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingPlayhead.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const beginClipDrag = (
    e: React.PointerEvent,
    trackId: string,
    type: Exclude<DragState["type"], "segment" | "sfx">,
    id: string,
    mode: "move" | "trim-start" | "trim-end",
    start: number,
    end: number
  ) => {
    if (isTrackLocked(tracks, trackId)) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = {
      type,
      id,
      mode,
      originClientX: e.clientX,
      origStart: start,
      origEnd: end,
    };
    onSelect({ type, id });
  };

  const beginSfxDrag = (
    e: React.PointerEvent,
    trackId: string,
    id: string,
    mode: "sfx-move" | "sfx-resize",
    origTime: number,
    origScale: number,
    baseDuration: number
  ) => {
    if (isTrackLocked(tracks, trackId) || !onUpdateSfxEvent) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = {
      type: "sfx",
      id,
      mode,
      originClientX: e.clientX,
      origTime,
      origScale,
      baseDuration,
    };
    onSelect({ type: "sfx", id });
  };

  const beginSegmentTrim = (
    e: React.PointerEvent,
    id: string,
    mode: "seg-trim-start" | "seg-trim-end",
    start: number,
    end: number
  ) => {
    if (!onUpdateSegment || (videoTrack && videoTrack.locked)) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = {
      type: "segment",
      id,
      mode,
      originClientX: e.clientX,
      origStart: start,
      origEnd: end,
    };
    onSelect({ type: "segment", id });
  };

  const handleClipDragMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const container = trackContainerRef.current;
    if (!drag || !container) return;
    const dx = e.clientX - drag.originClientX;
    const dt = (dx / totalWidth) * safeDuration;
    if (drag.type === "segment") {
      if (!onUpdateSegment) return;
      if (drag.mode === "seg-trim-start") {
        const nextStart = Number(
          Math.max(0, Math.min(drag.origEnd - 0.4, drag.origStart + dt)).toFixed(2)
        );
        onUpdateSegment(drag.id, { start: nextStart });
      } else {
        const nextEnd = Number(
          Math.max(drag.origStart + 0.4, Math.min(safeDuration, drag.origEnd + dt)).toFixed(2)
        );
        onUpdateSegment(drag.id, { end: nextEnd });
      }
      return;
    }
    if (drag.type === "sfx") {
      if (!onUpdateSfxEvent) return;
      if (drag.mode === "sfx-move") {
        const nextTime = Number(
          Math.max(0, Math.min(Math.max(0, safeDuration - 0.1), drag.origTime + dt)).toFixed(2)
        );
        onUpdateSfxEvent(drag.id, { time: nextTime });
      } else {
        const base = Math.max(0.15, drag.baseDuration);
        const nextScale = Number(
          Math.max(0.45, Math.min(2.2, (drag.origScale * base + dt) / base)).toFixed(2)
        );
        onUpdateSfxEvent(drag.id, { durationScale: nextScale });
      }
      return;
    }
    if (drag.mode === "move") {
      const moved = moveRange(drag.origStart, drag.origEnd, dt, safeDuration);
      onMoveClip(drag.type, drag.id, moved.start, moved.end);
    } else if (drag.mode === "trim-start") {
      const next = resizeRange(drag.origStart, drag.origEnd, "start", drag.origStart + dt, safeDuration, 0.3);
      onMoveClip(drag.type, drag.id, next.start, next.end);
    } else {
      const next = resizeRange(drag.origStart, drag.origEnd, "end", drag.origEnd + dt, safeDuration, 0.3);
      onMoveClip(drag.type, drag.id, next.start, next.end);
    }
  };

  const endClipDrag = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleTrackAdd = (track: TimelineTrackConfig) => {
    switch (track.kind) {
      case "audio":
        onAddAudioTrackFile();
        break;
      case "broll":
        onAddBrollClip();
        break;
      case "overlay":
        onAddAnimatedOverlay("confetti");
        break;
      case "fx":
        onAddFxClip("shake");
        break;
      case "transition":
        onAddTransitionClip("flash");
        break;
      case "text":
        onAddQuickText();
        break;
      case "image":
        onAddQuickMeme();
        break;
      case "sfx":
        onAddQuickSfx();
        break;
      case "facecam":
        onOpenFacecam?.();
        break;
      default:
        break;
    }
  };

  const playheadPct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));

  const renderRangeClip = (opts: {
    key: string;
    track: TimelineTrackConfig;
    type: Exclude<DragState["type"], "segment" | "sfx">;
    id: string;
    start: number;
    end: number;
    label: string;
    bgClass: string;
  }) => {
    const rawLeftPct = Math.max(0, Math.min(96, (opts.start / safeDuration) * 100));
    const widthPct = Math.max(2.4, Math.min(100 - rawLeftPct, ((opts.end - opts.start) / safeDuration) * 100));
    const isSelected = selection?.type === opts.type && selection.id === opts.id;
    const isFresh = justAddedId === opts.id;
    const locked = opts.track.locked;
    const durText = `${Math.max(0.1, opts.end - opts.start).toFixed(1)}s`;

    return (
      <div
        key={opts.key}
        role="button"
        tabIndex={0}
        dir="rtl"
        data-testid={`timeline-clip-${opts.type}-${opts.id}`}
        data-clip-type={opts.type}
        aria-label={opts.label}
        onClick={(e) => {
          e.stopPropagation();
          onSelect({ type: opts.type, id: opts.id });
        }}
        onPointerDown={(e) =>
          beginClipDrag(e, opts.track.id, opts.type, opts.id, "move", opts.start, opts.end)
        }
        onPointerMove={handleClipDragMove}
        onPointerUp={endClipDrag}
        onPointerCancel={endClipDrag}
        style={{
          left: `${rawLeftPct}%`,
          width: `${widthPct}%`,
          minWidth: "68px",
        }}
        className={`absolute top-[3px] bottom-[3px] rounded-md px-3.5 text-[10px] font-medium flex items-center justify-between gap-1 overflow-hidden select-none touch-none transition-shadow ${
          locked ? "cursor-not-allowed opacity-60" : "cursor-grab active:cursor-grabbing"
        } ${opts.bgClass} ${
          isFresh
            ? "ring-2 ring-amber-300 text-white z-30 shadow-[0_0_16px_rgba(251,191,36,0.75)]"
            : isSelected
            ? "ring-2 ring-white text-white z-20 shadow-md"
            : "hover:ring-1 hover:ring-white/50 z-10"
        }`}
      >
        {!locked && (
          <span
            data-testid={`trim-start-${opts.type}-${opts.id}`}
            onPointerDown={(e) =>
              beginClipDrag(e, opts.track.id, opts.type, opts.id, "trim-start", opts.start, opts.end)
            }
            onPointerMove={handleClipDragMove}
            onPointerUp={endClipDrag}
            onPointerCancel={endClipDrag}
            title="کشیدن برای تغییر شروع"
            className={`absolute left-0 top-0 bottom-0 w-3 rounded-l flex items-center justify-center cursor-ew-resize touch-none z-20 transition-colors ${
              isSelected ? "bg-white" : "bg-white/25 hover:bg-white/70"
            }`}
          >
            <span className={`w-[2px] h-3 rounded-full ${isSelected ? "bg-slate-700" : "bg-white/80"}`} />
          </span>
        )}
        <span className="truncate leading-none px-0.5">{opts.label}</span>
        <span
          className={`font-mono-num text-[9px] text-white/75 shrink-0 ${
            isSelected || widthPct >= 8 ? "hidden sm:inline" : "hidden"
          }`}
        >
          {durText}
        </span>
        {!locked && (
          <span
            data-testid={`trim-end-${opts.type}-${opts.id}`}
            onPointerDown={(e) =>
              beginClipDrag(e, opts.track.id, opts.type, opts.id, "trim-end", opts.start, opts.end)
            }
            onPointerMove={handleClipDragMove}
            onPointerUp={endClipDrag}
            onPointerCancel={endClipDrag}
            title="کشیدن برای تغییر پایان"
            className={`absolute right-0 top-0 bottom-0 w-3 rounded-r flex items-center justify-center cursor-ew-resize touch-none z-20 transition-colors ${
              isSelected ? "bg-white" : "bg-white/25 hover:bg-white/70"
            }`}
          >
            <span className={`w-[2px] h-3 rounded-full ${isSelected ? "bg-slate-700" : "bg-white/80"}`} />
          </span>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="تایم‌لاین"
      className="h-full min-h-0 flex flex-col bg-[#110D0B] select-none"
    >
      {/* Top Timeline Utility Strip (warm cinema dark, slim for max manual editing space) */}
      <div className="h-9 shrink-0 px-1.5 flex items-center justify-between gap-1.5 bg-[#18120F] border-b border-amber-200/[0.08] overflow-x-auto">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            className="inline-flex items-center gap-1 h-6.5 px-2 text-[11px] font-medium text-white bg-white/[0.07] hover:bg-white/[0.13] rounded-md cursor-pointer whitespace-nowrap"
            title="برش در محل نشانگر"
          >
            <Scissors className="w-3.5 h-3.5" />
            برش
          </button>

          <button
            type="button"
            disabled={!selection}
            onClick={onToggleDeleteSelected}
            className="inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-35 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3 h-3" />
            {selectedSegment ? (selectedSegment.keep ? "حذف" : "بازگردانی") : "حذف"}
          </button>

          {selectedSegment && onDeleteSelectedPermanent && (
            <button
              type="button"
              onClick={onDeleteSelectedPermanent}
              className="inline-flex items-center gap-1 h-6.5 px-1.5 text-[10px] font-semibold text-red-300 bg-red-500/15 hover:bg-red-500/25 rounded-md cursor-pointer whitespace-nowrap"
              title="پاک کردن کامل بخش"
            >
              پاک دائم
            </button>
          )}

          {selection && onDuplicateSelected && (
            <button
              type="button"
              onClick={onDuplicateSelected}
              className="inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] rounded-md cursor-pointer whitespace-nowrap"
              title="کپی"
            >
              <Copy className="w-3 h-3" />
              <span className="hidden sm:inline">کپی</span>
            </button>
          )}

          {onNoiseReductionChange && (
            <button
              type="button"
              data-testid="timeline-noise-toggle"
              onClick={() => setShowNoisePanel((v) => !v)}
              className={`inline-flex items-center gap-1 h-6.5 px-2 text-[10px] font-semibold rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                showNoisePanel || noiseReduction > 0.01
                  ? "bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40"
                  : "bg-white/[0.05] text-slate-300 hover:text-white hover:bg-white/[0.1]"
              }`}
              title="تنظیم دستی کاهش نویز صدا (زنده و خروجی)"
            >
              <Mic className="w-3 h-3 text-sky-300" />
              <span>نویز</span>
              {noiseReduction > 0.01 && (
                <span className="font-mono-num text-[10px] text-sky-200">
                  {Math.round(noiseReduction * 100)}%
                </span>
              )}
            </button>
          )}

          <div className="hidden sm:block w-px h-4 bg-white/10 mx-0.5" />

          <button
            type="button"
            onClick={onAddAudioTrackFile}
            title="آپلود فایل صوتی یا موسیقی"
            className="hidden sm:inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.07] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Music2 className="w-3 h-3 text-emerald-400" />
            موسیقی
          </button>
          <button
            type="button"
            data-testid="timeline-quick-add-sfx"
            onClick={onAddQuickSfx}
            title="افزودن افکت صوتی قابل جابه‌جایی و تغییر مدت"
            className="hidden sm:inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.07] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="w-3 h-3 text-blue-400" />
            افکت صدا
          </button>
          <button
            type="button"
            onClick={onAddQuickText}
            className="hidden sm:inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.07] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Type className="w-3 h-3 text-sky-400" />
            متن
          </button>
          <button
            type="button"
            onClick={onAddQuickMeme}
            className="hidden sm:inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.07] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Smile className="w-3 h-3 text-pink-400" />
            میم
          </button>
          <button
            type="button"
            onClick={() => onAddFxClip("shake")}
            className="hidden md:inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.07] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3 text-amber-400" />
            افکت
          </button>
          <button
            type="button"
            onClick={onAddBrollClip}
            className="hidden md:inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.07] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Film className="w-3 h-3 text-blue-400" />
            B-roll
          </button>
          {onAddChromaOverlay && (
            <button
              type="button"
              data-testid="timeline-quick-add-chroma"
              onClick={onAddChromaOverlay}
              title="افزودن ویدیو یا تصویر با پرده سبز (کروماکی)"
              className="hidden md:inline-flex items-center gap-1 h-6.5 px-2 text-[11px] font-semibold text-emerald-300 hover:text-emerald-100 bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/25 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3" />
              پرده سبز
            </button>
          )}

          {removedSec > 0.05 && (
            <button
              type="button"
              onClick={onRestoreAllSegments}
              className="inline-flex items-center gap-1 h-6.5 px-1.5 text-[10px] text-emerald-300 hover:bg-emerald-500/15 rounded-md cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              بازگردانی
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="timeline-height-toggle"
            onClick={() => setShowHeightPanel((v) => !v)}
            className={`inline-flex items-center gap-1 h-6.5 px-2 text-[10px] font-semibold rounded-md cursor-pointer whitespace-nowrap transition-colors ${
              showHeightPanel
                ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/45"
                : "bg-amber-100/[0.06] text-stone-200 hover:text-white hover:bg-amber-100/[0.12]"
            }`}
            title="تنظیم ارتفاع لایه‌ها و پنل تایم‌لاین"
          >
            <span>ارتفاع</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAllTracks((v) => !v)}
            className={`inline-flex items-center gap-1 h-6.5 px-1.5 text-[10px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
              showAllTracks
                ? "bg-blue-600/25 text-blue-300"
                : "bg-white/[0.05] text-slate-400 hover:text-white"
            }`}
            title="نمایش یا جمع‌کردن لایه‌های خالی"
          >
            <Layers className="w-3 h-3" />
            <span className="hidden sm:inline">
              {showAllTracks ? "لایه‌های فعال" : `همه (${orderedTracks.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleSkipDeleted}
            className={`hidden sm:inline-flex items-center gap-1 h-6.5 px-1.5 text-[10px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
              skipDeleted ? "text-sky-300 bg-sky-500/15" : "text-slate-400 bg-white/[0.05]"
            }`}
          >
            {skipDeleted ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            {skipDeleted ? "پرش" : "همه"}
          </button>

          <span className="hidden xl:inline font-mono-num text-[10px] text-slate-500 whitespace-nowrap">
            {formatTimecode(keptSec)}
          </span>

          {/* Mobile compact zoom controls */}
          <div className="flex sm:hidden items-center gap-0.5">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.25, Number((zoom - 0.35).toFixed(2))))}
              className="p-1 text-slate-300 bg-white/[0.06] rounded cursor-pointer"
              aria-label="کوچک‌نمایی تایم‌لاین"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(4.5, Number((zoom + 0.35).toFixed(2))))}
              className="p-1 text-slate-300 bg-white/[0.06] rounded cursor-pointer"
              aria-label="بزرگ‌نمایی تایم‌لاین"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1">
            {onZoomFit && (
              <button
                type="button"
                onClick={onZoomFit}
                className="p-1 text-slate-400 hover:text-white bg-white/[0.05] rounded cursor-pointer"
                title="تنظیم بزرگ‌نمایی روی کل ویدیو"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            )}
            <ZoomOut className="w-3 h-3 text-slate-500" />
            <input
              type="range"
              min={0.25}
              max={4.5}
              step={0.05}
              value={zoom}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="w-16 studio-slider"
              aria-label="بزرگ‌نمایی"
            />
            <ZoomIn className="w-3 h-3 text-slate-500" />
            <span className="font-mono-num text-[10px] text-slate-400 w-7 text-left">
              {zoom.toFixed(1)}x
            </span>
          </div>
        </div>
      </div>

      {/* Inline Track & Timeline Panel Height Control Panel (Mobile + Desktop!) */}
      {showHeightPanel && (
        <div
          data-testid="timeline-height-panel"
          className="shrink-0 px-2.5 py-2 bg-[#1D1511] border-b border-amber-400/25 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px]"
        >
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-amber-200/90 font-semibold ml-1">ارتفاع لایه‌ها:</span>
            {(
              [
                { id: "compact", label: "فشرده", val: 32 },
                { id: "normal", label: "متعادل", val: 40 },
                { id: "tall", label: "بزرگ", val: 56 },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyTrackHeightPreset(p.id)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                  Math.abs(currentSubTrackDefault - p.val) <= 2
                    ? "bg-amber-500 text-[#120D0B]"
                    : "bg-white/[0.07] text-stone-200 hover:bg-white/[0.14]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 min-w-[140px] flex-1 max-w-[210px]">
            <input
              type="range"
              min={30}
              max={76}
              step={2}
              value={currentSubTrackDefault}
              onChange={(e) => applyUniformSubHeight(Number(e.target.value))}
              aria-label="اسلایدر ارتفاع لایه‌ها"
              data-testid="track-height-slider"
              className="flex-1 studio-slider"
            />
            <span className="font-mono-num text-[10px] text-amber-200 w-8 text-left">
              {currentSubTrackDefault}px
            </span>
          </div>

          {typeof timelinePanelHeight === "number" && onChangeTimelinePanelHeight && (
            <div className="flex items-center gap-2 min-w-[175px] flex-1 max-w-[260px]">
              <span className="text-stone-300 font-medium whitespace-nowrap">ارتفاع پنل:</span>
              <input
                type="range"
                min={timelinePanelMin}
                max={timelinePanelMax}
                step={6}
                value={Math.max(timelinePanelMin, Math.min(timelinePanelMax, timelinePanelHeight))}
                onChange={(e) => onChangeTimelinePanelHeight(Number(e.target.value))}
                aria-label="اسلایدر ارتفاع کل پنل تایم‌لاین"
                data-testid="timeline-panel-height-slider"
                className="flex-1 studio-slider"
              />
              <span className="font-mono-num text-[10px] text-amber-200 w-9 text-left">
                {Math.round(timelinePanelHeight)}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={resetAllTrackHeights}
            className="px-2 py-0.5 rounded-md text-[10px] font-medium text-stone-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] cursor-pointer mr-auto"
          >
            بازنشانی
          </button>
        </div>
      )}

      {/* Inline Manual Noise Cancelling Panel (live DSP + MP4 export) */}
      {showNoisePanel && onNoiseReductionChange && (
        <div
          data-testid="timeline-noise-panel"
          className="shrink-0 px-2.5 py-1.5 bg-[#1B1410] border-b border-amber-400/25 flex flex-wrap items-center gap-2 text-[11px]"
        >
          <div className="flex items-center gap-1.5 text-amber-200 font-semibold whitespace-nowrap">
            <Mic className="w-3.5 h-3.5 text-amber-400" />
            <span>حذف نویز دستی:</span>
            <span className="font-mono-num text-white w-9 text-left">
              {Math.round(noiseReduction * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={noiseReduction}
            onChange={(e) => onNoiseReductionChange(Number(e.target.value))}
            className="flex-1 min-w-[120px] max-w-[260px] studio-slider"
            aria-label="میزان حذف نویز دستی"
            data-testid="manual-noise-slider"
          />
          <div className="flex items-center gap-1">
            {[
              { label: "خاموش", val: 0 },
              { label: "ملایم", val: 0.35 },
              { label: "متوسط", val: 0.65 },
              { label: "قوی", val: 1 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onNoiseReductionChange(preset.val)}
                className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                  Math.abs(noiseReduction - preset.val) < 0.04
                    ? "bg-amber-500 text-[#120D0B] font-bold"
                    : "bg-white/[0.07] text-stone-200 hover:bg-white/[0.14]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <span className="hidden md:inline text-[10px] text-stone-400 mr-auto">
            فیلتر زنده DSP (اعمال روی پخش و خروجی MP4)
          </span>
        </div>
      )}

      {/* Inline Contextual Editor Strip (only shows when something is selected) */}
      {(selectedSegment ||
        selectedAudio ||
        selectedBroll ||
        selectedOverlay ||
        selectedFx ||
        selectedTrans ||
        selectedMeme ||
        selectedText ||
        selectedSfx) && (
        <div
          data-testid="timeline-inline-editor"
          className="flex shrink-0 px-2.5 sm:px-3 py-1.5 bg-[#1A1411] border-b border-amber-200/[0.08] flex-nowrap overflow-x-auto items-center gap-2 text-[11px] timeline-scroll"
        >
          {selectedSegment && onUpdateSegment && (
            <>
              <input
                type="text"
                value={selectedSegment.label}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { label: e.target.value })}
                className="w-28 sm:w-44 px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
                aria-label="نام بخش"
              />
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={Math.max(0, selectedSegment.end - 0.5)}
                  value={Number(selectedSegment.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateSegment(selectedSegment.id, {
                      start: Number(Math.max(0, Math.min(selectedSegment.end - 0.5, Number(e.target.value) || 0)).toFixed(2)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                پایان:
                <input
                  type="number"
                  step={0.2}
                  min={selectedSegment.start + 0.5}
                  max={safeDuration}
                  value={Number(selectedSegment.end.toFixed(1))}
                  onChange={(e) =>
                    onUpdateSegment(selectedSegment.id, {
                      end: Number(Math.max(selectedSegment.start + 0.5, Math.min(safeDuration, Number(e.target.value) || safeDuration)).toFixed(2)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <select
                value={String(selectedSegment.speed ?? 1)}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { speed: Number(e.target.value) })}
                aria-label="سرعت بخش"
                className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white shrink-0"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map((sp) => (
                  <option key={sp} value={String(sp)}>{sp}x</option>
                ))}
              </select>
              <select
                value={selectedSegment.camMode || "pip"}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { camMode: e.target.value as CameraMode })}
                aria-label="حالت دوربین"
                className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                <option value="pip">تصویر + فیس‌کم</option>
                <option value="pip_zoom">فیس‌کم بزرگ</option>
                <option value="facecam_full">فیس‌کم تمام</option>
                <option value="gameplay_full">فقط اصلی</option>
              </select>
              <select
                value={selectedSegment.filter || "none"}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { filter: e.target.value as FilterId })}
                aria-label="فیلتر بخش"
                className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                {FILTER_PRESETS.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
              <select
                value={selectedSegment.effect || "none"}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { effect: e.target.value as EffectId })}
                aria-label="افکت بخش"
                className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                {EFFECT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={selectedSegment.transition || "cut"}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { transition: e.target.value as TransitionId })}
                aria-label="ترنزیشن بخش"
                className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                {TRANSITION_PRESETS.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                زوم:
                <input
                  type="range"
                  min={1}
                  max={2.2}
                  step={0.05}
                  value={selectedSegment.zoomLevel ?? 1}
                  onChange={(e) => onUpdateSegment(selectedSegment.id, { zoomLevel: Number(e.target.value) })}
                  aria-label="زوم بخش"
                  className="w-14 studio-slider"
                />
              </label>
            </>
          )}

          {selectedText && (
            <>
              <input
                type="text"
                value={selectedText.text}
                onChange={(e) => onUpdateTextOverlay(selectedText.id, { text: e.target.value })}
                aria-label="متن لایه"
                className="w-36 sm:w-44 px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              />
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={Math.max(0, selectedText.end - 0.3)}
                  value={Number(selectedText.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateTextOverlay(selectedText.id, {
                      start: Math.max(0, Math.min(selectedText.end - 0.3, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                پایان:
                <input
                  type="number"
                  step={0.2}
                  min={selectedText.start + 0.3}
                  max={safeDuration}
                  value={Number(selectedText.end.toFixed(1))}
                  onChange={(e) =>
                    onUpdateTextOverlay(selectedText.id, {
                      end: Math.max(selectedText.start + 0.3, Math.min(safeDuration, Number(e.target.value) || safeDuration)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                فونت:
                <select
                  value={selectedText.fontFamily || FONT_FAMILY_PRESETS[0].cssFamily}
                  onChange={(e) => onUpdateTextOverlay(selectedText.id, { fontFamily: e.target.value })}
                  aria-label="فونت متن"
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px] max-w-[115px]"
                >
                  {FONT_FAMILY_PRESETS.filter((f) => f.lang === "fa").map((f) => (
                    <option key={f.id} value={f.cssFamily}>{f.label.replace(" (محلی TTF)", "").replace(" TTF", "")}</option>
                  ))}
                </select>
              </label>
              <input
                type="color"
                aria-label="رنگ متن"
                value={selectedText.customColor || "#FBBF24"}
                onChange={(e) => onUpdateTextOverlay(selectedText.id, { customColor: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border border-white/20 shrink-0"
              />
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                سایز:
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={selectedText.scale ?? 1}
                  onChange={(e) => onUpdateTextOverlay(selectedText.id, { scale: Number(e.target.value) })}
                  aria-label="اندازه متن"
                  className="w-14 studio-slider"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                جایگاه:
                <select
                  value={selectedText.y < 0.35 ? "top" : selectedText.y > 0.65 ? "bottom" : "center"}
                  onChange={(e) => {
                    const y = e.target.value === "top" ? 0.18 : e.target.value === "center" ? 0.5 : 0.82;
                    onUpdateTextOverlay(selectedText.id, { y });
                  }}
                  aria-label="موقعیت عمودی متن"
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  <option value="top">بالا</option>
                  <option value="center">وسط</option>
                  <option value="bottom">پایین</option>
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                ورود:
                <select
                  value={selectedText.animIn || "pop"}
                  onChange={(e) => onUpdateTextOverlay(selectedText.id, { animIn: e.target.value as OverlayAnimationId })}
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  {OVERLAY_ANIMATION_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                خروج:
                <select
                  value={selectedText.animOut || "fade"}
                  onChange={(e) => onUpdateTextOverlay(selectedText.id, { animOut: e.target.value as OverlayAnimationId })}
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  {OVERLAY_ANIMATION_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
            </>
          )}

          {selectedMeme && (
            <>
              <input
                type="text"
                value={selectedMeme.caption ?? ""}
                onChange={(e) => onUpdateMemeEvent(selectedMeme.id, { caption: e.target.value })}
                placeholder="زیرنویس میم"
                aria-label="کپشن میم"
                className="w-28 px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              />
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={Math.max(0, selectedMeme.end - 0.3)}
                  value={Number(selectedMeme.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateMemeEvent(selectedMeme.id, {
                      start: Math.max(0, Math.min(selectedMeme.end - 0.3, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                پایان:
                <input
                  type="number"
                  step={0.2}
                  min={selectedMeme.start + 0.3}
                  max={safeDuration}
                  value={Number(selectedMeme.end.toFixed(1))}
                  onChange={(e) =>
                    onUpdateMemeEvent(selectedMeme.id, {
                      end: Math.max(selectedMeme.start + 0.3, Math.min(safeDuration, Number(e.target.value) || safeDuration)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                اندازه:
                <input
                  type="range"
                  min={0.18}
                  max={1.6}
                  step={0.04}
                  value={selectedMeme.scale ?? 0.9}
                  onChange={(e) => onUpdateMemeEvent(selectedMeme.id, { scale: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                ورود:
                <select
                  value={selectedMeme.animation || "pop"}
                  onChange={(e) => onUpdateMemeEvent(selectedMeme.id, { animation: e.target.value as MemeEvent["animation"] })}
                  aria-label="انیمیشن ورود میم"
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  <option value="pop">پاپ</option>
                  <option value="bounce">پرش</option>
                  <option value="shake">لرزش</option>
                  <option value="slide">اسلاید</option>
                  <option value="fade">محو</option>
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                کادر:
                <select
                  value={selectedMeme.cropAspect || "free"}
                  onChange={(e) => {
                    const id = e.target.value as CropRatioId;
                    onUpdateMemeEvent(selectedMeme.id, {
                      cropAspect: id,
                      crop: computeCenteredCropForAspect(16, 9, id),
                    });
                  }}
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  {CROP_RATIO_PRESETS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                خروج:
                <select
                  value={selectedMeme.animOut || "fade"}
                  onChange={(e) => onUpdateMemeEvent(selectedMeme.id, { animOut: e.target.value as OverlayAnimationId })}
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  {OVERLAY_ANIMATION_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                data-testid="meme-chroma-toggle"
                onClick={() =>
                  onUpdateMemeEvent(selectedMeme.id, {
                    chromaKey: {
                      colorHex: selectedMeme.chromaKey?.colorHex || "#00ff00",
                      similarity: selectedMeme.chromaKey?.similarity ?? 0.3,
                      smoothness: selectedMeme.chromaKey?.smoothness ?? 0.12,
                      spillSuppress: true,
                      enabled: !selectedMeme.chromaKey?.enabled,
                    },
                  })
                }
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer shrink-0 ${
                  selectedMeme.chromaKey?.enabled
                    ? "bg-emerald-500/30 text-emerald-200 border border-emerald-400/50"
                    : "bg-white/[0.07] text-slate-300 hover:bg-white/[0.14]"
                }`}
              >
                پرده سبز {selectedMeme.chromaKey?.enabled ? "فعال" : "خاموش"}
              </button>
              {selectedMeme.chromaKey?.enabled && (
                <>
                  <input
                    type="color"
                    aria-label="رنگ پرده حذف‌شده میم"
                    value={selectedMeme.chromaKey.colorHex || "#00ff00"}
                    onChange={(e) =>
                      onUpdateMemeEvent(selectedMeme.id, {
                        chromaKey: { ...selectedMeme.chromaKey!, colorHex: e.target.value },
                      })
                    }
                    className="w-5 h-5 rounded cursor-pointer bg-transparent border border-white/20 shrink-0"
                  />
                  <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                    حذف:
                    <input
                      type="range"
                      min={0.08}
                      max={0.65}
                      step={0.02}
                      value={selectedMeme.chromaKey.similarity ?? 0.3}
                      onChange={(e) =>
                        onUpdateMemeEvent(selectedMeme.id, {
                          chromaKey: { ...selectedMeme.chromaKey!, similarity: Number(e.target.value) },
                        })
                      }
                      className="w-12 studio-slider"
                    />
                  </label>
                </>
              )}
            </>
          )}

          {selectedAudio && (
            <>
              <input
                type="text"
                value={selectedAudio.name}
                onChange={(e) => onUpdateAudioClip(selectedAudio.id, { name: e.target.value })}
                aria-label="نام فایل صوتی"
                className="w-28 sm:w-36 px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-emerald-200 shrink-0"
              />
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={Math.max(0, safeDuration - 0.5)}
                  value={Number(selectedAudio.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateAudioClip(selectedAudio.id, {
                      start: Math.max(0, Math.min(safeDuration - 0.5, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                مدت:
                <input
                  type="number"
                  step={0.2}
                  min={0.5}
                  max={safeDuration}
                  value={Number(selectedAudio.duration.toFixed(1))}
                  onChange={(e) =>
                    onUpdateAudioClip(selectedAudio.id, {
                      duration: Math.max(0.5, Math.min(safeDuration, Number(e.target.value) || selectedAudio.duration)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                صدا:
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={selectedAudio.volume}
                  onChange={(e) => onUpdateAudioClip(selectedAudio.id, { volume: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                فید ورود:
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={5}
                  value={Number((selectedAudio.fadeIn ?? 0).toFixed(1))}
                  onChange={(e) => onUpdateAudioClip(selectedAudio.id, { fadeIn: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
                  className="w-12 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                فید خروج:
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={5}
                  value={Number((selectedAudio.fadeOut ?? 0).toFixed(1))}
                  onChange={(e) => onUpdateAudioClip(selectedAudio.id, { fadeOut: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
                  className="w-12 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <button
                type="button"
                onClick={() => onUpdateAudioClip(selectedAudio.id, { muted: !selectedAudio.muted })}
                className="px-2 py-0.5 rounded bg-white/[0.07] text-slate-200 cursor-pointer shrink-0"
              >
                {selectedAudio.muted ? "وصل" : "بی‌صدا"}
              </button>
              <button
                type="button"
                onClick={() => onUpdateAudioClip(selectedAudio.id, { ducking: !selectedAudio.ducking })}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer shrink-0 ${
                  selectedAudio.ducking ? "bg-amber-500/25 text-amber-200 border border-amber-400/40" : "bg-white/[0.07] text-slate-300"
                }`}
              >
                کاهش خودکار {selectedAudio.ducking ? "فعال" : "خاموش"}
              </button>
            </>
          )}

          {selectedBroll && (
            <>
              <input
                type="text"
                value={selectedBroll.name}
                onChange={(e) => onUpdateBrollClip(selectedBroll.id, { name: e.target.value })}
                aria-label="نام ویدیوی فرعی"
                className="w-28 sm:w-36 px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-sky-200 shrink-0"
              />
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={Math.max(0, selectedBroll.end - 0.3)}
                  value={Number(selectedBroll.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateBrollClip(selectedBroll.id, {
                      start: Math.max(0, Math.min(selectedBroll.end - 0.3, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                پایان:
                <input
                  type="number"
                  step={0.2}
                  min={selectedBroll.start + 0.3}
                  max={safeDuration}
                  value={Number(selectedBroll.end.toFixed(1))}
                  onChange={(e) =>
                    onUpdateBrollClip(selectedBroll.id, {
                      end: Math.max(selectedBroll.start + 0.3, Math.min(safeDuration, Number(e.target.value) || safeDuration)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                اندازه:
                <input
                  type="range"
                  min={0.12}
                  max={1}
                  step={0.03}
                  value={selectedBroll.width ?? 0.45}
                  onChange={(e) => onUpdateBrollClip(selectedBroll.id, { width: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                صدا:
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={selectedBroll.volume ?? 0.8}
                  onChange={(e) => onUpdateBrollClip(selectedBroll.id, { volume: Number(e.target.value) })}
                  className="w-12 studio-slider"
                />
              </label>
              <button
                type="button"
                onClick={() => onUpdateBrollClip(selectedBroll.id, { muted: !selectedBroll.muted })}
                className="px-2 py-0.5 rounded bg-white/[0.07] text-slate-200 cursor-pointer shrink-0"
              >
                {selectedBroll.muted ? "وصل" : "بی‌صدا"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateBrollClip(selectedBroll.id, {
                    chromaKey: {
                      colorHex: selectedBroll.chromaKey?.colorHex || "#00ff00",
                      similarity: selectedBroll.chromaKey?.similarity ?? 0.3,
                      smoothness: selectedBroll.chromaKey?.smoothness ?? 0.12,
                      spillSuppress: true,
                      enabled: !selectedBroll.chromaKey?.enabled,
                    },
                  })
                }
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer shrink-0 ${
                  selectedBroll.chromaKey?.enabled
                    ? "bg-emerald-500/30 text-emerald-200 border border-emerald-400/50"
                    : "bg-white/[0.07] text-slate-300 hover:bg-white/[0.14]"
                }`}
              >
                پرده سبز {selectedBroll.chromaKey?.enabled ? "فعال" : "خاموش"}
              </button>
              {selectedBroll.chromaKey?.enabled && (
                <>
                  <input
                    type="color"
                    aria-label="رنگ پرده حذف‌شده ویدیوی فرعی"
                    value={selectedBroll.chromaKey.colorHex || "#00ff00"}
                    onChange={(e) =>
                      onUpdateBrollClip(selectedBroll.id, {
                        chromaKey: { ...selectedBroll.chromaKey!, colorHex: e.target.value },
                      })
                    }
                    className="w-5 h-5 rounded cursor-pointer bg-transparent border border-white/20 shrink-0"
                  />
                  <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                    حذف:
                    <input
                      type="range"
                      min={0.08}
                      max={0.65}
                      step={0.02}
                      value={selectedBroll.chromaKey.similarity ?? 0.3}
                      onChange={(e) =>
                        onUpdateBrollClip(selectedBroll.id, {
                          chromaKey: { ...selectedBroll.chromaKey!, similarity: Number(e.target.value) },
                        })
                      }
                      className="w-12 studio-slider"
                    />
                  </label>
                </>
              )}
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                کادر:
                <select
                  value={selectedBroll.cropAspect || "free"}
                  onChange={(e) => {
                    const id = e.target.value as CropRatioId;
                    onUpdateBrollClip(selectedBroll.id, {
                      cropAspect: id,
                      crop: computeCenteredCropForAspect(16, 9, id),
                    });
                  }}
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  {CROP_RATIO_PRESETS.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                ورود:
                <select
                  value={selectedBroll.animIn || "none"}
                  onChange={(e) => onUpdateBrollClip(selectedBroll.id, { animIn: e.target.value as OverlayAnimationId })}
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  {OVERLAY_ANIMATION_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                خروج:
                <select
                  value={selectedBroll.animOut || "none"}
                  onChange={(e) => onUpdateBrollClip(selectedBroll.id, { animOut: e.target.value as OverlayAnimationId })}
                  className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px]"
                >
                  {OVERLAY_ANIMATION_PRESETS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شفافیت:
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={selectedBroll.opacity}
                  onChange={(e) => onUpdateBrollClip(selectedBroll.id, { opacity: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
            </>
          )}

          {selectedOverlay && (
            <>
              <select
                value={selectedOverlay.kind}
                onChange={(e) => {
                  const k = e.target.value as AnimatedOverlayKind;
                  onUpdateAnimatedOverlay(selectedOverlay.id, {
                    kind: k,
                    label: ANIM_OVERLAY_OPTIONS.find((o) => o.id === k)?.label || k,
                  });
                }}
                aria-label="نوع پوشش متحرک"
                className="px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                {ANIM_OVERLAY_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={Math.max(0, selectedOverlay.end - 0.3)}
                  value={Number(selectedOverlay.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateAnimatedOverlay(selectedOverlay.id, {
                      start: Math.max(0, Math.min(selectedOverlay.end - 0.3, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                پایان:
                <input
                  type="number"
                  step={0.2}
                  min={selectedOverlay.start + 0.3}
                  max={safeDuration}
                  value={Number(selectedOverlay.end.toFixed(1))}
                  onChange={(e) =>
                    onUpdateAnimatedOverlay(selectedOverlay.id, {
                      end: Math.max(selectedOverlay.start + 0.3, Math.min(safeDuration, Number(e.target.value) || safeDuration)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شدت:
                <input
                  type="range"
                  min={0.2}
                  max={1.8}
                  step={0.05}
                  value={selectedOverlay.intensity ?? 1}
                  onChange={(e) => onUpdateAnimatedOverlay(selectedOverlay.id, { intensity: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                سرعت:
                <input
                  type="range"
                  min={0.25}
                  max={3}
                  step={0.05}
                  value={selectedOverlay.speed ?? 1}
                  onChange={(e) => onUpdateAnimatedOverlay(selectedOverlay.id, { speed: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شفافیت:
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={selectedOverlay.opacity ?? 0.9}
                  onChange={(e) => onUpdateAnimatedOverlay(selectedOverlay.id, { opacity: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
            </>
          )}

          {selectedFx && (
            <>
              <select
                value={selectedFx.effect}
                onChange={(e) => {
                  const eff = e.target.value as EffectId;
                  onUpdateFxClip(selectedFx.id, {
                    effect: eff,
                    label: EFFECT_PRESETS.find((p) => p.id === eff)?.name || eff,
                  });
                }}
                aria-label="افکت تصویری"
                className="px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                {EFFECT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={selectedFx.filter || "none"}
                onChange={(e) => onUpdateFxClip(selectedFx.id, { filter: e.target.value as FilterId })}
                aria-label="فیلتر لایه افکت"
                className="px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                {FILTER_PRESETS.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={Math.max(0, selectedFx.end - 0.3)}
                  value={Number(selectedFx.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateFxClip(selectedFx.id, {
                      start: Math.max(0, Math.min(selectedFx.end - 0.3, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                پایان:
                <input
                  type="number"
                  step={0.2}
                  min={selectedFx.start + 0.3}
                  max={safeDuration}
                  value={Number(selectedFx.end.toFixed(1))}
                  onChange={(e) =>
                    onUpdateFxClip(selectedFx.id, {
                      end: Math.max(selectedFx.start + 0.3, Math.min(safeDuration, Number(e.target.value) || safeDuration)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شدت:
                <input
                  type="range"
                  min={0.2}
                  max={1.5}
                  step={0.05}
                  value={selectedFx.intensity ?? 0.9}
                  onChange={(e) => onUpdateFxClip(selectedFx.id, { intensity: Number(e.target.value) })}
                  className="w-14 studio-slider"
                />
              </label>
            </>
          )}

          {selectedTrans && (
            <>
              <select
                value={selectedTrans.transition}
                onChange={(e) => {
                  const tr = e.target.value as TransitionId;
                  onUpdateTransitionClip(selectedTrans.id, {
                    transition: tr,
                    label: TRANSITION_PRESETS.find((p) => p.id === tr)?.name || tr,
                  });
                }}
                aria-label="نوع ترنزیشن"
                className="px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              >
                {TRANSITION_PRESETS.filter((t) => t.id !== "cut").map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={Math.max(0, selectedTrans.end - 0.2)}
                  value={Number(selectedTrans.start.toFixed(1))}
                  onChange={(e) =>
                    onUpdateTransitionClip(selectedTrans.id, {
                      start: Math.max(0, Math.min(selectedTrans.end - 0.2, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                پایان:
                <input
                  type="number"
                  step={0.1}
                  min={selectedTrans.start + 0.2}
                  max={safeDuration}
                  value={Number(selectedTrans.end.toFixed(1))}
                  onChange={(e) =>
                    onUpdateTransitionClip(selectedTrans.id, {
                      end: Math.max(selectedTrans.start + 0.2, Math.min(safeDuration, Number(e.target.value) || safeDuration)),
                    })
                  }
                  className="w-14 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
            </>
          )}

          {selectedSfx && onUpdateSfxEvent && (
            <>
              <input
                type="text"
                value={selectedSfx.label}
                onChange={(e) => onUpdateSfxEvent(selectedSfx.id, { label: e.target.value })}
                aria-label="نام افکت صوتی"
                className="w-24 px-2 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white shrink-0"
              />
              <select
                value={selectedSfx.sfxId}
                onChange={(e) =>
                  onUpdateSfxEvent(selectedSfx.id, {
                    sfxId: e.target.value as SfxEvent["sfxId"],
                    label: SFX_PRESETS.find((p) => p.id === e.target.value)?.name || selectedSfx.label,
                  })
                }
                aria-label="نوع افکت صوتی"
                className="px-1.5 py-0.5 bg-[#140F0D] border border-white/10 rounded text-white text-[10px] max-w-[110px] shrink-0"
              >
                {SFX_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-slate-400 shrink-0">
                شروع:
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={safeDuration}
                  value={Number(selectedSfx.time.toFixed(1))}
                  onChange={(e) =>
                    onUpdateSfxEvent(selectedSfx.id, {
                      time: Math.max(0, Math.min(safeDuration, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-12 px-1 py-0.5 bg-[#140F0D] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-300 shrink-0">
                صدا:
                <input
                  type="range"
                  min={0.1}
                  max={1.2}
                  step={0.05}
                  value={selectedSfx.volume ?? 0.8}
                  onChange={(e) =>
                    onUpdateSfxEvent(selectedSfx.id, { volume: Number(e.target.value) })
                  }
                  data-testid="sfx-volume-slider"
                  aria-label="صدای افکت صوتی"
                  className="w-16 studio-slider"
                />
                <span className="font-mono-num text-[10px] w-7 text-left text-sky-300">
                  {Math.round((selectedSfx.volume ?? 0.8) * 100)}%
                </span>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-300 shrink-0">
                مدت:
                <input
                  type="range"
                  min={0.45}
                  max={2.2}
                  step={0.05}
                  value={selectedSfx.durationScale ?? 1}
                  onChange={(e) =>
                    onUpdateSfxEvent(selectedSfx.id, { durationScale: Number(e.target.value) })
                  }
                  data-testid="sfx-duration-slider"
                  aria-label="مدت زمان افکت صوتی"
                  className="w-16 studio-slider"
                />
                <span className="font-mono-num text-[10px] w-8 text-left text-amber-300">
                  {(selectedSfx.durationScale ?? 1).toFixed(2)}x
                </span>
              </label>
            </>
          )}

          <div className="flex items-center gap-1 mr-auto shrink-0">
            {selection && selection.type !== "segment" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (selection.type === "sfx") {
                      if (!selectedSfx || !onUpdateSfxEvent) return;
                      onUpdateSfxEvent(selectedSfx.id, {
                        time: Number(Math.max(0, selectedSfx.time - 0.5).toFixed(2)),
                      });
                      return;
                    }
                    const item = selectedAudio
                      ? { start: selectedAudio.start, end: selectedAudio.start + selectedAudio.duration }
                      : selectedBroll || selectedOverlay || selectedFx || selectedTrans || selectedMeme || selectedText;
                    if (!item) return;
                    const shifted = moveRange(item.start, item.end, -0.5, safeDuration);
                    onMoveClip(selection.type as Exclude<NonNullable<SelectionTarget>["type"], "segment">, selection.id, shifted.start, shifted.end);
                  }}
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 font-mono-num text-[10px] cursor-pointer"
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selection.type === "sfx") {
                      if (!selectedSfx || !onUpdateSfxEvent) return;
                      onUpdateSfxEvent(selectedSfx.id, {
                        time: Number(Math.min(Math.max(0, safeDuration - 0.1), selectedSfx.time + 0.5).toFixed(2)),
                      });
                      return;
                    }
                    const item = selectedAudio
                      ? { start: selectedAudio.start, end: selectedAudio.start + selectedAudio.duration }
                      : selectedBroll || selectedOverlay || selectedFx || selectedTrans || selectedMeme || selectedText;
                    if (!item) return;
                    const shifted = moveRange(item.start, item.end, 0.5, safeDuration);
                    onMoveClip(selection.type as Exclude<NonNullable<SelectionTarget>["type"], "segment">, selection.id, shifted.start, shifted.end);
                  }}
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 font-mono-num text-[10px] cursor-pointer"
                >
                  +0.5s
                </button>
              </>
            )}

            {selection && onDuplicateSelected && (
              <button
                type="button"
                data-testid="inline-duplicate-btn"
                onClick={onDuplicateSelected}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                کپی
              </button>
            )}

            <button
              type="button"
              onClick={onDeleteSelectedPermanent || onToggleDeleteSelected}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              پاک کردن
            </button>
          </div>
        </div>
      )}

      {/* Unified Single-Scroll 2D Timeline Grid:
          - ONE overflow-auto container (no nested overflow-y-hidden clipping!)
          - Sticky Top Time Ruler (always visible when scrolling down)
          - Sticky Right Track Headers (always pinned in RTL while scrolling left/right)
          - Each track header & lane live in the exact same DOM row → ZERO vertical drift ever!
          - Dedicated bottom spacer so NO layer ever hides underneath the horizontal scrollbar */}
      <div
        ref={scrollAreaRef}
        dir="ltr"
        data-testid="timeline-scroll-area"
        className="flex-1 min-h-0 overflow-auto overscroll-contain relative bg-[#110D0B] timeline-scroll"
      >
        <div
          ref={trackContainerRef}
          style={{ width: `${totalWidth + 72 + headerWidth}px`, minWidth: "100%" }}
          className="relative flex flex-col min-h-full"
        >
          {/* ROW 0: Sticky Time Ruler + Sticky Corner Header */}
          <div className="sticky top-0 z-40 flex shrink-0 bg-[#17110E] border-b border-amber-200/[0.12] shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
            <div
              data-testid="timeline-ruler"
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              style={{ width: `${totalWidth + 72}px` }}
              className="h-6.5 shrink-0 relative cursor-ew-resize touch-none flex-1"
            >
              <div style={{ width: `${totalWidth}px` }} className="relative h-full">
                {minorTicks.map((t) => (
                  <div
                    key={`min-${t}`}
                    style={{ left: `${(t / safeDuration) * 100}%` }}
                    className="absolute top-1/2 -translate-y-1/2 w-[3px] h-[3px] rounded-full bg-amber-100/25 pointer-events-none"
                  />
                ))}
                {majorTicks.map((t) => {
                  const left = (t / safeDuration) * 100;
                  const underPlayhead = Math.abs(left - playheadPct) < 5;
                  return (
                    <span
                      key={`maj-${t}`}
                      style={{ left: `${left}%` }}
                      className={`absolute top-1 text-[10px] font-mono-num text-stone-300/85 pointer-events-none transition-opacity ${
                        underPlayhead ? "opacity-0" : "opacity-100"
                      } ${left > 95 ? "-translate-x-full" : t === 0 ? "pl-1" : "-translate-x-1/2"}`}
                    >
                      {formatTimecode(t).replace(/\.0$/, "")}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Sticky Corner Spacer (pinned on RIGHT side in RTL look) */}
            <div
              dir="rtl"
              data-testid="timeline-track-headers"
              style={{ width: `${headerWidth}px` }}
              className="sticky right-0 z-50 shrink-0 h-6.5 bg-[#1B1410] border-l border-amber-200/[0.14] flex items-center justify-center text-[9.5px] font-semibold text-amber-200/80"
            >
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="تنظیم عرض ستون لایه‌های تایم‌لاین"
                data-testid="timeline-header-resizer"
                onPointerDown={beginHeaderWidthDrag}
                onPointerMove={handleHeaderWidthDragMove}
                onPointerUp={endHeaderWidthDrag}
                onPointerCancel={endHeaderWidthDrag}
                title="کشیدن برای کم یا زیاد کردن عرض ستون لایه‌ها"
                className="w-[6px] absolute left-[-3px] top-0 bottom-0 cursor-ew-resize z-50 hover:bg-amber-400/60 active:bg-amber-400 transition-colors touch-none"
              />
              لایه‌ها ({visibleSubTracks.length + 1})
            </div>
          </div>

          {/* ROW 1: Main Video Track Row (header + lane guaranteed same DOM height!) */}
          <div
            style={{ height: `${getTrackHeight("video")}px` }}
            className="flex shrink-0 border-b border-amber-200/[0.12] bg-[#150F0D] relative"
          >
            <div
              ref={(el) => {
                laneRefs.current.video = el;
              }}
              data-testid="track-lane-video"
              style={{ width: `${totalWidth + 72}px` }}
              className="shrink-0 relative flex items-center flex-1"
            >
              <div
                style={{ width: `${totalWidth}px`, height: `${Math.max(30, getTrackHeight("video") - 8)}px` }}
                className="relative"
              >
                {segments.map((seg, idx) => {
                  const left = Math.max(0, Math.min(98, (seg.start / safeDuration) * 100));
                  const width = Math.max(2.2, Math.min(100 - left, ((seg.end - seg.start) / safeDuration) * 100));
                  const isSelected =
                    selection?.type === "segment" && selection.id === seg.id;
                  const segDur = (seg.end - seg.start).toFixed(1);
                  const speedLabel = getSegmentSpeedSummary(seg);

                  return (
                    <div key={seg.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        dir="rtl"
                        onClick={() => onSelect({ type: "segment", id: seg.id })}
                        style={{ left: `${left}%`, width: `${width}%`, minWidth: "42px" }}
                        className={`absolute top-0 bottom-0 rounded-lg overflow-hidden text-right px-2 py-1 flex flex-col justify-between cursor-pointer transition-shadow ${
                          seg.keep
                            ? "bg-gradient-to-l from-[#5C3418] via-[#462614] to-[#2F1A10]"
                            : "deleted-segment-pattern opacity-65"
                        } ${
                          isSelected
                            ? "ring-[2px] ring-amber-300 z-10 shadow-lg"
                            : "ring-1 ring-amber-200/20 hover:ring-amber-300/50"
                        }`}
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 opacity-15 pointer-events-none"
                          style={{
                            backgroundImage:
                              "repeating-linear-gradient(90deg, rgba(254,215,170,0.28) 0px, rgba(254,215,170,0.28) 1px, transparent 1px, transparent 42px)",
                          }}
                        />
                        {onUpdateSegment && (
                          <>
                            <span
                              onPointerDown={(e) =>
                                beginSegmentTrim(e, seg.id, "seg-trim-start", seg.start, seg.end)
                              }
                              onPointerMove={handleClipDragMove}
                              onPointerUp={endClipDrag}
                              title="کشیدن برای تغییر شروع کلیپ"
                              className={`absolute left-0 top-0 bottom-0 w-2.5 flex items-center justify-center cursor-ew-resize touch-none z-20 ${
                                isSelected ? "bg-amber-300" : "bg-white/0 hover:bg-amber-200/45"
                              }`}
                            >
                              {isSelected && <span className="w-[2px] h-4 bg-[#1B120C] rounded-full" />}
                            </span>
                            <span
                              onPointerDown={(e) =>
                                beginSegmentTrim(e, seg.id, "seg-trim-end", seg.start, seg.end)
                              }
                              onPointerMove={handleClipDragMove}
                              onPointerUp={endClipDrag}
                              title="کشیدن برای تغییر پایان کلیپ"
                              className={`absolute right-0 top-0 bottom-0 w-2.5 flex items-center justify-center cursor-ew-resize touch-none z-20 ${
                                isSelected ? "bg-amber-300" : "bg-white/0 hover:bg-amber-200/45"
                              }`}
                            >
                              {isSelected && <span className="w-[2px] h-4 bg-[#1B120C] rounded-full" />}
                            </span>
                          </>
                        )}
                        <div className="relative z-10 flex items-center justify-between gap-1 px-1">
                          <span className="text-[10px] font-semibold text-amber-50 truncate">
                            {seg.label}
                          </span>
                          <span className="font-mono-num text-[9px] text-amber-100/85 shrink-0 bg-black/45 px-1 rounded">
                            {segDur}s
                          </span>
                        </div>
                        <div className="relative z-10 flex items-center gap-1 px-1 text-[9px] text-amber-200/80 truncate">
                          {!seg.keep && <span className="text-red-300 font-semibold">حذف‌شده</span>}
                          {speedLabel && <span className="font-mono-num text-amber-300">{speedLabel}</span>}
                        </div>
                      </div>

                      {idx < segments.length - 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSeek(seg.end);
                            onAddTransitionClip("flash");
                          }}
                          title="افزودن ترنزیشن بین دو کلیپ"
                          style={{ left: `${left + width}%` }}
                          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-[3px] rotate-45 bg-amber-100 text-[#120D0B] border border-black/40 shadow-md z-20 flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
                        >
                          <span className="-rotate-45 text-[8px] font-black leading-none">+</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onUploadMainVideo}
                title="افزودن یا تغییر ویدیو"
                className="ml-2 w-8 h-8 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#120D0B] flex items-center justify-center shrink-0 shadow cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Sticky Video Header (pinned right) */}
            <div
              dir="rtl"
              style={{ width: `${headerWidth}px` }}
              className="sticky right-0 z-30 shrink-0 px-1 flex items-center justify-center gap-0.5 bg-[#1B1410] border-l border-amber-200/[0.14]"
            >
              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? "وصل صدا" : "قطع صدا"}
                className={`flex-1 h-[calc(100%-10px)] max-h-11 rounded-md flex flex-col items-center justify-center gap-0.5 text-[9px] font-medium cursor-pointer transition-colors ${
                  muted
                    ? "bg-red-500/20 text-red-300"
                    : "bg-amber-100/[0.06] text-stone-200 hover:bg-amber-100/[0.12]"
                }`}
              >
                {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                <span className="truncate max-w-full px-0.5">{muted ? "بی‌صدا" : "صدا"}</span>
              </button>
              <button
                type="button"
                onClick={!isDemoMode && onClearMainVideo ? onClearMainVideo : onUploadMainVideo}
                title={!isDemoMode ? "پاک کردن ویدیو" : "آپلود ویدیو"}
                className={`flex-1 h-[calc(100%-10px)] max-h-11 rounded-md flex flex-col items-center justify-center gap-0.5 text-[9px] font-medium cursor-pointer transition-colors ${
                  !isDemoMode
                    ? "bg-red-500/15 text-red-300 hover:bg-red-500/25"
                    : "bg-amber-100/[0.06] text-stone-200 hover:bg-amber-100/[0.12]"
                }`}
              >
                {!isDemoMode ? <Trash2 className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span className="truncate max-w-full px-0.5">{!isDemoMode ? "پاک" : "آپلود"}</span>
              </button>
              <div
                onPointerDown={(e) => beginHeightDrag(e, "video", 40, 118)}
                onPointerMove={handleHeightDragMove}
                onPointerUp={endHeightDrag}
                title="تغییر ارتفاع لایه ویدیو"
                className="absolute bottom-[-2px] left-0 right-0 h-[6px] cursor-ns-resize z-40 hover:bg-amber-400/60 transition-colors"
              />
            </div>
          </div>

          {/* ROW 2: Quick "+ Add Audio" Bar Row */}
          <div className="flex h-[30px] shrink-0 border-b border-amber-200/[0.08] bg-[#130E0C]">
            <div
              style={{ width: `${totalWidth + 72}px` }}
              className="shrink-0 flex items-center px-1.5 flex-1"
            >
              <button
                type="button"
                dir="rtl"
                onClick={onAddAudioTrackFile}
                className="h-5.5 px-2.5 rounded bg-amber-100/[0.06] hover:bg-amber-100/[0.12] text-[10px] text-stone-200 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Music2 className="w-2.5 h-2.5 text-emerald-400" />
                افزودن صدا / موسیقی
              </button>
            </div>
            <div
              dir="rtl"
              style={{ width: `${headerWidth}px` }}
              className="sticky right-0 z-30 shrink-0 px-1.5 flex items-center justify-between bg-[#19120E] border-l border-amber-200/[0.14] text-[10px] text-stone-300"
            >
              <span className="truncate flex items-center gap-1">
                <Music2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                صدا
              </span>
              <button
                type="button"
                onClick={onAddAudioTrackFile}
                className="p-0.5 text-emerald-400 hover:text-emerald-200 cursor-pointer"
                title="افزودن صدا"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* ROWS 3..N: Unified Sub-Track Rows (lane + sticky right header inside SAME row!) */}
          {visibleSubTracks.map((track, trackIdx) => {
            const dotClass =
              track.kind === "audio"
                ? "bg-emerald-400"
                : track.kind === "image"
                ? "bg-pink-400"
                : track.kind === "text"
                ? "bg-amber-400"
                : track.kind === "sfx"
                ? "bg-sky-400"
                : track.kind === "broll"
                ? "bg-teal-400"
                : track.kind === "fx"
                ? "bg-orange-400"
                : track.kind === "transition"
                ? "bg-yellow-300"
                : track.kind === "overlay"
                ? "bg-fuchsia-400"
                : "bg-amber-300";
            const isEmpty =
              (track.kind === "audio" && audioClips.length === 0) ||
              (track.kind === "broll" && brollClips.length === 0) ||
              (track.kind === "text" && textOverlays.length === 0) ||
              (track.kind === "image" && memeEvents.length === 0) ||
              (track.kind === "overlay" && animatedOverlays.length === 0) ||
              (track.kind === "fx" && fxClips.length === 0) ||
              (track.kind === "transition" && transitionClips.length === 0) ||
              (track.kind === "sfx" && sfxEvents.length === 0);
            const laneBg = trackIdx % 2 === 0 ? "bg-[#16100D]" : "bg-[#1C1410]";
            const hdrBg = trackIdx % 2 === 0 ? "bg-[#1D1511]" : "bg-[#241A15]";

            return (
              <div
                key={track.id}
                style={{ height: `${getTrackHeight(track.kind)}px` }}
                className={`flex shrink-0 border-b border-amber-200/[0.12] ${laneBg} relative`}
              >
                {/* Track Lane */}
                <div
                  ref={(el) => {
                    laneRefs.current[track.kind] = el;
                  }}
                  data-testid={`track-lane-${track.kind}`}
                  style={{ width: `${totalWidth + 72}px` }}
                  onDoubleClick={(e) => {
                    if (e.target !== e.currentTarget || track.locked) return;
                    seekFromClientX(e.clientX);
                    handleTrackAdd(track);
                  }}
                  className="shrink-0 relative flex-1 h-full"
                >
                  <div style={{ width: `${totalWidth}px` }} className="relative h-full">
                    {isEmpty && (
                      <div
                        dir="rtl"
                        className="pointer-events-none h-full flex items-center px-3 text-[10px] text-stone-400/75"
                      >
                        لایه خالی {track.label} — دابل‌کلیک یا دکمه + برای افزودن
                      </div>
                    )}
                    {track.kind === "audio" &&
                      audioClips.map((clip) =>
                        renderRangeClip({
                          key: clip.id,
                          track,
                          type: "audio",
                          id: clip.id,
                          start: clip.start,
                          end: clip.start + clip.duration,
                          label: clip.name,
                          bgClass: "bg-emerald-600/45 text-emerald-50 border border-emerald-400/45",
                        })
                      )}
                    {track.kind === "broll" &&
                      brollClips.map((clip) =>
                        renderRangeClip({
                          key: clip.id,
                          track,
                          type: "broll",
                          id: clip.id,
                          start: clip.start,
                          end: clip.end,
                          label: clip.name,
                          bgClass: "bg-teal-600/45 text-teal-50 border border-teal-400/45",
                        })
                      )}
                    {track.kind === "text" &&
                      textOverlays.map((txt) =>
                        renderRangeClip({
                          key: txt.id,
                          track,
                          type: "text",
                          id: txt.id,
                          start: txt.start,
                          end: txt.end,
                          label: txt.text,
                          bgClass: "bg-amber-600/50 text-amber-50 border border-amber-400/50",
                        })
                      )}
                    {track.kind === "image" &&
                      memeEvents.map((m) =>
                        renderRangeClip({
                          key: m.id,
                          track,
                          type: "meme",
                          id: m.id,
                          start: m.start,
                          end: m.end,
                          label: MEME_PRESETS.find((p) => p.id === m.memeId)?.name || m.caption || "میم",
                          bgClass: "bg-pink-600/50 text-pink-50 border border-pink-400/50",
                        })
                      )}
                    {track.kind === "overlay" &&
                      animatedOverlays.map((ov) =>
                        renderRangeClip({
                          key: ov.id,
                          track,
                          type: "overlay",
                          id: ov.id,
                          start: ov.start,
                          end: ov.end,
                          label: ov.label,
                          bgClass: "bg-fuchsia-600/45 text-fuchsia-50 border border-fuchsia-400/45",
                        })
                      )}
                    {track.kind === "fx" &&
                      fxClips.map((fx) =>
                        renderRangeClip({
                          key: fx.id,
                          track,
                          type: "fx",
                          id: fx.id,
                          start: fx.start,
                          end: fx.end,
                          label: fx.label,
                          bgClass: "bg-orange-600/50 text-orange-50 border border-orange-400/50",
                        })
                      )}
                    {track.kind === "transition" &&
                      transitionClips.map((tr) =>
                        renderRangeClip({
                          key: tr.id,
                          track,
                          type: "transition",
                          id: tr.id,
                          start: tr.start,
                          end: tr.end,
                          label: tr.label,
                          bgClass: "bg-yellow-600/45 text-yellow-50 border border-yellow-300/45",
                        })
                      )}
                    {track.kind === "sfx" &&
                      sfxEvents.map((ev) => {
                        const baseDur =
                          ev.synthSpec?.duration ??
                          SFX_PRESETS.find((p) => p.id === ev.sfxId)?.duration ??
                          1;
                        const durScale = ev.durationScale ?? 1;
                        const effectiveDur = Math.max(0.2, baseDur * durScale);
                        const leftPct = Math.max(0, Math.min(96, (ev.time / safeDuration) * 100));
                        const widthPct = Math.max(2.6, Math.min(100 - leftPct, (effectiveDur / safeDuration) * 100));
                        const isSelected = selection?.type === "sfx" && selection.id === ev.id;
                        const isFresh = justAddedId === ev.id;
                        const locked = track.locked;

                        return (
                          <div
                            key={ev.id}
                            role="button"
                            tabIndex={0}
                            dir="rtl"
                            data-testid={`timeline-clip-sfx-${ev.id}`}
                            data-clip-type="sfx"
                            aria-label={ev.label}
                            title={`${ev.label} · ${effectiveDur.toFixed(1)}s`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelect({ type: "sfx", id: ev.id });
                            }}
                            onPointerDown={(e) =>
                              beginSfxDrag(e, track.id, ev.id, "sfx-move", ev.time, durScale, baseDur)
                            }
                            onPointerMove={handleClipDragMove}
                            onPointerUp={endClipDrag}
                            onPointerCancel={endClipDrag}
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                              minWidth: "82px",
                            }}
                            className={`absolute top-[3px] bottom-[3px] rounded-md pl-2 pr-4 text-[10px] font-medium flex items-center justify-between gap-1 overflow-hidden select-none touch-none transition-shadow ${
                              locked ? "cursor-not-allowed opacity-60" : "cursor-grab active:cursor-grabbing"
                            } ${
                              isFresh
                                ? "bg-amber-500/60 text-white border border-amber-200 ring-2 ring-amber-300 z-30 shadow-[0_0_16px_rgba(251,191,36,0.75)]"
                                : isSelected
                                ? "bg-sky-500/70 text-white border border-white ring-2 ring-white z-20 shadow-md"
                                : "bg-sky-500/40 text-sky-50 border border-sky-400/50 hover:ring-1 hover:ring-white/50 z-10"
                            }`}
                          >
                            <span className="truncate leading-none">{ev.label}</span>
                            <span
                              className={`font-mono-num text-[9px] text-white/85 shrink-0 ${
                                isSelected || widthPct >= 8 ? "inline" : "hidden"
                              }`}
                            >
                              {effectiveDur.toFixed(1)}s
                            </span>
                            {!locked && onUpdateSfxEvent && (
                              <span
                                data-testid={`resize-sfx-${ev.id}`}
                                onPointerDown={(e) =>
                                  beginSfxDrag(e, track.id, ev.id, "sfx-resize", ev.time, durScale, baseDur)
                                }
                                onPointerMove={handleClipDragMove}
                                onPointerUp={endClipDrag}
                                onPointerCancel={endClipDrag}
                                title="کشیدن برای کم یا زیاد کردن مدت افکت صوتی"
                                className={`absolute right-0 top-0 bottom-0 w-3 rounded-r flex items-center justify-center cursor-ew-resize touch-none z-20 transition-colors ${
                                  isSelected ? "bg-white" : "bg-white/25 hover:bg-white/70"
                                }`}
                              >
                                <span className={`w-[2px] h-3 rounded-full ${isSelected ? "bg-stone-700" : "bg-white/85"}`} />
                              </span>
                            )}
                          </div>
                        );
                      })}
                    {track.kind === "facecam" && (
                      <div dir="rtl" className="h-full flex items-center px-2 text-[10px] text-amber-200/85 bg-amber-500/10">
                        لایه دوربین دوم (فیس‌کم · همگام با ویدیو)
                      </div>
                    )}
                  </div>
                </div>

                {/* Sticky Right Track Header (ALWAYS vertically locked to its lane!) */}
                <div
                  dir="rtl"
                  style={{ width: `${headerWidth}px` }}
                  className={`sticky right-0 z-30 shrink-0 px-1.5 flex items-center justify-between gap-1 border-l border-amber-200/[0.14] text-[10.5px] font-semibold text-amber-50 ${hdrBg}`}
                >
                  <span className="truncate flex items-center gap-1 min-w-0">
                    <span className={`w-1.5 h-3.5 rounded-full shrink-0 ${dotClass}`} />
                    <span className="truncate">
                      {track.kind === "image"
                        ? "میم"
                        : track.kind === "text"
                        ? "متن"
                        : track.kind === "sfx"
                        ? "افکت صدا"
                        : track.kind === "broll"
                        ? "پرده سبز"
                        : track.kind === "fx"
                        ? "افکت"
                        : track.kind === "transition"
                        ? "ترنزیشن"
                        : track.kind === "overlay"
                        ? "موشن"
                        : track.kind === "facecam"
                        ? "فیس‌کم"
                        : track.kind === "audio"
                        ? "موسیقی"
                        : track.label}
                    </span>
                  </span>
                  <div className="flex items-center shrink-0">
                    {track.kind !== "facecam" && (
                      <button
                        type="button"
                        onClick={() => handleTrackAdd(track)}
                        className="p-0.5 text-emerald-400 hover:text-emerald-200 cursor-pointer"
                        title={`افزودن به ${track.label}`}
                      >
                        <Plus className="w-2.5 h-2.5" />
                      </button>
                    )}
                    {track.kind === "facecam" && onOpenFacecam && (
                      <button
                        type="button"
                        onClick={onOpenFacecam}
                        className="p-0.5 text-amber-400 hover:text-amber-200 cursor-pointer"
                        title="تنظیمات فیس‌کم"
                      >
                        <Camera className="w-2.5 h-2.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdateTrack(track.id, { locked: !track.locked })}
                      className={`hidden sm:inline-flex p-0.5 cursor-pointer ${
                        track.locked ? "text-amber-400" : "text-stone-500 hover:text-stone-200"
                      }`}
                    >
                      {track.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                    </button>
                    {onClearTrack && (
                      <button
                        type="button"
                        data-testid={`clear-track-${track.kind}`}
                        onClick={() => onClearTrack(track.kind)}
                        className="p-0.5 text-stone-500 hover:text-red-400 cursor-pointer"
                        title={`پاک کردن همه ${track.label}`}
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                  <div
                    onPointerDown={(e) => beginHeightDrag(e, track.kind, 28, 84)}
                    onPointerMove={handleHeightDragMove}
                    onPointerUp={endHeightDrag}
                    title={`تغییر ارتفاع لایه ${track.label}`}
                    className="absolute bottom-[-2px] left-0 right-0 h-[6px] cursor-ns-resize z-40 hover:bg-amber-400/60 transition-colors"
                  />
                </div>
              </div>
            );
          })}

          {/* Guaranteed bottom breathing spacer so last track NEVER hides under horizontal scrollbar */}
          <div className="h-10 shrink-0 w-full bg-[#110D0B]" aria-hidden="true" />

          {/* Signature Crisp Warm White/Amber Playhead Line */}
          <div
            data-testid="timeline-playhead"
            style={{ left: `${Math.min(totalWidth, (playheadPct / 100) * totalWidth)}px` }}
            className="absolute top-0 bottom-0 w-[2px] bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.7)] pointer-events-none z-35"
          >
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              className="pointer-events-auto cursor-ew-resize touch-none relative w-[2px] h-7"
            >
              <div
                className={`absolute top-[2px] px-1.5 py-0.5 rounded bg-amber-300 text-[#120D0B] text-[9px] font-bold font-mono-num shadow leading-none whitespace-nowrap ${
                  playheadPct < 6
                    ? "left-0"
                    : playheadPct > 94
                    ? "right-0"
                    : "left-1/2 -translate-x-1/2"
                }`}
              >
                {formatTimecode(currentTime)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
