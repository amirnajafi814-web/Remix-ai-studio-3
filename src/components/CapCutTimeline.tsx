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
  MEME_PRESETS,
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
}: CapCutTimelineProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const trackContainerRef = useRef<HTMLDivElement>(null);
  const laneRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const isDraggingPlayhead = useRef(false);
  const dragRef = useRef<DragState | null>(null);
  const heightDragRef = useRef<HeightDragState | null>(null);
  const [showAllTracks, setShowAllTracks] = useState(false);
  const [showNoisePanel, setShowNoisePanel] = useState(false);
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

  const getTrackHeight = (key: string): number => {
    if (key === "video") {
      return Math.max(40, Math.min(118, trackHeights.video ?? 56));
    }
    return Math.max(26, Math.min(78, trackHeights[key] ?? trackHeights.__subDefault ?? 36));
  };

  const cycleSubTrackHeightPreset = () => {
    const cur = trackHeights.__subDefault ?? 36;
    const nextSub = cur < 34 ? 38 : cur < 48 ? 52 : 30;
    const nextVideo = nextSub === 30 ? 46 : nextSub === 38 ? 56 : 74;
    setTrackHeights({ video: nextVideo, __subDefault: nextSub });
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
    requestAnimationFrame(() => {
      if (laneKey && laneRefs.current[laneKey]) {
        laneRefs.current[laneKey]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
      const scrollEl = scrollAreaRef.current;
      if (!scrollEl) return;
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
        const viewW = scrollEl.clientWidth;
        if (targetX < scrollEl.scrollLeft + 24 || targetX > scrollEl.scrollLeft + viewW - 88) {
          scrollEl.scrollTo({ left: Math.max(0, targetX - viewW * 0.35), behavior: "smooth" });
        }
      }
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
    type: Exclude<DragState["type"], "segment">,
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
    type: Exclude<DragState["type"], "segment">;
    id: string;
    start: number;
    end: number;
    label: string;
    bgClass: string;
  }) => {
    const rawLeftPct = Math.max(0, Math.min(98, (opts.start / safeDuration) * 100));
    const widthPct = Math.max(2.2, Math.min(100 - rawLeftPct, ((opts.end - opts.start) / safeDuration) * 100));
    const isSelected = selection?.type === opts.type && selection.id === opts.id;
    const locked = opts.track.locked;

    return (
      <div
        key={opts.key}
        role="button"
        tabIndex={0}
        dir="rtl"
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
        style={{
          left: `${rawLeftPct}%`,
          width: `${widthPct}%`,
          minWidth: "46px",
        }}
        className={`absolute top-[3px] bottom-[3px] rounded-md px-2 text-[10px] font-medium flex items-center overflow-hidden select-none touch-none transition-shadow ${
          locked ? "cursor-not-allowed opacity-60" : "cursor-grab active:cursor-grabbing"
        } ${opts.bgClass} ${
          isSelected
            ? "ring-2 ring-white text-white z-20 shadow-md"
            : "hover:ring-1 hover:ring-white/40 z-10"
        }`}
      >
        {!locked && (
          <span
            onPointerDown={(e) =>
              beginClipDrag(e, opts.track.id, opts.type, opts.id, "trim-start", opts.start, opts.end)
            }
            onPointerMove={handleClipDragMove}
            onPointerUp={endClipDrag}
            title="تغییر شروع"
            className={`absolute left-0 top-0 bottom-0 w-2 rounded-l cursor-ew-resize touch-none ${
              isSelected ? "bg-white" : "bg-white/0 hover:bg-white/50"
            }`}
          />
        )}
        <span className="truncate leading-none px-0.5">{opts.label}</span>
        {!locked && (
          <span
            onPointerDown={(e) =>
              beginClipDrag(e, opts.track.id, opts.type, opts.id, "trim-end", opts.start, opts.end)
            }
            onPointerMove={handleClipDragMove}
            onPointerUp={endClipDrag}
            title="تغییر پایان"
            className={`absolute right-0 top-0 bottom-0 w-2 rounded-r cursor-ew-resize touch-none ${
              isSelected ? "bg-white" : "bg-white/0 hover:bg-white/50"
            }`}
          />
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="تایم‌لاین"
      className="h-full min-h-0 flex flex-col bg-[#090B0E] select-none"
    >
      {/* Top Timeline Utility Strip (ultra-slim for max manual editing space) */}
      <div className="h-9 shrink-0 px-1.5 flex items-center justify-between gap-1.5 bg-[#0E1015] border-b border-white/[0.06] overflow-x-auto">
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
            className="hidden sm:inline-flex items-center gap-1 h-6.5 px-1.5 text-[11px] text-slate-300 hover:text-white hover:bg-white/[0.07] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Music2 className="w-3 h-3 text-emerald-400" />
            صدا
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
            onClick={cycleSubTrackHeightPreset}
            className="inline-flex items-center gap-1 h-6.5 px-1.5 text-[10px] font-medium rounded-md bg-white/[0.05] text-slate-300 hover:text-white hover:bg-white/[0.1] cursor-pointer whitespace-nowrap"
            title="تغییر ارتفاع لایه‌های تایم‌لاین"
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

      {/* Inline Manual Noise Cancelling Panel (live DSP + MP4 export) */}
      {showNoisePanel && onNoiseReductionChange && (
        <div
          data-testid="timeline-noise-panel"
          className="shrink-0 px-2.5 py-1.5 bg-[#0F1622] border-b border-sky-500/25 flex flex-wrap items-center gap-2 text-[11px]"
        >
          <div className="flex items-center gap-1.5 text-sky-200 font-semibold whitespace-nowrap">
            <Mic className="w-3.5 h-3.5 text-sky-400" />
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
                    ? "bg-sky-500 text-[#090B0E] font-bold"
                    : "bg-white/[0.07] text-slate-300 hover:bg-white/[0.14]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <span className="hidden md:inline text-[10px] text-slate-400 mr-auto">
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
        <div className="hidden sm:flex shrink-0 px-3 py-1 bg-[#12151D] border-b border-white/[0.06] flex-nowrap overflow-x-auto items-center gap-2 text-[11px]">
          {selectedSegment && onUpdateSegment && (
            <>
              <input
                type="text"
                value={selectedSegment.label}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { label: e.target.value })}
                className="w-32 sm:w-44 px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
                aria-label="نام بخش"
              />
              <label className="inline-flex items-center gap-1 text-slate-400">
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
                  className="w-14 px-1 py-0.5 bg-[#090B0E] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400">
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
                  className="w-14 px-1 py-0.5 bg-[#090B0E] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <select
                value={String(selectedSegment.speed ?? 1)}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { speed: Number(e.target.value) })}
                className="px-1.5 py-0.5 bg-[#090B0E] border border-white/10 rounded font-mono-num text-white"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((sp) => (
                  <option key={sp} value={String(sp)}>{sp}x</option>
                ))}
              </select>
              <select
                value={selectedSegment.camMode || "pip"}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { camMode: e.target.value as CameraMode })}
                className="px-1.5 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
              >
                <option value="pip">تصویر + فیس‌کم</option>
                <option value="pip_zoom">فیس‌کم بزرگ</option>
                <option value="facecam_full">فیس‌کم تمام</option>
                <option value="gameplay_full">فقط اصلی</option>
              </select>
            </>
          )}

          {selectedText && (
            <>
              <input
                type="text"
                value={selectedText.text}
                onChange={(e) => onUpdateTextOverlay(selectedText.id, { text: e.target.value })}
                className="w-40 px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
              />
              <label className="inline-flex items-center gap-1 text-slate-400">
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
                  className="w-14 px-1 py-0.5 bg-[#090B0E] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400">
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
                  className="w-14 px-1 py-0.5 bg-[#090B0E] border border-white/10 rounded font-mono-num text-white"
                />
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
                className="w-32 px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
              />
              <label className="inline-flex items-center gap-1 text-slate-400">
                اندازه:
                <input
                  type="range"
                  min={0.18}
                  max={0.65}
                  step={0.02}
                  value={selectedMeme.scale ?? 0.34}
                  onChange={(e) => onUpdateMemeEvent(selectedMeme.id, { scale: Number(e.target.value) })}
                  className="w-16 studio-slider"
                />
              </label>
            </>
          )}

          {selectedAudio && (
            <>
              <span className="text-emerald-300 font-medium truncate max-w-[140px]">{selectedAudio.name}</span>
              <label className="inline-flex items-center gap-1 text-slate-400">
                صدا:
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={selectedAudio.volume}
                  onChange={(e) => onUpdateAudioClip(selectedAudio.id, { volume: Number(e.target.value) })}
                  className="w-16 studio-slider"
                />
              </label>
              <button
                type="button"
                onClick={() => onUpdateAudioClip(selectedAudio.id, { muted: !selectedAudio.muted })}
                className="px-2 py-0.5 rounded bg-white/[0.07] text-slate-200 cursor-pointer"
              >
                {selectedAudio.muted ? "وصل" : "بی‌صدا"}
              </button>
            </>
          )}

          {selectedBroll && (
            <>
              <span className="text-sky-300 font-medium truncate max-w-[140px]">{selectedBroll.name}</span>
              <label className="inline-flex items-center gap-1 text-slate-400">
                شفافیت:
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={selectedBroll.opacity}
                  onChange={(e) => onUpdateBrollClip(selectedBroll.id, { opacity: Number(e.target.value) })}
                  className="w-16 studio-slider"
                />
              </label>
            </>
          )}

          {selectedOverlay && (
            <select
              value={selectedOverlay.kind}
              onChange={(e) => {
                const k = e.target.value as AnimatedOverlayKind;
                onUpdateAnimatedOverlay(selectedOverlay.id, {
                  kind: k,
                  label: ANIM_OVERLAY_OPTIONS.find((o) => o.id === k)?.label || k,
                });
              }}
              className="px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
            >
              {ANIM_OVERLAY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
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
                className="px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
              >
                {EFFECT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={selectedFx.filter || "none"}
                onChange={(e) => onUpdateFxClip(selectedFx.id, { filter: e.target.value as FilterId })}
                className="px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
              >
                {FILTER_PRESETS.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </>
          )}

          {selectedTrans && (
            <select
              value={selectedTrans.transition}
              onChange={(e) => {
                const tr = e.target.value as TransitionId;
                onUpdateTransitionClip(selectedTrans.id, {
                  transition: tr,
                  label: TRANSITION_PRESETS.find((p) => p.id === tr)?.name || tr,
                });
              }}
              className="px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
            >
              {TRANSITION_PRESETS.filter((t) => t.id !== "cut").map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}

          {selectedSfx && onUpdateSfxEvent && (
            <>
              <input
                type="text"
                value={selectedSfx.label}
                onChange={(e) => onUpdateSfxEvent(selectedSfx.id, { label: e.target.value })}
                className="w-28 px-2 py-0.5 bg-[#090B0E] border border-white/10 rounded text-white"
              />
              <label className="inline-flex items-center gap-1 text-slate-400">
                زمان:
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
                  className="w-14 px-1 py-0.5 bg-[#090B0E] border border-white/10 rounded font-mono-num text-white"
                />
              </label>
            </>
          )}

          <div className="flex items-center gap-1 mr-auto">
            {selection && selection.type !== "segment" && selection.type !== "sfx" && (
              <>
                <button
                  type="button"
                  onClick={() => {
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

      {/* Main CapCut Filmstrip Body (slimmer side column + resizable lane heights + bottom breathing room) */}
      <div className="flex-1 min-h-0 flex overflow-y-auto overflow-x-hidden">
        {/* Track Controls Column (RTL right side, compact so editing area gets max width) */}
        <div className="w-[82px] sm:w-[110px] shrink-0 flex flex-col bg-[#0C0E13] border-l border-white/[0.06] z-10 pb-5">
          {/* Ruler corner spacer */}
          <div className="h-6 shrink-0 border-b border-white/[0.06]" />

          {/* Main Video Controls Tile */}
          <div
            style={{ height: `${getTrackHeight("video")}px` }}
            className="shrink-0 px-1 flex items-center justify-center gap-0.5 border-b border-white/[0.08] relative group"
          >
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? "وصل صدا" : "قطع صدا"}
              className={`flex-1 h-[calc(100%-10px)] max-h-11 rounded-md flex flex-col items-center justify-center gap-0.5 text-[9px] font-medium cursor-pointer transition-colors ${
                muted
                  ? "bg-red-500/20 text-red-300"
                  : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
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
                  : "bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]"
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
              className="absolute bottom-[-2px] left-0 right-0 h-[5px] cursor-ns-resize z-30 hover:bg-blue-400/50 transition-colors"
            />
          </div>

          {/* Quick "+ افزودن صدا" header label */}
          <div className="h-[28px] shrink-0 px-1.5 flex items-center justify-between border-b border-white/[0.04] text-[10px] text-slate-400">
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

          {/* Active Sub-Track Headers */}
          {visibleSubTracks.map((track) => (
            <div
              key={track.id}
              style={{ height: `${getTrackHeight(track.kind)}px` }}
              className="shrink-0 px-1 flex items-center justify-between gap-0.5 border-b border-white/[0.05] text-[10px] text-slate-300 relative"
            >
              <span className="truncate text-[9.5px] sm:text-[10px]">
                {track.kind === "image"
                  ? "میم"
                  : track.kind === "text"
                  ? "متن"
                  : track.kind === "sfx"
                  ? "افکت صدا"
                  : track.kind === "broll"
                  ? "B-roll"
                  : track.kind === "fx"
                  ? "افکت"
                  : track.kind === "transition"
                  ? "ترنزیشن"
                  : track.kind === "overlay"
                  ? "موشن"
                  : track.kind === "facecam"
                  ? "فیس‌کم"
                  : track.label}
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
                    track.locked ? "text-amber-400" : "text-slate-600 hover:text-slate-300"
                  }`}
                >
                  {track.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                </button>
                {onClearTrack && (
                  <button
                    type="button"
                    data-testid={`clear-track-${track.kind}`}
                    onClick={() => onClearTrack(track.kind)}
                    className="p-0.5 text-slate-600 hover:text-red-400 cursor-pointer"
                    title={`پاک کردن همه ${track.label}`}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              {/* Vertical height drag-resizer for each sub-track */}
              <div
                onPointerDown={(e) => beginHeightDrag(e, track.kind, 26, 78)}
                onPointerMove={handleHeightDragMove}
                onPointerUp={endHeightDrag}
                title={`تغییر ارتفاع لایه ${track.label}`}
                className="absolute bottom-[-2px] left-0 right-0 h-[5px] cursor-ns-resize z-30 hover:bg-blue-400/50 transition-colors"
              />
            </div>
          ))}
        </div>

        {/* Scrollable LTR Filmstrip Timeline Area */}
        <div
          ref={scrollAreaRef}
          dir="ltr"
          data-testid="timeline-scroll-area"
          className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden relative bg-[#090B0E]"
        >
          <div
            ref={trackContainerRef}
            style={{ width: `${totalWidth + 96}px` }}
            className="relative pb-5"
          >
            {/* Minimal CapCut Time Ruler */}
            <div
              data-testid="timeline-ruler"
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              style={{ width: `${totalWidth}px` }}
              className="h-6 relative cursor-ew-resize border-b border-white/[0.06] touch-none"
            >
              {minorTicks.map((t) => (
                <div
                  key={`min-${t}`}
                  style={{ left: `${(t / safeDuration) * 100}%` }}
                  className="absolute top-1/2 -translate-y-1/2 w-[3px] h-[3px] rounded-full bg-white/20 pointer-events-none"
                />
              ))}
              {majorTicks.map((t) => {
                const left = (t / safeDuration) * 100;
                const underPlayhead = Math.abs(left - playheadPct) < 5;
                return (
                  <span
                    key={`maj-${t}`}
                    style={{ left: `${left}%` }}
                    className={`absolute top-1 text-[10px] font-mono-num text-slate-400 pointer-events-none transition-opacity ${
                      underPlayhead ? "opacity-0" : "opacity-100"
                    } ${left > 95 ? "-translate-x-full" : t === 0 ? "pl-1" : "-translate-x-1/2"}`}
                  >
                    {formatTimecode(t).replace(/\.0$/, "")}
                  </span>
                );
              })}
            </div>

            {/* CapCut Filmstrip Main Video Track (now vertically resizable & segments trim-draggable!) */}
            <div
              ref={(el) => {
                laneRefs.current.video = el;
              }}
              style={{ height: `${getTrackHeight("video")}px` }}
              className="relative flex items-center border-b border-white/[0.06]"
              data-testid="track-lane-video"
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
                            ? "bg-gradient-to-l from-[#1E3A5F] via-[#1B2F4A] to-[#17263B]"
                            : "deleted-segment-pattern opacity-60"
                        } ${
                          isSelected
                            ? "ring-[2px] ring-white z-10 shadow-lg"
                            : "ring-1 ring-white/15 hover:ring-white/40"
                        }`}
                      >
                        {/* Subtle filmstrip frame lines */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 opacity-15 pointer-events-none"
                          style={{
                            backgroundImage:
                              "repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 42px)",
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
                                isSelected ? "bg-white" : "bg-white/0 hover:bg-white/45"
                              }`}
                            >
                              {isSelected && <span className="w-[2px] h-4 bg-slate-500 rounded-full" />}
                            </span>
                            <span
                              onPointerDown={(e) =>
                                beginSegmentTrim(e, seg.id, "seg-trim-end", seg.start, seg.end)
                              }
                              onPointerMove={handleClipDragMove}
                              onPointerUp={endClipDrag}
                              title="کشیدن برای تغییر پایان کلیپ"
                              className={`absolute right-0 top-0 bottom-0 w-2.5 flex items-center justify-center cursor-ew-resize touch-none z-20 ${
                                isSelected ? "bg-white" : "bg-white/0 hover:bg-white/45"
                              }`}
                            >
                              {isSelected && <span className="w-[2px] h-4 bg-slate-500 rounded-full" />}
                            </span>
                          </>
                        )}
                        <div className="relative z-10 flex items-center justify-between gap-1 px-1">
                          <span className="text-[10px] font-semibold text-white truncate">
                            {seg.label}
                          </span>
                          <span className="font-mono-num text-[9px] text-white/80 shrink-0 bg-black/40 px-1 rounded">
                            {segDur}s
                          </span>
                        </div>
                        <div className="relative z-10 flex items-center gap-1 px-1 text-[9px] text-sky-200/80 truncate">
                          {!seg.keep && <span className="text-red-300 font-semibold">حذف‌شده</span>}
                          {speedLabel && <span className="font-mono-num text-amber-300">{speedLabel}</span>}
                        </div>
                      </div>

                      {/* CapCut Diamond Transition Marker between consecutive segments */}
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
                          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-[3px] rotate-45 bg-white text-[#0B0D11] border border-black/30 shadow-md z-20 flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
                        >
                          <span className="-rotate-45 text-[8px] font-black leading-none">+</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Signature CapCut White "+" Append Video Button */}
              <button
                type="button"
                onClick={onUploadMainVideo}
                title="افزودن یا تغییر ویدیو"
                className="ml-2 w-8 h-8 rounded-lg bg-white hover:bg-slate-100 text-[#0B0D11] flex items-center justify-center shrink-0 shadow cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* CapCut "+ Add Audio" Bar */}
            <div
              style={{ width: `${totalWidth}px` }}
              className="h-[28px] relative border-b border-white/[0.04] flex items-center px-1.5"
            >
              <button
                type="button"
                onClick={onAddAudioTrackFile}
                className="h-5.5 px-2.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[10px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Music2 className="w-2.5 h-2.5 text-emerald-400" />
                افزودن صدا / موسیقی
              </button>
            </div>

            {/* Active Sub-Track Lanes */}
            {visibleSubTracks.map((track) => (
              <div
                key={track.id}
                ref={(el) => {
                  laneRefs.current[track.kind] = el;
                }}
                data-testid={`track-lane-${track.kind}`}
                style={{ width: `${totalWidth}px`, height: `${getTrackHeight(track.kind)}px` }}
                onDoubleClick={(e) => {
                  if (e.target !== e.currentTarget || track.locked) return;
                  seekFromClientX(e.clientX);
                  handleTrackAdd(track);
                }}
                className="relative border-b border-white/[0.05]"
              >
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
                      bgClass: "bg-emerald-600/40 text-emerald-100 border border-emerald-400/40",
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
                      bgClass: "bg-sky-600/40 text-sky-100 border border-sky-400/40",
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
                      bgClass: "bg-amber-600/45 text-amber-100 border border-amber-400/45",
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
                      bgClass: "bg-pink-600/45 text-pink-100 border border-pink-400/45",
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
                      bgClass: "bg-fuchsia-600/40 text-fuchsia-100 border border-fuchsia-400/40",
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
                      bgClass: "bg-orange-600/45 text-orange-100 border border-orange-400/45",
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
                      bgClass: "bg-cyan-600/45 text-cyan-100 border border-cyan-400/45",
                    })
                  )}
                {track.kind === "sfx" &&
                  sfxEvents.map((ev) => {
                    const left = Math.max(0, Math.min(100, (ev.time / safeDuration) * 100));
                    const isSelected = selection?.type === "sfx" && selection.id === ev.id;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        dir="rtl"
                        onClick={() => onSelect({ type: "sfx", id: ev.id })}
                        style={{ left: `${left}%` }}
                        className={`absolute top-[3px] bottom-[3px] rounded px-2 text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                          left > 82 ? "-translate-x-full" : left < 4 ? "translate-x-0" : "-translate-x-1/2"
                        } ${
                          isSelected
                            ? "bg-white text-[#0B0D11] ring-2 ring-blue-400 z-20"
                            : "bg-blue-500/25 text-blue-200 border border-blue-400/40 hover:bg-blue-500/35 z-10"
                        }`}
                      >
                        {ev.label}
                      </button>
                    );
                  })}
                {track.kind === "facecam" && (
                  <div className="h-full flex items-center px-2 text-[10px] text-amber-200/80 bg-amber-500/10">
                    لایه دوربین دوم (فیس‌کم · همگام با ویدیو)
                  </div>
                )}
              </div>
            ))}

            {/* Signature Crisp White CapCut Playhead Line */}
            <div
              data-testid="timeline-playhead"
              style={{ left: `${Math.min(totalWidth, (playheadPct / 100) * totalWidth)}px` }}
              className="absolute top-0 bottom-0 w-[2px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)] pointer-events-none z-30"
            >
              <div
                onPointerDown={handleRulerPointerDown}
                onPointerMove={handleRulerPointerMove}
                onPointerUp={handleRulerPointerUp}
                className="pointer-events-auto cursor-ew-resize touch-none relative w-[2px] h-7"
              >
                <div
                  className={`absolute top-[2px] px-1.5 py-0.5 rounded bg-white text-[#0B0D11] text-[9px] font-bold font-mono-num shadow leading-none whitespace-nowrap ${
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
      </div>
    </section>
  );
}
