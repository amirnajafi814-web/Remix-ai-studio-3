import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Film,
  Layers,
  Lock,
  Maximize2,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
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
import {
  evaluateRampPoints,
  getSegmentSpeedSummary,
  MAX_RAMP_SPEED,
  MIN_RAMP_SPEED,
} from "../utils/speedRamp";
import { formatTimecode, getKeptDuration, getRemovedDuration } from "../utils/time";

const ANIM_OVERLAY_OPTIONS: Array<{ id: AnimatedOverlayKind; label: string }> =
  ANIMATED_OVERLAY_PRESETS.map((p) => ({ id: p.id, label: p.name }));

export interface TimelineProps {
  duration: number;
  currentTime: number;
  zoom: number;
  skipDeleted: boolean;
  canUndo: boolean;
  canRedo: boolean;
  proxyActive?: boolean;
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
  onSeek: (time: number) => void;
  onSelect: (target: SelectionTarget) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSplitAtPlayhead: () => void;
  onToggleDeleteSelected: () => void;
  onDeleteSelectedPermanent?: () => void;
  onDuplicateSelected?: () => void;
  onZoomFit?: () => void;
  onClearTrack?: (trackKind: TimelineTrackKind) => void;
  onKeepOnlySelected: () => void;
  onToggleSkipDeleted: () => void;
  onRestoreAllSegments: () => void;
  onUpdateTrack: (trackId: string, patch: Partial<TimelineTrackConfig>) => void;
  onReorderTrack: (trackId: string, direction: "up" | "down") => void;
  onMoveClip: (
    type: Exclude<NonNullable<SelectionTarget>["type"], "segment">,
    id: string,
    start: number,
    end: number
  ) => void;
  onAddAudioTrackFile: () => void;
  onAddBrollClip: () => void;
  onUploadBrollFile?: () => void;
  onAddAnimatedOverlay: (kind: AnimatedOverlayKind) => void;
  onAddFxClip: (effect: EffectId) => void;
  onAddTransitionClip: (transition: TransitionId) => void;
  onAddQuickText: () => void;
  onAddQuickMeme: () => void;
  onAddQuickSfx: () => void;
  onUpdateSegment?: (id: string, patch: Partial<VideoSegment>) => void;
  onUpdateAudioClip: (id: string, patch: Partial<AudioClip>) => void;
  onUpdateBrollClip: (id: string, patch: Partial<OverlayVideoClip>) => void;
  onUpdateAnimatedOverlay: (id: string, patch: Partial<AnimatedOverlayClip>) => void;
  onUpdateFxClip: (id: string, patch: Partial<FxLayerClip>) => void;
  onUpdateTransitionClip: (id: string, patch: Partial<TransitionClip>) => void;
  onUpdateMemeEvent: (id: string, patch: Partial<MemeEvent>) => void;
  onUpdateTextOverlay: (id: string, patch: Partial<TextOverlay>) => void;
  onUpdateSfxEvent?: (id: string, patch: Partial<SfxEvent>) => void;
  onOpenProxyManager?: () => void;
}

type DragState = {
  type: "audio" | "broll" | "overlay" | "fx" | "transition" | "meme" | "text";
  id: string;
  mode: "move" | "trim-start" | "trim-end";
  originClientX: number;
  origStart: number;
  origEnd: number;
};

export function Timeline({
  duration,
  currentTime,
  zoom,
  skipDeleted,
  canUndo,
  canRedo,
  proxyActive,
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
  onSeek,
  onSelect,
  onUndo,
  onRedo,
  onSplitAtPlayhead,
  onToggleDeleteSelected,
  onDeleteSelectedPermanent,
  onDuplicateSelected,
  onZoomFit,
  onClearTrack,
  onKeepOnlySelected,
  onToggleSkipDeleted,
  onRestoreAllSegments,
  onUpdateTrack,
  onReorderTrack,
  onMoveClip,
  onAddAudioTrackFile,
  onAddBrollClip,
  onUploadBrollFile,
  onAddAnimatedOverlay,
  onAddFxClip,
  onAddTransitionClip,
  onAddQuickText,
  onAddQuickMeme,
  onAddQuickSfx,
  onUpdateSegment,
  onUpdateAudioClip,
  onUpdateBrollClip,
  onUpdateAnimatedOverlay,
  onUpdateFxClip,
  onUpdateTransitionClip,
  onUpdateMemeEvent,
  onUpdateTextOverlay,
  onUpdateSfxEvent,
  onOpenProxyManager,
}: TimelineProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const trackContainerRef = useRef<HTMLDivElement>(null);
  const isDraggingPlayhead = useRef(false);
  const dragRef = useRef<DragState | null>(null);
  const [volumeTrackId, setVolumeTrackId] = useState<string | null>(null);

  const orderedTracks = useMemo(() => ensureTracks(tracks), [tracks]);
  // Display top-most visual layers near top, audio lanes at bottom (familiar NLE order)
  const displayTracks = useMemo(() => {
    const visuals = orderedTracks
      .filter((t) => t.kind !== "audio" && t.kind !== "sfx")
      .sort((a, b) => b.order - a.order);
    const audios = orderedTracks
      .filter((t) => t.kind === "audio" || t.kind === "sfx")
      .sort((a, b) => a.order - b.order);
    return [...visuals, ...audios];
  }, [orderedTracks]);

  const safeDuration = Math.max(1, duration);
  const pxPerSecond = 44 * zoom;
  const totalWidth = Math.max(820, Math.ceil(safeDuration * pxPerSecond));

  const { majorTicks, minorTicks } = useMemo(() => {
    const majorStep =
      zoom >= 3.2
        ? 0.5
        : zoom >= 2.0
        ? 1
        : zoom >= 1.15
        ? 2
        : zoom >= 0.65
        ? 5
        : zoom >= 0.35
        ? 10
        : 30;
    const minorStep = majorStep >= 10 ? majorStep / 5 : majorStep >= 2 ? majorStep / 2 : majorStep / 2;
    const major: number[] = [];
    const minor: number[] = [];
    for (let t = 0; t <= safeDuration + 0.001; t += majorStep) {
      major.push(Number(t.toFixed(2)));
    }
    if (minorStep >= 0.25 && safeDuration / minorStep <= 400) {
      for (let t = minorStep; t < safeDuration; t += minorStep) {
        const rounded = Number(t.toFixed(2));
        if (!major.some((m) => Math.abs(m - rounded) < 0.01)) {
          minor.push(rounded);
        }
      }
    }
    return { majorTicks: major, minorTicks: minor };
  }, [safeDuration, zoom]);

  const keptSec = useMemo(() => getKeptDuration(segments), [segments]);
  const removedSec = useMemo(() => getRemovedDuration(segments), [segments]);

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
    e.currentTarget.setPointerCapture(e.pointerId);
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
    type: DragState["type"],
    id: string,
    mode: DragState["mode"],
    origStart: number,
    origEnd: number
  ) => {
    e.stopPropagation();
    onSelect({ type, id });
    if (isTrackLocked(orderedTracks, trackId)) return;
    dragRef.current = {
      type,
      id,
      mode,
      originClientX: e.clientX,
      origStart,
      origEnd,
    };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleClipDragMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const el = trackContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const deltaPx = e.clientX - d.originClientX;
    const deltaSec = (deltaPx / Math.max(1, rect.width)) * safeDuration;
    const next =
      d.mode === "move"
        ? moveRange(d.origStart, d.origEnd, deltaSec, safeDuration, 0.25)
        : resizeRange(
            d.origStart,
            d.origEnd,
            d.mode === "trim-start" ? "start" : "end",
            deltaSec,
            safeDuration,
            0.3
          );
    onMoveClip(d.type, d.id, next.start, next.end);
  };

  const endClipDrag = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleTrackAdd = (track: TimelineTrackConfig) => {
    if (track.locked) return;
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
      default:
        break;
    }
  };

  const playheadPct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));

  const renderRangeClip = (opts: {
    key: string;
    track: TimelineTrackConfig;
    type: DragState["type"];
    id: string;
    start: number;
    end: number;
    label: string;
    sublabel?: string;
    className: string;
    selectedClass: string;
  }) => {
    const left = (opts.start / safeDuration) * 100;
    const width = Math.max(1.8, ((opts.end - opts.start) / safeDuration) * 100);
    const isSelected = selection?.type === opts.type && selection.id === opts.id;
    const locked = opts.track.locked;

    return (
      <div
        key={opts.key}
        role="button"
        tabIndex={0}
        dir="rtl"
        aria-label={`${opts.label} (${opts.track.label})`}
        onPointerDown={(e) =>
          beginClipDrag(e, opts.track.id, opts.type, opts.id, "move", opts.start, opts.end)
        }
        onPointerMove={handleClipDragMove}
        onPointerUp={endClipDrag}
        onClick={(e) => {
          e.stopPropagation();
          onSelect({ type: opts.type, id: opts.id });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect({ type: opts.type, id: opts.id });
          }
        }}
        style={{ left: `${left}%`, width: `${width}%` }}
        className={`absolute top-1 bottom-1 rounded border text-[10px] font-medium px-2 flex items-center justify-between gap-1 overflow-hidden select-none ${
          locked ? "cursor-not-allowed opacity-75" : "cursor-grab active:cursor-grabbing"
        } ${isSelected ? opts.selectedClass : opts.className}`}
      >
        {!locked && (
          <span
            aria-hidden="true"
            onPointerDown={(e) =>
              beginClipDrag(e, opts.track.id, opts.type, opts.id, "trim-start", opts.start, opts.end)
            }
            onPointerMove={handleClipDragMove}
            onPointerUp={endClipDrag}
            className="absolute left-0 top-0 bottom-0 w-2 bg-white/30 hover:bg-amber-400 cursor-ew-resize touch-none"
          />
        )}
        <span className="truncate leading-none">
          {opts.label}
          {opts.sublabel ? ` · ${opts.sublabel}` : ""}
        </span>
        {!locked && (
          <span
            aria-hidden="true"
            onPointerDown={(e) =>
              beginClipDrag(e, opts.track.id, opts.type, opts.id, "trim-end", opts.start, opts.end)
            }
            onPointerMove={handleClipDragMove}
            onPointerUp={endClipDrag}
            className="absolute right-0 top-0 bottom-0 w-2 bg-white/30 hover:bg-amber-400 cursor-ew-resize touch-none"
          />
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="تایم‌لاین چندلایه"
      className="h-full min-h-0 flex flex-col bg-[#0D1016]"
    >
      {/* Timeline toolbar */}
      <div
        data-testid="timeline-toolbar"
        className="min-h-[42px] shrink-0 px-2.5 lg:px-3 py-1 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 border-b border-white/[0.07] bg-[#11141B] sm:overflow-x-auto max-w-full"
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="واگرد"
            className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 bg-white/[0.05] rounded-md cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="ازنو"
            className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 bg-white/[0.05] rounded-md cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onSplitAtPlayhead}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-md cursor-pointer whitespace-nowrap"
            title="برش کلیپ انتخاب‌شده در محل نشانگر"
          >
            <Scissors className="w-3.5 h-3.5 text-amber-400" />
            برش
          </button>

          <button
            type="button"
            onClick={onToggleDeleteSelected}
            disabled={!selection}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 bg-white/[0.06] hover:bg-red-500/20 hover:text-red-300 disabled:opacity-40 rounded-md cursor-pointer whitespace-nowrap"
            title={selectedSegment ? "حذف موقت / بازگردانی بخش" : "حذف آیتم انتخاب‌شده"}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {selectedSegment ? (selectedSegment.keep ? "حذف موقت" : "بازگردانی") : "پاک کردن"}
          </button>

          {selectedSegment && onDeleteSelectedPermanent && (
            <button
              type="button"
              onClick={onDeleteSelectedPermanent}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-red-300 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 rounded-md cursor-pointer whitespace-nowrap"
              title="پاک کردن کامل بخش و بستن شکاف"
            >
              <Trash2 className="w-3 h-3" />
              پاک کردن دائم
            </button>
          )}

          {selection && onDuplicateSelected && (
            <button
              type="button"
              onClick={onDuplicateSelected}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-md cursor-pointer whitespace-nowrap"
              title="کپی کردن آیتم انتخاب‌شده"
            >
              <Copy className="w-3 h-3 text-sky-300" />
              کپی
            </button>
          )}

          {selectedSegment && (
            <button
              type="button"
              onClick={onKeepOnlySelected}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-300 bg-emerald-500/12 hover:bg-emerald-500/22 rounded-md cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              فقط این بخش
            </button>
          )}

          {removedSec > 0.05 && (
            <button
              type="button"
              onClick={onRestoreAllSegments}
              className="hidden xl:inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              بازگردانی همه
            </button>
          )}

          <button
            type="button"
            onClick={onAddBrollClip}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-300 bg-sky-500/12 hover:bg-sky-500/22 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">لایه </span>B-roll
          </button>

          {onUploadBrollFile && (
            <button
              type="button"
              onClick={onUploadBrollFile}
              className="hidden 2xl:inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-200 bg-white/[0.05] hover:bg-sky-500/18 rounded-md cursor-pointer whitespace-nowrap"
              title="افزودن فایل ویدیویی B-roll از دستگاه"
            >
              <Plus className="w-3 h-3" />
              آپلود B-roll
            </button>
          )}

          <button
            type="button"
            onClick={onAddAudioTrackFile}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-300 bg-emerald-500/12 hover:bg-emerald-500/22 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            صدا
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenProxyManager && (
            <button
              type="button"
              onClick={onOpenProxyManager}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded-md border cursor-pointer whitespace-nowrap ${
                proxyActive
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-white/[0.04] border-white/[0.1] text-slate-300 hover:border-amber-400/50"
              }`}
            >
              <Layers className="w-3 h-3" />
              {proxyActive ? "پروکسی" : "اصلی"}
            </button>
          )}

          <div className="hidden lg:flex items-center gap-1.5 text-[10px] text-slate-400 whitespace-nowrap">
            <span className="font-mono-num text-emerald-400">{formatTimecode(keptSec)}</span>
            {removedSec > 0.05 && (
              <span className="font-mono-num text-red-400">-{formatTimecode(removedSec)}</span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSkipDeleted}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
              skipDeleted
                ? "text-amber-300 bg-amber-500/12"
                : "text-slate-400 bg-white/[0.04]"
            }`}
            title="پرش خودکار از روی بخش‌های حذف‌شده هنگام پخش"
          >
            {skipDeleted ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            {skipDeleted ? "پرش" : "همه"}
          </button>

          <div className="hidden sm:flex items-center gap-1">
            {onZoomFit && (
              <button
                type="button"
                onClick={onZoomFit}
                className="p-1 text-slate-400 hover:text-amber-300 bg-white/[0.04] rounded cursor-pointer"
                title="تنظیم بزرگ‌نمایی روی کل ویدیو (Fit)"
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
              aria-label="بزرگ‌نمایی تایم‌لاین"
            />
            <ZoomIn className="w-3 h-3 text-slate-500" />
            <span className="font-mono-num text-[10px] text-slate-400 w-7 text-left">
              {zoom.toFixed(1)}x
            </span>
          </div>
        </div>
      </div>

      {/* Contextual inline manual clip inspector strip for selected layer clip or segment */}
      {(selectedSegment ||
        selectedAudio ||
        selectedBroll ||
        selectedOverlay ||
        selectedFx ||
        selectedTrans ||
        selectedMeme ||
        selectedText ||
        selectedSfx) && (
        <div className="shrink-0 px-3 py-1.5 bg-[#151923] border-b border-white/[0.07] flex flex-wrap items-center gap-2 text-[11px]">
          {selectedSegment && onUpdateSegment && (
            <>
              <span className="font-semibold text-blue-300">بخش:</span>
              <input
                type="text"
                value={selectedSegment.label}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { label: e.target.value })}
                className="w-32 sm:w-40 px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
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
                  onChange={(e) => {
                    const next = Math.max(0, Math.min(selectedSegment.end - 0.5, Number(e.target.value) || 0));
                    onUpdateSegment(selectedSegment.id, { start: Number(next.toFixed(2)) });
                  }}
                  className="w-14 px-1 py-0.5 bg-[#0D1016] border border-white/10 rounded font-mono-num text-slate-100"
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
                  onChange={(e) => {
                    const next = Math.max(selectedSegment.start + 0.5, Math.min(safeDuration, Number(e.target.value) || safeDuration));
                    onUpdateSegment(selectedSegment.id, { end: Number(next.toFixed(2)) });
                  }}
                  className="w-14 px-1 py-0.5 bg-[#0D1016] border border-white/10 rounded font-mono-num text-slate-100"
                />
              </label>
              <select
                value={String(selectedSegment.speed ?? 1)}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { speed: Number(e.target.value) })}
                className="px-1.5 py-0.5 bg-[#0D1016] border border-white/10 rounded font-mono-num text-slate-100"
                aria-label="سرعت بخش"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((sp) => (
                  <option key={sp} value={String(sp)}>
                    {sp}x
                  </option>
                ))}
              </select>
              <select
                value={selectedSegment.camMode || "pip"}
                onChange={(e) => onUpdateSegment(selectedSegment.id, { camMode: e.target.value as CameraMode })}
                className="px-1.5 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
                aria-label="چیدمان دوربین"
              >
                <option value="pip">تصویر + فیس‌کم</option>
                <option value="pip_zoom">فیس‌کم بزرگ</option>
                <option value="facecam_full">فیس‌کم تمام</option>
                <option value="gameplay_full">فقط اصلی</option>
              </select>
            </>
          )}

          {selectedAudio && (
            <>
              <span className="font-semibold text-emerald-300 truncate max-w-[140px]">
                {selectedAudio.name}
              </span>
              <label className="inline-flex items-center gap-1 text-slate-400">
                صدا:
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={selectedAudio.volume}
                  onChange={(e) =>
                    onUpdateAudioClip(selectedAudio.id, { volume: Number(e.target.value) })
                  }
                  className="w-20 studio-slider"
                />
                <span className="font-mono-num text-amber-300">
                  {Math.round(selectedAudio.volume * 100)}%
                </span>
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400">
                فید ورود:
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.2}
                  value={selectedAudio.fadeIn ?? 0}
                  onChange={(e) =>
                    onUpdateAudioClip(selectedAudio.id, { fadeIn: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-12 px-1.5 py-0.5 bg-[#0D1016] border border-white/10 rounded font-mono-num text-slate-100"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  onUpdateAudioClip(selectedAudio.id, { muted: !selectedAudio.muted })
                }
                className="px-2 py-0.5 rounded bg-white/[0.06] text-slate-200 cursor-pointer"
              >
                {selectedAudio.muted ? "وصل صدا" : "بی‌صدا"}
              </button>
            </>
          )}

          {selectedBroll && (
            <>
              <span className="font-semibold text-sky-300 truncate max-w-[140px]">
                {selectedBroll.name}
              </span>
              <label className="inline-flex items-center gap-1 text-slate-400">
                شفافیت:
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={selectedBroll.opacity}
                  onChange={(e) =>
                    onUpdateBrollClip(selectedBroll.id, { opacity: Number(e.target.value) })
                  }
                  className="w-16 studio-slider"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-slate-400">
                اندازه:
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={selectedBroll.width}
                  onChange={(e) =>
                    onUpdateBrollClip(selectedBroll.id, { width: Number(e.target.value) })
                  }
                  className="w-16 studio-slider"
                />
              </label>
              {onUploadBrollFile && (
                <button
                  type="button"
                  onClick={onUploadBrollFile}
                  className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 cursor-pointer"
                >
                  آپلود ویدیو B-roll
                </button>
              )}
            </>
          )}

          {selectedOverlay && (
            <>
              <span className="font-semibold text-fuchsia-300">پوشش متحرک:</span>
              <select
                value={selectedOverlay.kind}
                onChange={(e) => {
                  const k = e.target.value as AnimatedOverlayKind;
                  onUpdateAnimatedOverlay(selectedOverlay.id, {
                    kind: k,
                    label: ANIM_OVERLAY_OPTIONS.find((o) => o.id === k)?.label || k,
                  });
                }}
                className="px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
              >
                {ANIM_OVERLAY_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-slate-400">
                شفافیت:
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={selectedOverlay.opacity}
                  onChange={(e) =>
                    onUpdateAnimatedOverlay(selectedOverlay.id, { opacity: Number(e.target.value) })
                  }
                  className="w-16 studio-slider"
                />
              </label>
            </>
          )}

          {selectedFx && (
            <>
              <span className="font-semibold text-orange-300">افکت لایه:</span>
              <select
                value={selectedFx.effect}
                onChange={(e) => {
                  const eff = e.target.value as EffectId;
                  onUpdateFxClip(selectedFx.id, {
                    effect: eff,
                    label: EFFECT_PRESETS.find((p) => p.id === eff)?.name || eff,
                  });
                }}
                className="px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
              >
                {EFFECT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={selectedFx.filter || "none"}
                onChange={(e) =>
                  onUpdateFxClip(selectedFx.id, { filter: e.target.value as FilterId })
                }
                className="px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
              >
                {FILTER_PRESETS.map((f) => (
                  <option key={f.id} value={f.id}>
                    فیلتر: {f.name}
                  </option>
                ))}
              </select>
            </>
          )}

          {selectedTrans && (
            <>
              <span className="font-semibold text-cyan-300">ترنزیشن:</span>
              <select
                value={selectedTrans.transition}
                onChange={(e) => {
                  const tr = e.target.value as TransitionId;
                  onUpdateTransitionClip(selectedTrans.id, {
                    transition: tr,
                    label: TRANSITION_PRESETS.find((p) => p.id === tr)?.name || tr,
                  });
                }}
                className="px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
              >
                {TRANSITION_PRESETS.filter((t) => t.id !== "cut").map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </>
          )}

          {selectedMeme && (
            <>
              <span className="font-semibold text-pink-300">میم/تصویر:</span>
              <input
                type="text"
                value={selectedMeme.caption ?? ""}
                onChange={(e) =>
                  onUpdateMemeEvent(selectedMeme.id, { caption: e.target.value })
                }
                placeholder="زیرنویس میم"
                className="w-32 px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
              />
              <label className="inline-flex items-center gap-1 text-slate-400">
                اندازه:
                <input
                  type="range"
                  min={0.18}
                  max={0.65}
                  step={0.02}
                  value={selectedMeme.scale ?? 0.34}
                  onChange={(e) =>
                    onUpdateMemeEvent(selectedMeme.id, { scale: Number(e.target.value) })
                  }
                  className="w-16 studio-slider"
                />
              </label>
            </>
          )}

          {selectedText && (
            <>
              <span className="font-semibold text-amber-300">متن:</span>
              <input
                type="text"
                value={selectedText.text}
                onChange={(e) =>
                  onUpdateTextOverlay(selectedText.id, { text: e.target.value })
                }
                className="w-40 px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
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
                  className="w-14 px-1 py-0.5 bg-[#0D1016] border border-white/10 rounded font-mono-num text-slate-100"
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
                  className="w-14 px-1 py-0.5 bg-[#0D1016] border border-white/10 rounded font-mono-num text-slate-100"
                />
              </label>
            </>
          )}

          {selectedSfx && onUpdateSfxEvent && (
            <>
              <span className="font-semibold text-amber-300">افکت صدا:</span>
              <input
                type="text"
                value={selectedSfx.label}
                onChange={(e) => onUpdateSfxEvent(selectedSfx.id, { label: e.target.value })}
                className="w-28 px-2 py-0.5 bg-[#0D1016] border border-white/10 rounded text-slate-100"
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
                  className="w-14 px-1 py-0.5 bg-[#0D1016] border border-white/10 rounded font-mono-num text-slate-100"
                />
              </label>
            </>
          )}

          {/* Universal timing nudge & clear button for every selected clip */}
          {selection && selection.type !== "segment" && selection.type !== "sfx" && (
            <div className="flex items-center gap-1 mr-auto">
              <button
                type="button"
                onClick={() => {
                  const item =
                    selectedAudio
                      ? { start: selectedAudio.start, end: selectedAudio.start + selectedAudio.duration }
                      : selectedBroll || selectedOverlay || selectedFx || selectedTrans || selectedMeme || selectedText;
                  if (!item) return;
                  const shifted = moveRange(item.start, item.end, -0.5, safeDuration);
                  onMoveClip(selection.type as Exclude<NonNullable<SelectionTarget>["type"], "segment">, selection.id, shifted.start, shifted.end);
                }}
                className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 font-mono-num text-[10px] cursor-pointer"
                title="نیم ثانیه به چپ"
              >
                -0.5s
              </button>
              <button
                type="button"
                onClick={() => {
                  const item =
                    selectedAudio
                      ? { start: selectedAudio.start, end: selectedAudio.start + selectedAudio.duration }
                      : selectedBroll || selectedOverlay || selectedFx || selectedTrans || selectedMeme || selectedText;
                  if (!item) return;
                  const shifted = moveRange(item.start, item.end, 0.5, safeDuration);
                  onMoveClip(selection.type as Exclude<NonNullable<SelectionTarget>["type"], "segment">, selection.id, shifted.start, shifted.end);
                }}
                className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 font-mono-num text-[10px] cursor-pointer"
                title="نیم ثانیه به راست"
              >
                +0.5s
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onDeleteSelectedPermanent || onToggleDeleteSelected}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/18 hover:bg-red-500/30 text-red-200 border border-red-500/35 font-semibold cursor-pointer mr-auto sm:mr-0"
            title="پاک کردن کامل مورد انتخاب‌شده"
          >
            <Trash2 className="w-3 h-3" />
            پاک کردن
          </button>
        </div>
      )}

      {/* Multi-track timeline body (vertically scrollable for all independent tracks!) */}
      <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden">
        <div className="flex min-h-full min-w-0 w-full">
          {/* Track control headers (RTL right side) */}
          <div className="w-[126px] sm:w-[164px] shrink-0 flex flex-col border-l border-white/[0.07] bg-[#0F1219] text-[10px] font-medium text-slate-300 z-10">
            <div className="h-8 border-b border-white/[0.08] px-2 flex items-center text-slate-500">
              لایه‌ها ({displayTracks.length})
            </div>

            {displayTracks.map((track) => {
              const isAudioKind =
                track.kind === "audio" ||
                track.kind === "sfx" ||
                track.kind === "facecam" ||
                track.kind === "broll" ||
                track.kind === "video";
              const isVisualKind = track.kind !== "audio" && track.kind !== "sfx";
              const rowHeight = track.kind === "video" ? "h-[48px]" : "h-[42px]";
              const canQuickAdd = track.kind !== "video" && track.kind !== "facecam";

              return (
                <div
                  key={track.id}
                  className={`${rowHeight} px-1.5 py-1 flex flex-col justify-between border-b border-white/[0.05] relative ${
                    track.locked ? "bg-amber-500/[0.04]" : ""
                  }`}
                >
                  <div className="min-w-0 flex items-center justify-between gap-1 leading-tight">
                    <span
                      className={`truncate text-[10px] font-semibold ${
                        !track.visible ? "text-slate-500 line-through" : "text-slate-200"
                      }`}
                      title={track.label}
                    >
                      {track.label}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {canQuickAdd && (
                        <button
                          type="button"
                          disabled={track.locked}
                          onClick={() => handleTrackAdd(track)}
                          aria-label={`افزودن به ${track.label}`}
                          className="p-0.5 shrink-0 text-emerald-400 hover:text-emerald-200 disabled:opacity-30 cursor-pointer"
                          title={`افزودن به ${track.label}`}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      )}
                      {onClearTrack && (
                        <button
                          type="button"
                          disabled={track.locked}
                          data-testid={`clear-track-${track.kind}`}
                          onClick={() => onClearTrack(track.kind)}
                          aria-label={`پاک کردن ${track.label}`}
                          className="p-0.5 shrink-0 text-slate-500 hover:text-red-400 disabled:opacity-30 cursor-pointer"
                          title={
                            track.kind === "video"
                              ? "پاک کردن ویدیوی آپلودشده"
                              : track.kind === "facecam"
                              ? "پاک کردن ویدیوی فیس‌کم"
                              : `پاک کردن همه موارد ${track.label}`
                          }
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {isVisualKind && (
                      <>
                        <button
                          type="button"
                          onClick={() => onReorderTrack(track.id, "up")}
                          aria-label={`بالا بردن لایه ${track.label}`}
                          className="p-0.5 text-slate-500 hover:text-amber-300 cursor-pointer"
                          title="بالا آوردن لایه"
                        >
                          <ArrowUp className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderTrack(track.id, "down")}
                          aria-label={`پایین بردن لایه ${track.label}`}
                          className="p-0.5 text-slate-500 hover:text-amber-300 cursor-pointer"
                          title="پایین بردن لایه"
                        >
                          <ArrowDown className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(track.id, { visible: !track.visible })}
                          aria-label={
                            track.visible
                              ? `مخفی کردن ${track.label}`
                              : `نمایش ${track.label}`
                          }
                          className={`p-0.5 cursor-pointer ${
                            track.visible ? "text-slate-400 hover:text-white" : "text-red-400"
                          }`}
                        >
                          {track.visible ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                        </button>
                      </>
                    )}

                    {isAudioKind && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(track.id, { muted: !track.muted })}
                          aria-label={`بی‌صدا ${track.label}`}
                          className={`px-1 py-0.2 text-[9px] font-bold rounded cursor-pointer ${
                            track.muted
                              ? "bg-red-500/80 text-white"
                              : "bg-white/[0.06] text-slate-400 hover:text-white"
                          }`}
                          title="قطع صدا (Mute)"
                        >
                          M
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateTrack(track.id, { solo: !track.solo })}
                          aria-label={`تک‌صدا ${track.label}`}
                          className={`px-1 py-0.2 text-[9px] font-bold rounded cursor-pointer ${
                            track.solo
                              ? "bg-amber-500 text-[#0B0D11]"
                              : "bg-white/[0.06] text-slate-400 hover:text-white"
                          }`}
                          title="فقط این صدا (Solo)"
                        >
                          S
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVolumeTrackId((prev) => (prev === track.id ? null : track.id))
                          }
                          aria-label={`تنظیم صدای ${track.label}`}
                          className="p-0.5 text-slate-400 hover:text-amber-300 cursor-pointer"
                          title={`صدا: ${Math.round(track.volume * 100)}%`}
                        >
                          {track.muted ? (
                            <VolumeX className="w-3 h-3 text-red-400" />
                          ) : (
                            <Volume2 className="w-3 h-3" />
                          )}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onUpdateTrack(track.id, { locked: !track.locked })}
                      aria-label={track.locked ? `باز کردن قفل ${track.label}` : `قفل ${track.label}`}
                      className={`p-0.5 cursor-pointer ${
                        track.locked ? "text-amber-400" : "text-slate-500 hover:text-slate-200"
                      }`}
                    >
                      {track.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>

                  {volumeTrackId === track.id && (
                    <div className="absolute right-1 top-full mt-0.5 z-30 p-2 rounded-lg bg-[#1A202C] border border-white/15 shadow-xl flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={track.volume}
                        onChange={(e) =>
                          onUpdateTrack(track.id, { volume: Number(e.target.value) })
                        }
                        className="w-20 studio-slider"
                        aria-label={`مقدار صدای ${track.label}`}
                      />
                      <span className="font-mono-num text-[10px] text-amber-300">
                        {Math.round(track.volume * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Scrollable LTR tracks area */}
          <div
            ref={scrollAreaRef}
            dir="ltr"
            data-testid="timeline-scroll-area"
            className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden relative"
          >
            <div
              ref={trackContainerRef}
              style={{ width: `${totalWidth}px` }}
              className="relative select-none"
            >
              {/* Time ruler (zoom-adaptive major & minor ticks) */}
              <div
                data-testid="timeline-ruler"
                onPointerDown={handleRulerPointerDown}
                onPointerMove={handleRulerPointerMove}
                onPointerUp={handleRulerPointerUp}
                className="h-8 border-b border-white/[0.08] relative cursor-ew-resize bg-[#0C0F15] touch-none"
              >
                {minorTicks.map((t) => {
                  const left = (t / safeDuration) * 100;
                  return (
                    <div
                      key={`min-${t}`}
                      style={{ left: `${left}%` }}
                      className="absolute bottom-0 w-px h-1.5 bg-white/[0.12] pointer-events-none"
                    />
                  );
                })}
                {majorTicks.map((t) => {
                  const left = (t / safeDuration) * 100;
                  const nearEnd = left > 95;
                  const underPlayhead = Math.abs(left - playheadPct) < 5.5;
                  return (
                    <div
                      key={`maj-${t}`}
                      style={{ left: `${left}%` }}
                      className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                    >
                      <span
                        className={`pt-0.5 text-[10px] font-mono-num whitespace-nowrap text-slate-400 transition-opacity ${
                          underPlayhead ? "opacity-0" : "opacity-100"
                        } ${
                          nearEnd ? "-translate-x-full pr-1" : t === 0 ? "pl-2" : "pl-1"
                        }`}
                      >
                        {zoom >= 3.2 && t % 1 !== 0 ? `${t.toFixed(1)}s` : formatTimecode(t)}
                      </span>
                      <div className="w-px h-2.5 bg-white/30" />
                    </div>
                  );
                })}
              </div>

              {/* Independent Track Lanes */}
              {displayTracks.map((track) => {
                const rowHeight = track.kind === "video" ? "h-[48px]" : "h-[42px]";
                return (
                  <div
                    key={track.id}
                    data-testid={`track-lane-${track.kind}`}
                    onDoubleClick={(e) => {
                      if (e.target !== e.currentTarget || track.locked) return;
                      seekFromClientX(e.clientX);
                      if (track.kind !== "video" && track.kind !== "facecam") {
                        handleTrackAdd(track);
                      }
                    }}
                    title={
                      track.kind !== "video" && track.kind !== "facecam"
                        ? `دابل‌کلیک روی فضای خالی برای افزودن دستی به ${track.label}`
                        : undefined
                    }
                    className={`${rowHeight} relative border-b border-white/[0.05] ${
                      !track.visible ? "opacity-40" : ""
                    } ${track.locked ? "bg-amber-500/[0.03]" : ""}`}
                  >
                    {track.kind === "video" &&
                      segments.map((seg) => {
                        const left = (seg.start / safeDuration) * 100;
                        const width = ((seg.end - seg.start) / safeDuration) * 100;
                        const isSelected =
                          selection?.type === "segment" && selection.id === seg.id;
                        const fName =
                          FILTER_PRESETS.find((f) => f.id === seg.filter)?.name || "";
                        const trName =
                          seg.transition !== "cut"
                            ? TRANSITION_PRESETS.find((t) => t.id === seg.transition)?.name
                            : "";
                        return (
                          <button
                            key={seg.id}
                            type="button"
                            dir="rtl"
                            onClick={() => onSelect({ type: "segment", id: seg.id })}
                            style={{
                              left: `${left}%`,
                              width: `calc(${width}% - 2px)`,
                            }}
                            className={`absolute top-1 bottom-1 rounded-md px-2 text-right overflow-hidden transition-colors cursor-pointer border ${
                              !seg.keep
                                ? "deleted-segment-pattern border-red-500/45 text-red-200/80"
                                : isSelected
                                ? "bg-blue-600/35 border-amber-400 text-white"
                                : "bg-blue-600/20 border-blue-400/30 hover:border-blue-300/60 text-slate-100"
                            }`}
                          >
                            {seg.keep && seg.speedRamp?.enabled && (
                              <svg
                                viewBox="0 0 100 32"
                                preserveAspectRatio="none"
                                className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
                                aria-hidden="true"
                              >
                                <path
                                  d={Array.from({ length: 17 }, (_, i) => {
                                    const u = i / 16;
                                    const spd = evaluateRampPoints(
                                      seg.speedRamp!.points,
                                      u,
                                      seg.speedRamp!.curve
                                    );
                                    const y =
                                      30 -
                                      ((spd - MIN_RAMP_SPEED) /
                                        (MAX_RAMP_SPEED - MIN_RAMP_SPEED)) *
                                        26;
                                    return `${i === 0 ? "M" : "L"} ${(u * 100).toFixed(1)} ${y.toFixed(1)}`;
                                  }).join(" ")}
                                  fill="none"
                                  stroke="#FBBF24"
                                  strokeWidth="1.8"
                                />
                              </svg>
                            )}
                            <div className="relative z-10 flex items-center justify-between gap-1 text-[10px] font-semibold leading-none truncate">
                              <span className="truncate">
                                {!seg.keep ? "حذف شده · " : ""}
                                {seg.label}
                              </span>
                              {(seg.speed !== 1 || seg.speedRamp?.enabled) && (
                                <span className="font-mono-num text-[9px] text-amber-300 shrink-0">
                                  {getSegmentSpeedSummary(seg)}
                                </span>
                              )}
                            </div>
                            <div className="relative z-10 text-[9px] text-slate-300/75 mt-0.5 truncate">
                              {fName}
                              {trName ? ` · ${trName}` : ""}
                            </div>
                          </button>
                        );
                      })}

                    {track.kind === "broll" &&
                      brollClips
                        .filter((c) => !c.trackId || c.trackId === track.id)
                        .map((c) =>
                          renderRangeClip({
                            key: c.id,
                            track,
                            type: "broll",
                            id: c.id,
                            start: c.start,
                            end: c.end,
                            label: c.name,
                            sublabel: c.isDemoPattern ? "نمونه" : undefined,
                            className: "bg-indigo-500/25 border-indigo-400/40 text-indigo-100",
                            selectedClass: "bg-indigo-500/45 border-amber-400 text-white",
                          })
                        )}

                    {track.kind === "facecam" && (
                      <div
                        dir="rtl"
                        className="absolute top-1.5 bottom-1.5 left-0 right-0 rounded bg-rose-500/15 border border-rose-400/30 px-2 flex items-center text-[10px] text-rose-200 pointer-events-none"
                      >
                        لایه دوربین دوم (فیس‌کم · همگام با ویدیو)
                      </div>
                    )}

                    {track.kind === "overlay" &&
                      animatedOverlays
                        .filter((c) => !c.trackId || c.trackId === track.id)
                        .map((ov) =>
                          renderRangeClip({
                            key: ov.id,
                            track,
                            type: "overlay",
                            id: ov.id,
                            start: ov.start,
                            end: ov.end,
                            label: ov.label,
                            className: "bg-fuchsia-500/25 border-fuchsia-400/40 text-fuchsia-100",
                            selectedClass: "bg-fuchsia-500/45 border-amber-400 text-white",
                          })
                        )}

                    {track.kind === "fx" &&
                      fxClips
                        .filter((c) => !c.trackId || c.trackId === track.id)
                        .map((fx) =>
                          renderRangeClip({
                            key: fx.id,
                            track,
                            type: "fx",
                            id: fx.id,
                            start: fx.start,
                            end: fx.end,
                            label: fx.label,
                            className: "bg-orange-500/25 border-orange-400/40 text-orange-100",
                            selectedClass: "bg-orange-500/45 border-amber-400 text-white",
                          })
                        )}

                    {track.kind === "transition" &&
                      transitionClips
                        .filter((c) => !c.trackId || c.trackId === track.id)
                        .map((tr) =>
                          renderRangeClip({
                            key: tr.id,
                            track,
                            type: "transition",
                            id: tr.id,
                            start: tr.start,
                            end: tr.end,
                            label: tr.label,
                            className: "bg-cyan-500/25 border-cyan-400/40 text-cyan-100",
                            selectedClass: "bg-cyan-500/45 border-amber-400 text-white",
                          })
                        )}

                    {track.kind === "image" &&
                      memeEvents
                        .filter((m) => !m.trackId || m.trackId === track.id)
                        .map((m) => {
                          const preset = MEME_PRESETS.find((p) => p.id === m.memeId);
                          return renderRangeClip({
                            key: m.id,
                            track,
                            type: "meme",
                            id: m.id,
                            start: m.start,
                            end: m.end,
                            label: preset?.name || m.caption || "میم",
                            className: "bg-violet-500/22 border-violet-400/35 text-violet-200",
                            selectedClass: "bg-violet-500/45 border-amber-400 text-white",
                          });
                        })}

                    {track.kind === "text" &&
                      textOverlays
                        .filter((txt) => !txt.trackId || txt.trackId === track.id)
                        .map((txt) =>
                          renderRangeClip({
                            key: txt.id,
                            track,
                            type: "text",
                            id: txt.id,
                            start: txt.start,
                            end: txt.end,
                            label: txt.text,
                            className: "bg-sky-500/20 border-sky-400/35 text-sky-100",
                            selectedClass: "bg-sky-500/45 border-amber-400 text-white",
                          })
                        )}

                    {track.kind === "audio" && track.id === DEFAULT_TRACK_IDS.audioMain && (
                      <div
                        dir="rtl"
                        className="absolute top-1.5 bottom-1.5 left-0 right-0 rounded bg-emerald-500/12 border border-emerald-400/25 px-2 flex items-center text-[10px] text-emerald-200/90 pointer-events-none"
                      >
                        صدای اصلی ویدیو ({Math.round(track.volume * 100)}%)
                      </div>
                    )}

                    {track.kind === "audio" &&
                      track.id !== DEFAULT_TRACK_IDS.audioMain &&
                      audioClips
                        .filter((c) => !c.trackId || c.trackId === track.id)
                        .map((c) =>
                          renderRangeClip({
                            key: c.id,
                            track,
                            type: "audio",
                            id: c.id,
                            start: c.start,
                            end: c.start + c.duration,
                            label: c.name,
                            sublabel: `${Math.round(c.volume * 100)}%`,
                            className: c.muted
                              ? "bg-slate-600/30 border-slate-500/40 text-slate-300"
                              : "bg-emerald-500/25 border-emerald-400/45 text-emerald-100",
                            selectedClass: "bg-emerald-500/45 border-amber-400 text-white",
                          })
                        )}

                    {track.kind === "sfx" &&
                      sfxEvents.map((ev) => {
                        const left = (ev.time / safeDuration) * 100;
                        const isSelected = selection?.type === "sfx" && selection.id === ev.id;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            dir="rtl"
                            onClick={() => onSelect({ type: "sfx", id: ev.id })}
                            style={{ left: `${left}%` }}
                            className={`absolute top-1 bottom-1 -translate-x-1 rounded px-2 text-[10px] font-semibold whitespace-nowrap border cursor-pointer flex items-center gap-1 ${
                              isSelected
                                ? "bg-amber-500 text-[#0B0D11] border-amber-300"
                                : "bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30"
                            }`}
                          >
                            <span>{ev.label}</span>
                          </button>
                        );
                      })}
                  </div>
                );
              })}

              {/* Upgraded ergonomic amber playhead with interactive scrub handle & floating timecode */}
              <div
                data-testid="timeline-playhead"
                style={{ left: `${playheadPct}%` }}
                className="absolute top-0 bottom-0 w-[2px] bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.6)] pointer-events-none z-20"
              >
                <div
                  onPointerDown={handleRulerPointerDown}
                  onPointerMove={handleRulerPointerMove}
                  onPointerUp={handleRulerPointerUp}
                  title={`زمان فعلی: ${formatTimecode(currentTime)}`}
                  className="pointer-events-auto cursor-ew-resize touch-none relative w-[2px] h-8"
                >
                  <div
                    className={`absolute top-[1px] px-1.5 py-0.5 rounded bg-amber-500 text-[#0B0D11] text-[9px] font-extrabold font-mono-num shadow-md leading-none whitespace-nowrap border border-amber-200/70 ${
                      playheadPct < 6
                        ? "left-0 translate-x-0"
                        : playheadPct > 94
                        ? "right-0 translate-x-0"
                        : "left-1/2 -translate-x-1/2"
                    }`}
                  >
                    {formatTimecode(currentTime)}
                  </div>
                  <div
                    className={`absolute top-[16px] w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] border-t-amber-500 ${
                      playheadPct < 1 ? "left-0" : "left-1/2 -translate-x-1/2"
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
