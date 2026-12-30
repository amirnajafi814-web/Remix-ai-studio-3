import type {
  AnimatedOverlayClip,
  AudioClip,
  EditorState,
  FxLayerClip,
  MemeEvent,
  OverlayVideoClip,
  ProxyQuality,
  ProxyResolution,
  ProxySettings,
  SfxEvent,
  TextOverlay,
  TimelineTrackConfig,
  TimelineTrackKind,
  TransitionClip,
} from "../types/editor";

export const DEFAULT_PROXY_SETTINGS: ProxySettings = {
  enabled: true,
  autoGenerateForLarge: false,
  resolution: "480p",
  quality: "balanced",
  largeThresholdMB: 500,
};

export const DEFAULT_TRACK_IDS = {
  video: "track-video-main",
  broll: "track-broll-1",
  facecam: "track-facecam",
  fx: "track-fx-1",
  transition: "track-transition-1",
  overlay: "track-overlay-1",
  image: "track-image-1",
  text: "track-text-1",
  audioMain: "track-audio-main",
  audioMusic: "track-audio-music",
  sfx: "track-sfx-1",
} as const;

export function createDefaultTracks(): TimelineTrackConfig[] {
  return [
    {
      id: DEFAULT_TRACK_IDS.video,
      kind: "video",
      label: "ویدیو اصلی",
      order: 10,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.fx,
      kind: "fx",
      label: "افکت بصری",
      order: 20,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.transition,
      kind: "transition",
      label: "ترنزیشن",
      order: 30,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.broll,
      kind: "broll",
      label: "ویدیو ۲ / B-roll",
      order: 40,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 0.8,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.facecam,
      kind: "facecam",
      label: "فیس‌کم",
      order: 50,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.overlay,
      kind: "overlay",
      label: "پوشش متحرک",
      order: 60,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.image,
      kind: "image",
      label: "میم / استیکر",
      order: 70,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.text,
      kind: "text",
      label: "زیرنویس / متن",
      order: 80,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.audioMain,
      kind: "audio",
      label: "صدا ۱ (اصلی)",
      order: 90,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.audioMusic,
      kind: "audio",
      label: "صدا ۲ (موسیقی)",
      order: 100,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 0.8,
      opacity: 1,
    },
    {
      id: DEFAULT_TRACK_IDS.sfx,
      kind: "sfx",
      label: "افکت صدا",
      order: 110,
      visible: true,
      locked: false,
      muted: false,
      solo: false,
      volume: 1,
      opacity: 1,
    },
  ];
}

export function ensureTracks(tracks?: TimelineTrackConfig[]): TimelineTrackConfig[] {
  const defaults = createDefaultTracks();
  if (!tracks || tracks.length === 0) return defaults;
  const existingById = new Map(tracks.map((t) => [t.id, t]));
  const merged: TimelineTrackConfig[] = [...tracks];
  for (const def of defaults) {
    if (!existingById.has(def.id)) {
      merged.push(def);
    }
  }
  return merged.sort((a, b) => a.order - b.order);
}

export function getTrackById(
  tracks: TimelineTrackConfig[] | undefined,
  id?: string
): TimelineTrackConfig | undefined {
  if (!id) return undefined;
  return ensureTracks(tracks).find((t) => t.id === id);
}

export function getTrackByKind(
  tracks: TimelineTrackConfig[] | undefined,
  kind: TimelineTrackKind
): TimelineTrackConfig | undefined {
  return ensureTracks(tracks).find((t) => t.kind === kind);
}

export function isTrackLocked(
  tracks: TimelineTrackConfig[] | undefined,
  trackId?: string
): boolean {
  if (!trackId) return false;
  return Boolean(getTrackById(tracks, trackId)?.locked);
}

export function isVisualTrackVisible(
  tracks: TimelineTrackConfig[] | undefined,
  trackId?: string,
  fallbackKind?: TimelineTrackKind
): { visible: boolean; opacity: number } {
  const list = ensureTracks(tracks);
  const track =
    (trackId ? list.find((t) => t.id === trackId) : undefined) ||
    (fallbackKind ? list.find((t) => t.kind === fallbackKind) : undefined);
  if (!track) return { visible: true, opacity: 1 };
  return {
    visible: track.visible !== false,
    opacity: Math.max(0, Math.min(1, track.opacity ?? 1)),
  };
}

const AUDIO_CAPABLE_KINDS: ReadonlySet<TimelineTrackKind> = new Set([
  "audio",
  "facecam",
  "broll",
  "sfx",
  "video",
]);

/**
 * Exact Mute + Solo audio routing:
 * - If ANY audio-capable track has solo=true, ONLY soloed non-muted tracks are audible.
 * - Otherwise every non-muted track is audible.
 */
export function getAudioTrackGain(
  tracks: TimelineTrackConfig[] | undefined,
  trackId?: string,
  fallbackKind: TimelineTrackKind = "audio"
): number {
  const list = ensureTracks(tracks);
  const audioTracks = list.filter((t) => AUDIO_CAPABLE_KINDS.has(t.kind));
  const anySolo = audioTracks.some((t) => t.solo);
  const track =
    (trackId ? list.find((t) => t.id === trackId) : undefined) ||
    list.find((t) => t.kind === fallbackKind);
  if (!track) return anySolo ? 0 : 1;
  if (track.muted) return 0;
  if (anySolo && !track.solo) return 0;
  return Math.max(0, Math.min(1.5, track.volume ?? 1));
}

export function isAudioTrackAudible(
  tracks: TimelineTrackConfig[] | undefined,
  trackId?: string,
  fallbackKind: TimelineTrackKind = "audio"
): boolean {
  return getAudioTrackGain(tracks, trackId, fallbackKind) > 0.001;
}

export function getVisualLayerOrder(tracks?: TimelineTrackConfig[]): TimelineTrackConfig[] {
  const visualKinds: ReadonlySet<TimelineTrackKind> = new Set([
    "video",
    "fx",
    "transition",
    "broll",
    "facecam",
    "overlay",
    "image",
    "text",
  ]);
  return ensureTracks(tracks)
    .filter((t) => visualKinds.has(t.kind))
    .sort((a, b) => a.order - b.order);
}

/**
 * Reorders a track relative to sibling tracks in the same group (visual vs audio).
 * "up" moves a visual layer closer to the top (higher order, rendered on top).
 * "down" moves a visual layer closer to the back (lower order).
 */
export function reorderTracks(
  tracks: TimelineTrackConfig[],
  trackId: string,
  direction: "up" | "down"
): TimelineTrackConfig[] {
  const sorted = ensureTracks(tracks);
  const idx = sorted.findIndex((t) => t.id === trackId);
  if (idx < 0) return sorted;

  const isVisual = (t: TimelineTrackConfig) => t.kind !== "audio" && t.kind !== "sfx";
  const groupIsVisual = isVisual(sorted[idx]);
  const siblingIndices: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (isVisual(sorted[i]) === groupIsVisual) siblingIndices.push(i);
  }
  const pos = siblingIndices.indexOf(idx);
  const swapPos = direction === "up" ? pos + 1 : pos - 1;
  if (swapPos < 0 || swapPos >= siblingIndices.length) return sorted;

  const targetIdx = siblingIndices[swapPos];
  const next = sorted.map((t) => ({ ...t }));
  const orderA = next[idx].order;
  next[idx].order = next[targetIdx].order;
  next[targetIdx].order = orderA;
  return next.sort((a, b) => a.order - b.order);
}

export function clampRange(
  start: number,
  end: number,
  minDur: number,
  maxDur: number
): { start: number; end: number } {
  const safeMax = Math.max(minDur, Number.isFinite(maxDur) ? maxDur : minDur);
  let s = Math.max(0, Math.min(safeMax - minDur, Number(start.toFixed(2))));
  let e = Math.max(s + minDur, Math.min(safeMax, Number(end.toFixed(2))));
  if (e - s < minDur) {
    s = Math.max(0, safeMax - minDur);
    e = safeMax;
  }
  return { start: Number(s.toFixed(2)), end: Number(e.toFixed(2)) };
}

export function moveRange(
  start: number,
  end: number,
  deltaSec: number,
  maxDur: number,
  minDur = 0.25
): { start: number; end: number } {
  const len = Math.max(minDur, end - start);
  const nextStart = Math.max(0, Math.min(Math.max(0, maxDur - len), start + deltaSec));
  return {
    start: Number(nextStart.toFixed(2)),
    end: Number(Math.min(maxDur, nextStart + len).toFixed(2)),
  };
}

export function resizeRange(
  start: number,
  end: number,
  edge: "start" | "end",
  deltaSec: number,
  maxDur: number,
  minDur = 0.3
): { start: number; end: number } {
  if (edge === "start") {
    const nextStart = Math.max(0, Math.min(end - minDur, start + deltaSec));
    return { start: Number(nextStart.toFixed(2)), end: Number(end.toFixed(2)) };
  }
  const nextEnd = Math.max(start + minDur, Math.min(maxDur, end + deltaSec));
  return { start: Number(start.toFixed(2)), end: Number(nextEnd.toFixed(2)) };
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function splitAudioClipAt(
  clips: AudioClip[],
  clipId: string,
  splitTime: number
): AudioClip[] {
  const next: AudioClip[] = [];
  for (const clip of clips) {
    if (clip.id !== clipId) {
      next.push(clip);
      continue;
    }
    const end = clip.start + clip.duration;
    if (splitTime <= clip.start + 0.2 || splitTime >= end - 0.2) {
      next.push(clip);
      continue;
    }
    const firstDur = Number((splitTime - clip.start).toFixed(2));
    const secondDur = Number((end - splitTime).toFixed(2));
    next.push({ ...clip, duration: firstDur });
    next.push({
      ...clip,
      id: makeId("aud"),
      name: `${clip.name} (۲)`,
      start: Number(splitTime.toFixed(2)),
      duration: secondDur,
      trimStart: Number((clip.trimStart + firstDur).toFixed(2)),
    });
  }
  return next;
}

export function splitRangeClipAt<T extends { id: string; start: number; end: number; label?: string; name?: string; trimStart?: number }>(
  clips: T[],
  clipId: string,
  splitTime: number,
  prefix: string
): T[] {
  const next: T[] = [];
  for (const clip of clips) {
    if (clip.id !== clipId) {
      next.push(clip);
      continue;
    }
    if (splitTime <= clip.start + 0.2 || splitTime >= clip.end - 0.2) {
      next.push(clip);
      continue;
    }
    const t = Number(splitTime.toFixed(2));
    const firstLen = Number((t - clip.start).toFixed(2));
    next.push({ ...clip, end: t });
    const second: T = {
      ...clip,
      id: makeId(prefix),
      start: t,
    };
    if (typeof clip.label === "string") {
      second.label = `${clip.label} (۲)`;
    }
    if (typeof clip.name === "string") {
      second.name = `${clip.name} (۲)`;
    }
    if (typeof clip.trimStart === "number") {
      second.trimStart = Number((clip.trimStart + firstLen).toFixed(2));
    }
    next.push(second);
  }
  return next;
}

export function getActiveFxClips(
  fxClips: FxLayerClip[] | undefined,
  time: number,
  tracks?: TimelineTrackConfig[]
): FxLayerClip[] {
  if (!fxClips || fxClips.length === 0) return [];
  return fxClips.filter((c) => {
    if (time < c.start || time > c.end) return false;
    return isVisualTrackVisible(tracks, c.trackId, "fx").visible;
  });
}

export function getActiveTransitionClip(
  transitionClips: TransitionClip[] | undefined,
  time: number,
  tracks?: TimelineTrackConfig[]
): TransitionClip | null {
  if (!transitionClips || transitionClips.length === 0) return null;
  for (const c of transitionClips) {
    if (time >= c.start && time <= c.end) {
      if (isVisualTrackVisible(tracks, c.trackId, "transition").visible) return c;
    }
  }
  return null;
}

export function getActiveAnimatedOverlays(
  overlays: AnimatedOverlayClip[] | undefined,
  time: number,
  tracks?: TimelineTrackConfig[]
): AnimatedOverlayClip[] {
  if (!overlays || overlays.length === 0) return [];
  return overlays.filter((c) => {
    if (time < c.start || time > c.end) return false;
    return isVisualTrackVisible(tracks, c.trackId, "overlay").visible;
  });
}

export function getActiveBrollClips(
  clips: OverlayVideoClip[] | undefined,
  time: number,
  tracks?: TimelineTrackConfig[]
): OverlayVideoClip[] {
  if (!clips || clips.length === 0) return [];
  return clips.filter((c) => {
    if (time < c.start || time > c.end) return false;
    return isVisualTrackVisible(tracks, c.trackId, "broll").visible;
  });
}

export function getActiveAudioClips(
  clips: AudioClip[] | undefined,
  time: number,
  tracks?: TimelineTrackConfig[]
): Array<{ clip: AudioClip; effectiveGain: number }> {
  if (!clips || clips.length === 0) return [];
  const results: Array<{ clip: AudioClip; effectiveGain: number }> = [];
  for (const c of clips) {
    if (c.muted || time < c.start || time > c.start + c.duration) continue;
    const trackGain = getAudioTrackGain(tracks, c.trackId || DEFAULT_TRACK_IDS.audioMusic, "audio");
    if (trackGain <= 0.001) continue;
    let fadeGain = 1;
    const localT = time - c.start;
    const remaining = c.duration - localT;
    if (c.fadeIn && c.fadeIn > 0.05 && localT < c.fadeIn) {
      fadeGain = Math.min(fadeGain, localT / c.fadeIn);
    }
    if (c.fadeOut && c.fadeOut > 0.05 && remaining < c.fadeOut) {
      fadeGain = Math.min(fadeGain, Math.max(0, remaining / c.fadeOut));
    }
    results.push({
      clip: c,
      effectiveGain: Math.max(0, Math.min(1.5, (c.volume ?? 1) * trackGain * fadeGain)),
    });
  }
  return results;
}

export function deleteClipFromEditorState(
  state: EditorState,
  target: { type: string; id: string }
): EditorState {
  switch (target.type) {
    case "sfx":
      return { ...state, sfxEvents: state.sfxEvents.filter((e: SfxEvent) => e.id !== target.id) };
    case "meme":
      return { ...state, memeEvents: state.memeEvents.filter((m: MemeEvent) => m.id !== target.id) };
    case "text":
      return { ...state, textOverlays: state.textOverlays.filter((t: TextOverlay) => t.id !== target.id) };
    case "audio":
      return { ...state, audioClips: (state.audioClips || []).filter((a) => a.id !== target.id) };
    case "broll":
      return {
        ...state,
        videoOverlayClips: (state.videoOverlayClips || []).filter((b) => b.id !== target.id),
      };
    case "overlay":
      return {
        ...state,
        animatedOverlays: (state.animatedOverlays || []).filter((o) => o.id !== target.id),
      };
    case "fx":
      return { ...state, fxClips: (state.fxClips || []).filter((f) => f.id !== target.id) };
    case "transition":
      return {
        ...state,
        transitionClips: (state.transitionClips || []).filter((t) => t.id !== target.id),
      };
    default:
      return state;
  }
}

export function getProxyDimensions(
  resolution: ProxyResolution,
  sourceWidth = 1280,
  sourceHeight = 720
): { width: number; height: number } {
  const targetH =
    resolution === "360p"
      ? 360
      : resolution === "480p"
      ? 480
      : resolution === "540p"
      ? 540
      : resolution === "720p"
      ? 720
      : 1080;
  const aspect =
    sourceWidth > 0 && sourceHeight > 0 ? sourceWidth / sourceHeight : 16 / 9;
  const makeEven = (n: number) => {
    const r = Math.max(2, Math.round(n));
    return r % 2 === 0 ? r : r + 1;
  };
  if (aspect >= 1) {
    const h = makeEven(Math.min(targetH, sourceHeight > 0 ? sourceHeight : targetH));
    return { width: makeEven(h * aspect), height: h };
  }
  const w = makeEven(Math.min(targetH, sourceWidth > 0 ? sourceWidth : targetH));
  return { width: w, height: makeEven(w / aspect) };
}

export function getProxyBitrate(
  resolution: ProxyResolution,
  quality: ProxyQuality
): number {
  const base =
    resolution === "360p"
      ? 650_000
      : resolution === "480p"
      ? 1_100_000
      : resolution === "540p"
      ? 1_550_000
      : resolution === "720p"
      ? 2_300_000
      : 4_500_000;
  const mult = quality === "fast" ? 0.7 : quality === "sharp" ? 1.35 : 1;
  return Math.round((base * mult) / 50_000) * 50_000;
}

export function estimateProxySizeBytes(
  durationSec: number,
  resolution: ProxyResolution,
  quality: ProxyQuality
): number {
  const safeDur = Math.max(1, Number.isFinite(durationSec) ? durationSec : 1);
  const videoBps = getProxyBitrate(resolution, quality);
  const audioBps = 96_000;
  return Math.round(((videoBps + audioBps) / 8) * safeDur * 1.05);
}

export function shouldRecommendProxy(
  sizeBytes: number,
  width = 0,
  height = 0,
  durationSec = 0,
  thresholdMB = 500,
  isAndroid = false
): boolean {
  const mb = sizeBytes / (1024 * 1024);
  if (mb >= thresholdMB) return true;
  if (isAndroid && (mb >= 180 || width >= 1920 || height >= 1920 || durationSec >= 900)) {
    return true;
  }
  if (Math.max(width, height) >= 7000) return true;
  return width >= 2560 || height >= 1440 || durationSec >= 1800;
}

export interface MemoryHealthSnapshot {
  deviceMemoryGB: number | null;
  jsHeapUsedMB: number | null;
  jsHeapLimitMB: number | null;
  heapUsagePct: number | null;
  isAndroid: boolean;
  level: "good" | "caution" | "high";
  recommendedMaxDecoders: number;
  note: string;
}

export function getMemoryHealthSnapshot(): MemoryHealthSnapshot {
  const nav = typeof navigator !== "undefined" ? (navigator as unknown as {
    deviceMemory?: number;
    userAgent?: string;
  }) : undefined;
  const isAndroid = Boolean(nav?.userAgent && /Android/i.test(nav.userAgent));
  const deviceMemoryGB =
    typeof nav?.deviceMemory === "number" ? nav.deviceMemory : null;

  const perf = typeof performance !== "undefined" ? (performance as unknown as {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  }) : undefined;
  const used = perf?.memory?.usedJSHeapSize;
  const limit = perf?.memory?.jsHeapSizeLimit;

  const jsHeapUsedMB = typeof used === "number" ? Math.round(used / (1024 * 1024)) : null;
  const jsHeapLimitMB = typeof limit === "number" ? Math.round(limit / (1024 * 1024)) : null;
  const heapUsagePct =
    jsHeapUsedMB !== null && jsHeapLimitMB && jsHeapLimitMB > 0
      ? Math.round((jsHeapUsedMB / jsHeapLimitMB) * 100)
      : null;

  let level: "good" | "caution" | "high" = "good";
  if ((heapUsagePct !== null && heapUsagePct >= 75) || (deviceMemoryGB !== null && deviceMemoryGB <= 4)) {
    level = "high";
  } else if (
    (heapUsagePct !== null && heapUsagePct >= 52) ||
    (isAndroid && (deviceMemoryGB === null || deviceMemoryGB <= 8))
  ) {
    level = "caution";
  }

  const recommendedMaxDecoders = isAndroid || (deviceMemoryGB !== null && deviceMemoryGB <= 8) ? 2 : 4;
  const note =
    level === "high"
      ? "فشار حافظه بالاست — حالت سبک و پیش‌نمایش پروکسی توصیه می‌شود."
      : level === "caution"
      ? "مناسب برای گوشی‌های ۸ گیگ رم: بارگذاری تنبل کلیپ‌ها و پیش‌نمایش پروکسی فعال است."
      : "حافظه در وضعیت پایدار است.";

  return {
    deviceMemoryGB,
    jsHeapUsedMB,
    jsHeapLimitMB,
    heapUsagePct,
    isAndroid,
    level,
    recommendedMaxDecoders,
    note,
  };
}
