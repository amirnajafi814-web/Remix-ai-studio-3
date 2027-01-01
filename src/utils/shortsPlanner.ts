import type {
  EditorState,
  MemeEvent,
  OverlayAnimationId,
  SfxEvent,
  ShortsCandidate,
  ShortsStyleId,
  TextOverlay,
  TransitionClip,
  TransitionId,
  VideoSegment,
} from "../types/editor";
import { createSpeedRampFromPreset } from "./speedRamp";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function normalizeShortsCandidate(
  raw: Partial<ShortsCandidate>,
  videoDuration: number,
  index: number,
  minDurationSec = 15,
  maxDurationSec = 60
): ShortsCandidate {
  const safeDur = Math.max(5, videoDuration);
  const lo = Math.max(5, Math.min(minDurationSec, safeDur));
  const hi = Math.max(lo, Math.min(maxDurationSec, safeDur));

  const startRaw = Number(raw.start);
  const endRaw = Number(raw.end);
  let start = Number.isFinite(startRaw) ? clamp(startRaw, 0, Math.max(0, safeDur - lo)) : 0;
  let end = Number.isFinite(endRaw) ? clamp(endRaw, start + lo, safeDur) : Math.min(safeDur, start + Math.min(45, hi));

  if (end - start > hi) {
    end = start + hi;
  }
  if (end - start < lo) {
    start = Math.max(0, end - lo);
  }

  const allowedStyles: ShortsStyleId[] = [
    "funny",
    "exciting",
    "reaction",
    "twist",
    "dialogue",
    "fast_viral",
  ];
  const style: ShortsStyleId = allowedStyles.includes(raw.style as ShortsStyleId)
    ? (raw.style as ShortsStyleId)
    : allowedStyles[index % allowedStyles.length];

  const cuts = Array.isArray(raw.cuts) && raw.cuts.length > 0
    ? raw.cuts
        .map((c) => {
          const cs = clamp(Number(c.start) || start, start, end);
          const ce = clamp(Number(c.end) || end, cs + 0.5, end);
          if (ce - cs < 0.4) return null;
          return {
            start: Number(cs.toFixed(2)),
            end: Number(ce.toFixed(2)),
            label: typeof c.label === "string" ? c.label.slice(0, 80) : undefined,
            speed: clamp(Number(c.speed) || 1, 0.5, 2.5),
            speedRampPreset: c.speedRampPreset,
            effect: c.effect,
            zoomLevel: clamp(Number(c.zoomLevel) || 1, 1, 1.8),
            freezeFrame: Boolean(c.freezeFrame),
            cameraMode: c.cameraMode,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    : [{ start: Number(start.toFixed(2)), end: Number(end.toFixed(2)), speed: 1, zoomLevel: 1.05 }];

  const totalDur = Number((end - start).toFixed(2));

  const captions = Array.isArray(raw.captions)
    ? raw.captions
        .slice(0, 12)
        .map((cap) => ({
          timeOffset: clamp(Number(cap.timeOffset) || 0, 0, Math.max(0, totalDur - 0.5)),
          duration: clamp(Number(cap.duration) || 2.2, 0.6, 8),
          text: String(cap.text || "").trim().slice(0, 90),
          style: cap.style || "bold_pop",
          customColor:
            typeof cap.customColor === "string" && /^#[0-9a-fA-F]{6}$/.test(cap.customColor.trim())
              ? cap.customColor.trim()
              : undefined,
          fontFamily:
            typeof cap.fontFamily === "string" && cap.fontFamily.trim()
              ? cap.fontFamily.trim().slice(0, 60)
              : undefined,
          scale: Number.isFinite(Number(cap.scale))
            ? Number(clamp(Number(cap.scale), 0.7, 1.8).toFixed(2))
            : undefined,
          animIn: cap.animIn,
          animOut: cap.animOut,
        }))
        .filter((c) => c.text.length > 0)
    : [];

  const memes = Array.isArray(raw.memes)
    ? raw.memes
        .slice(0, 8)
        .map((m) => ({
          timeOffset: clamp(Number(m.timeOffset) || 0, 0, Math.max(0, totalDur - 0.5)),
          duration: clamp(Number(m.duration) || 1.6, 0.5, 5),
          memeId: m.memeId || "sh_fa_stop",
          caption: String(m.caption || "").trim().slice(0, 60),
        }))
    : [];

  const sfx = Array.isArray(raw.sfx)
    ? raw.sfx
        .slice(0, 10)
        .map((s) => ({
          timeOffset: clamp(Number(s.timeOffset) || 0, 0, Math.max(0, totalDur - 0.2)),
          sfxId: s.sfxId || "pop",
          label: String(s.label || "افکت").slice(0, 50),
          volume: clamp(Number(s.volume) || 0.75, 0.1, 1.2),
        }))
    : [];

  const transitions = Array.isArray(raw.transitions)
    ? raw.transitions
        .slice(0, 8)
        .map((tr) => ({
          timeOffset: clamp(Number(tr.timeOffset) || 0, 0, Math.max(0, totalDur - 0.25)),
          transition: (tr.transition || "zoom_punch") as TransitionId,
          label: typeof tr.label === "string" ? tr.label.slice(0, 40) : undefined,
        }))
    : undefined;

  return {
    id: raw.id && /^[a-zA-Z0-9_-]+$/.test(raw.id) ? raw.id : `short_${index + 1}_${Math.round(start)}`,
    title: String(raw.title || `شورت شماره ${index + 1}`).trim().slice(0, 90),
    hookLine: String(raw.hookLine || "").trim().slice(0, 120),
    style,
    reason: String(raw.reason || "لحظه پربازده پیشنهادی").trim().slice(0, 200),
    start: Number(start.toFixed(2)),
    end: Number(end.toFixed(2)),
    targetDuration: totalDur,
    cropFocusX: clamp(Number.isFinite(Number(raw.cropFocusX)) ? Number(raw.cropFocusX) : 0.5, 0.1, 0.9),
    cropFocusY: clamp(Number.isFinite(Number(raw.cropFocusY)) ? Number(raw.cropFocusY) : 0.45, 0.1, 0.9),
    musicMood: String(raw.musicMood || "پرانرژی و کوتاه").slice(0, 80),
    estimatedScore: clamp(Math.round(Number(raw.estimatedScore) || 74), 20, 98),
    status: raw.status === "approved" || raw.status === "rejected" ? raw.status : "pending",
    cuts,
    captions,
    memes,
    sfx,
    ...(transitions && transitions.length > 0 ? { transitions } : {}),
  };
}

export function trimShortsCandidate(
  candidate: ShortsCandidate,
  newStart: number,
  newEnd: number,
  videoDuration: number
): ShortsCandidate {
  const safeStart = clamp(newStart, 0, Math.max(0, videoDuration - 3));
  const safeEnd = clamp(newEnd, safeStart + 3, videoDuration);
  const dur = Number((safeEnd - safeStart).toFixed(2));
  const updatedCuts =
    candidate.cuts.length === 1
      ? [{ ...candidate.cuts[0], start: Number(safeStart.toFixed(2)), end: Number(safeEnd.toFixed(2)) }]
      : candidate.cuts
          .map((c) => ({
            ...c,
            start: clamp(c.start, safeStart, safeEnd),
            end: clamp(c.end, safeStart, safeEnd),
          }))
          .filter((c) => c.end - c.start >= 0.4);

  return {
    ...candidate,
    start: Number(safeStart.toFixed(2)),
    end: Number(safeEnd.toFixed(2)),
    targetDuration: dur,
    cuts: updatedCuts.length > 0 ? updatedCuts : [{ start: Number(safeStart.toFixed(2)), end: Number(safeEnd.toFixed(2)), speed: 1 }],
  };
}

/**
 * Converts a ShortsCandidate into a fully editable EditorState payload so all
 * layers (segments, captions, memes, SFX) can be tweaked on the main Remix Studio timeline.
 */
export function buildEditorStateFromShort(
  candidate: ShortsCandidate,
  baseState?: Pick<EditorState, "tracks">
): EditorState {
  const effectiveCuts =
    candidate.cuts.length > 0
      ? candidate.cuts
      : [{ start: candidate.start, end: candidate.end, speed: 1, zoomLevel: 1.05 }];

  const segments: VideoSegment[] = effectiveCuts.map((cut, i) => ({
    id: `sh_seg_${candidate.id}_${i + 1}`,
    label: cut.label || `${candidate.title} (${i + 1})`,
    category: candidate.style === "funny" ? "laugh" : candidate.style === "reaction" ? "reaction" : "climax",
    start: Number(cut.start.toFixed(2)),
    end: Number(cut.end.toFixed(2)),
    keep: true,
    speed: cut.speed ?? 1,
    speedRamp:
      cut.speedRampPreset &&
      cut.speedRampPreset !== "none" &&
      cut.speedRampPreset !== "custom"
        ? createSpeedRampFromPreset(cut.speedRampPreset)
        : undefined,
    filter: "vibrant",
    effect: cut.effect ?? (i === 0 ? "punch_in" : "none"),
    effectIntensity: 0.85,
    transition: i === 0 ? "cut" : "zoom",
    transitionDuration: 0.25,
    zoomLevel: cut.zoomLevel ?? 1.08,
    freezeFrame: cut.freezeFrame,
    cameraMode: cut.cameraMode ?? "pip",
    order: i,
  }));

  const textOverlays: TextOverlay[] = [];
  if (candidate.hookLine) {
    textOverlays.push({
      id: `sh_hook_${candidate.id}`,
      start: 0,
      end: Math.min(2.8, Math.max(1.2, candidate.targetDuration * 0.25)),
      text: candidate.hookLine,
      style: "bold_pop",
      x: 0.5,
      y: 0.16,
      scale: 1.08,
      customColor: "#FBBF24",
      animIn: "pop",
      animOut: "fade",
    });
  }
  candidate.captions.forEach((cap, idx) => {
    textOverlays.push({
      id: `sh_cap_${candidate.id}_${idx + 1}`,
      start: Number(cap.timeOffset.toFixed(2)),
      end: Number(Math.min(candidate.targetDuration, cap.timeOffset + cap.duration).toFixed(2)),
      text: cap.text,
      style: cap.style || "subtitle",
      x: 0.5,
      y: idx % 2 === 0 ? 0.78 : 0.24,
      scale: cap.scale ?? 1.04,
      customColor: cap.customColor,
      fontFamily: cap.fontFamily,
      animIn: (cap.animIn || "elastic_pop") as OverlayAnimationId,
      animOut: (cap.animOut || "fade") as OverlayAnimationId,
    });
  });

  const memeEvents: MemeEvent[] = candidate.memes.map((m, idx) => ({
    id: `sh_meme_${candidate.id}_${idx + 1}`,
    start: Number(m.timeOffset.toFixed(2)),
    end: Number(Math.min(candidate.targetDuration, m.timeOffset + m.duration).toFixed(2)),
    memeId: m.memeId,
    caption: m.caption,
    x: 0.5,
    y: 0.34,
    scale: 0.9,
    animation: "pop",
  }));

  const sfxEvents: SfxEvent[] = candidate.sfx.map((s, idx) => ({
    id: `sh_sfx_${candidate.id}_${idx + 1}`,
    time: Number(s.timeOffset.toFixed(2)),
    sfxId: s.sfxId,
    volume: s.volume ?? 0.75,
    label: s.label,
  }));

  const transitionClips: TransitionClip[] = (candidate.transitions || []).map((tr, idx) => ({
    id: `sh_tr_${candidate.id}_${idx + 1}`,
    trackId: "track_transition",
    transition: tr.transition,
    label: tr.label || tr.transition,
    start: Number(tr.timeOffset.toFixed(2)),
    end: Number(Math.min(candidate.targetDuration, tr.timeOffset + 0.45).toFixed(2)),
  }));

  return {
    segments,
    textOverlays,
    memeEvents,
    sfxEvents,
    audioClips: [],
    tracks: baseState?.tracks,
    videoOverlayClips: [],
    animatedOverlays: [],
    fxClips: [],
    transitionClips,
    aevfxClips: [],
  };
}

export function getShortsStyleLabel(style: ShortsStyleId): string {
  switch (style) {
    case "funny":
      return "خنده‌دار و طنز";
    case "exciting":
      return "هیجانی و اوج";
    case "reaction":
      return "بهترین واکنش";
    case "twist":
      return "غیرمنتظره";
    case "dialogue":
      return "دیالوگ طلایی";
    case "fast_viral":
      return "ریتم سریع وایرال";
  }
}
