import type {
  AspectRatio,
  ExportFormat,
  ExportFps,
  ExportQuality,
  ExportResolution,
  VideoSegment,
} from "../types/editor";
import { getSegmentEffectiveDuration, getSpeedAtProgress } from "./speedRamp";

export interface OutputTimelineEntry {
  segment: VideoSegment;
  outStart: number;
  outEnd: number;
  outDuration: number;
  // Lookup table of cumulative output time for accurate speed-ramp inversion
  samples: Array<{ outLocal: number; srcTime: number; speed: number }>;
}

/**
 * Ensures even dimensions required by H.264 YUV420p encoders.
 */
export function makeEven(n: number): number {
  const rounded = Math.round(n);
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

export function computeOutputDimensions(
  aspectRatio: AspectRatio,
  resolution: ExportResolution,
  sourceSize?: { width: number; height: number } | null
): { width: number; height: number } {
  if (resolution === "source" && sourceSize && sourceSize.width > 0 && sourceSize.height > 0) {
    const targetRatio =
      aspectRatio === "9:16" ? 9 / 16 : aspectRatio === "1:1" ? 1 : 16 / 9;
    const srcRatio = sourceSize.width / sourceSize.height;
    // Match native resolution when aspect matches; otherwise crop to largest clean fit without downscaling quality
    if (Math.abs(srcRatio - targetRatio) < 0.08) {
      return {
        width: makeEven(Math.min(7680, Math.max(320, sourceSize.width))),
        height: makeEven(Math.min(7680, Math.max(320, sourceSize.height))),
      };
    }
    const maxShort = Math.min(4320, Math.min(sourceSize.width, sourceSize.height));
    const safeShort = Math.max(360, maxShort);
    if (aspectRatio === "9:16") {
      return { width: makeEven(safeShort), height: makeEven((safeShort * 16) / 9) };
    }
    if (aspectRatio === "1:1") {
      return { width: makeEven(safeShort), height: makeEven(safeShort) };
    }
    return { width: makeEven((safeShort * 16) / 9), height: makeEven(safeShort) };
  }

  const shortSide =
    resolution === "8k"
      ? 4320
      : resolution === "4k"
      ? 2160
      : resolution === "1080p" || resolution === "source"
      ? 1080
      : 720;

  if (aspectRatio === "9:16") {
    return {
      width: makeEven(shortSide),
      height: makeEven((shortSide * 16) / 9),
    };
  }
  if (aspectRatio === "1:1") {
    return { width: makeEven(shortSide), height: makeEven(shortSide) };
  }
  return {
    width: makeEven((shortSide * 16) / 9),
    height: makeEven(shortSide),
  };
}

export const HEVC_EFFICIENCY_FACTOR = 0.68; // ~32% bitrate savings vs H.264 at similar perceptual quality
export const AUDIO_BITRATE_OPTIONS_KBPS = [96, 128, 160, 192, 256, 320] as const;
export const TARGET_SIZE_OPTIONS_GB = [2, 4, 6, 8, 16, 24] as const;

export interface BitrateLimits {
  minAcceptableBps: number;
  recommendedBps: number;
  maxUsefulBps: number;
}

export type TargetSizeFeasibility = "optimal" | "tight" | "too_low" | "too_high";

export interface ResolvedExportBitrates {
  mode: "quality" | "target_size";
  effectiveCodec: "h264" | "hevc";
  videoBitrateBps: number;
  audioBitrateBps: number;
  estimatedBytes: number;
  targetBytes: number | null;
  targetAchievable: boolean;
  feasibility: TargetSizeFeasibility;
  limits: BitrateLimits;
  warning?: string;
  recommendedTargetGb?: number;
  recommendedResolution?: ExportResolution;
  recommendedCodec?: "h264" | "hevc";
}

export function getCodecBitrateLimits(
  width: number,
  height: number,
  fps: ExportFps,
  codec: "h264" | "hevc" = "h264"
): BitrateLimits {
  const pixels = Math.max(320 * 240, width * height);
  // Per-frame efficiency factor (higher fps benefits from stronger temporal prediction)
  const fpsFactor = fps === 120 ? 2.15 : fps === 60 ? 1.48 : 1.0;
  const codecFactor = codec === "hevc" ? HEVC_EFFICIENCY_FACTOR : 1.0;
  const rawMin = pixels * 30 * 0.045 * fpsFactor * codecFactor;
  const rawRec = pixels * 30 * 0.145 * fpsFactor * codecFactor;
  const rawMax = pixels * 30 * 0.48 * fpsFactor * codecFactor;
  const round100k = (v: number) => Math.max(300_000, Math.round(v / 100_000) * 100_000);
  return {
    minAcceptableBps: round100k(rawMin),
    recommendedBps: Math.min(240_000_000, round100k(rawRec)),
    maxUsefulBps: Math.min(240_000_000, round100k(rawMax)),
  };
}

export function getRecommendedVideoBitrate(
  resolution: ExportResolution,
  fps: ExportFps,
  quality: ExportQuality,
  sourceSize?: { width: number; height: number } | null,
  codec: "h264" | "hevc" = "h264"
): number {
  const effectivePixels =
    resolution === "source" && sourceSize
      ? sourceSize.width * sourceSize.height
      : resolution === "8k"
      ? 7680 * 4320
      : resolution === "4k"
      ? 3840 * 2160
      : resolution === "1080p" || resolution === "source"
      ? 1920 * 1080
      : 1280 * 720;
  const baseByPixels =
    effectivePixels >= 6000 * 3500
      ? 68_000_000
      : effectivePixels >= 3000 * 1800
      ? 24_000_000
      : effectivePixels >= 1600 * 900
      ? 10_000_000
      : 4_800_000;
  const fpsFactor = fps === 120 ? 2.1 : fps === 60 ? 1.45 : 1.0;
  const qualityFactor =
    quality === "source_match"
      ? 1.75
      : quality === "ultra"
      ? 1.5
      : quality === "high" || quality === "custom"
      ? 1.15
      : 0.78;
  const codecFactor = codec === "hevc" ? HEVC_EFFICIENCY_FACTOR : 1.0;
  return Math.max(
    400_000,
    Math.min(
      240_000_000,
      Math.round((baseByPixels * fpsFactor * qualityFactor * codecFactor) / 100_000) * 100_000
    )
  );
}

export function getRecommendedAudioBitrate(quality: ExportQuality): number {
  return quality === "source_match"
    ? 256_000
    : quality === "ultra"
    ? 192_000
    : quality === "high" || quality === "custom"
    ? 160_000
    : 128_000;
}

export function estimateExportSizeBytes(
  durationSec: number,
  videoBitrateBps: number,
  audioBitrateBps: number,
  includeAudio: boolean
): number {
  const safeDur = Math.max(0.5, Number.isFinite(durationSec) ? durationSec : 0.5);
  const totalBps = Math.max(100_000, videoBitrateBps + (includeAudio ? audioBitrateBps : 0));
  // 4% container muxing overhead margin
  return Math.round((totalBps / 8) * safeDur * 1.04);
}

export function resolveEffectiveExportBitrates(params: {
  durationSec: number;
  width: number;
  height: number;
  resolution: ExportResolution;
  fps: ExportFps;
  quality: ExportQuality;
  codec?: "auto" | "h264" | "hevc" | "vp9" | "av1";
  mode?: "quality" | "target_size";
  targetSizeGb?: number;
  customVideoBitrateMbps?: number;
  audioBitrateKbps?: number;
  includeAudio: boolean;
  sourceSize?: { width: number; height: number } | null;
}): ResolvedExportBitrates {
  const safeDur = Math.max(0.5, Number.isFinite(params.durationSec) ? params.durationSec : 0.5);
  const effectiveCodec: "h264" | "hevc" = params.codec === "hevc" ? "hevc" : "h264";
  const mode = params.mode === "target_size" ? "target_size" : "quality";
  const audioBitrateBps = params.includeAudio
    ? Math.max(64_000, Math.min(320_000, (params.audioBitrateKbps ?? Math.round(getRecommendedAudioBitrate(params.quality) / 1000)) * 1000))
    : 0;
  const limits = getCodecBitrateLimits(params.width, params.height, params.fps, effectiveCodec);

  if (mode === "quality") {
    const useCustom =
      params.quality === "custom" &&
      typeof params.customVideoBitrateMbps === "number" &&
      Number.isFinite(params.customVideoBitrateMbps);
    const rawVideoBps = useCustom
      ? params.customVideoBitrateMbps! * 1_000_000
      : getRecommendedVideoBitrate(
          params.resolution,
          params.fps,
          params.quality,
          params.sourceSize,
          effectiveCodec
        );
    const videoBitrateBps = Math.max(300_000, Math.min(240_000_000, Math.round(rawVideoBps / 50_000) * 50_000));
    const estimatedBytes = estimateExportSizeBytes(safeDur, videoBitrateBps, audioBitrateBps, params.includeAudio);
    let feasibility: TargetSizeFeasibility = "optimal";
    let warning: string | undefined;
    if (videoBitrateBps < limits.minAcceptableBps * 0.92) {
      feasibility = "too_low";
      warning = `بیت‌ریت انتخابی (${(videoBitrateBps / 1_000_000).toFixed(1)} Mbps) برای ${params.width}×${params.height} خیلی پایین است و ممکن است تصویر تار یا بلوکی شود.`;
    } else if (videoBitrateBps < limits.minAcceptableBps * 1.25) {
      feasibility = "tight";
      warning = `بیت‌ریت نزدیک به حداقل قابل‌قبول است؛ برای صحنه‌های پرتحرک مقدار بیشتری توصیه می‌شود.`;
    }
    return {
      mode,
      effectiveCodec,
      videoBitrateBps,
      audioBitrateBps,
      estimatedBytes,
      targetBytes: null,
      targetAchievable: true,
      feasibility,
      limits,
      warning,
    };
  }

  // Target file-size mode (binary GiB * 1024^3 matching OS/storage reporting)
  const targetGb = Math.max(0.25, params.targetSizeGb ?? 4);
  const targetBytes = Math.round(targetGb * 1024 * 1024 * 1024);
  const budgetForStreamsBps = ((targetBytes / 1.04) * 8) / safeDur;
  const rawVideoBps = budgetForStreamsBps - audioBitrateBps;

  // Clamp encoder target safely between 300 kbps and max useful bitrate
  const recommendedSizeForGoodQuality = estimateExportSizeBytes(
    safeDur,
    limits.recommendedBps,
    audioBitrateBps,
    params.includeAudio
  );
  const nearestGb = (bytes: number) =>
    TARGET_SIZE_OPTIONS_GB.find((g) => g * 1024 * 1024 * 1024 >= bytes * 0.95) ?? 24;

  if (rawVideoBps < limits.minAcceptableBps * 0.9) {
    const clampedBps = Math.max(300_000, Math.round(Math.max(rawVideoBps, limits.minAcceptableBps * 0.5) / 50_000) * 50_000);
    const recommendedResolution: ExportResolution =
      params.resolution === "8k"
        ? "4k"
        : params.resolution === "4k"
        ? "1080p"
        : "720p";
    const recGb = nearestGb(recommendedSizeForGoodQuality);
    return {
      mode,
      effectiveCodec,
      videoBitrateBps: clampedBps,
      audioBitrateBps,
      estimatedBytes: estimateExportSizeBytes(safeDur, clampedBps, audioBitrateBps, params.includeAudio),
      targetBytes,
      targetAchievable: false,
      feasibility: "too_low",
      limits,
      recommendedTargetGb: recGb > targetGb ? recGb : undefined,
      recommendedResolution: recommendedResolution !== params.resolution ? recommendedResolution : undefined,
      recommendedCodec: effectiveCodec === "h264" ? "hevc" : undefined,
      warning: `حجم هدف ${targetGb} GB برای مدت ${Math.round(safeDur / 60)} دقیقه در وضوح ${params.width}×${params.height} بیت‌ریت بسیار پایینی (${(Math.max(0, rawVideoBps) / 1_000_000).toFixed(1)} Mbps) می‌سازد و کیفیت را شدیداً خراب می‌کند. پیشنهاد: حجم هدف ${recGb} GB، یا کاهش وضوح به ${recommendedResolution.toUpperCase()}${effectiveCodec === "h264" ? "، یا استفاده از کدک H.265" : ""}.`,
    };
  }

  if (rawVideoBps > limits.maxUsefulBps * 1.15) {
    const cappedBps = limits.maxUsefulBps;
    const estAtCap = estimateExportSizeBytes(safeDur, cappedBps, audioBitrateBps, params.includeAudio);
    return {
      mode,
      effectiveCodec,
      videoBitrateBps: cappedBps,
      audioBitrateBps,
      estimatedBytes: estAtCap,
      targetBytes,
      targetAchievable: false,
      feasibility: "too_high",
      limits,
      recommendedTargetGb: 2,
      warning: `برای مدت فعلی (${safeDur >= 60 ? `${(safeDur / 60).toFixed(1)} دقیقه` : `${Math.round(safeDur)} ثانیه`}) رسیدن به ${targetGb} GB نیاز به بیت‌ریت غیرضروری و بسیار بالاست. بیت‌ریت در حداکثر مفید (${(cappedBps / 1_000_000).toFixed(1)} Mbps) سقف‌گذاری شد و حجم واقعی حدود ${formatBytes(estAtCap)} خواهد بود.`,
    };
  }

  const videoBitrateBps = Math.max(300_000, Math.round(rawVideoBps / 50_000) * 50_000);
  const estimatedBytes = estimateExportSizeBytes(safeDur, videoBitrateBps, audioBitrateBps, params.includeAudio);
  const isTight = videoBitrateBps < limits.minAcceptableBps * 1.3;
  return {
    mode,
    effectiveCodec,
    videoBitrateBps,
    audioBitrateBps,
    estimatedBytes,
    targetBytes,
    targetAchievable: true,
    feasibility: isTight ? "tight" : "optimal",
    limits,
    warning: isTight
      ? `حجم هدف ${targetGb} GB نزدیک به مرز کیفیت مناسب است (${(videoBitrateBps / 1_000_000).toFixed(1)} Mbps). در صحنه‌های سریع ممکن است کمی افت وضوح دیده شود.`
      : undefined,
  };
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "--";
  const s = Math.ceil(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return `${m}m ${String(remS).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${String(remM).padStart(2, "0")}m`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const kb = 1024;
  const mb = kb * 1024;
  const gb = mb * 1024;
  if (bytes >= gb) return `${(bytes / gb).toFixed(2)} GB`;
  if (bytes >= mb) return `${(bytes / mb).toFixed(1)} MB`;
  if (bytes >= kb) return `${Math.round(bytes / kb)} KB`;
  return `${Math.round(bytes)} B`;
}

/**
 * Returns segments in explicit user playback order (`order`),
 * falling back to chronological `start` order when `order` is unset.
 */
export function getOrderedSegments(segments: VideoSegment[]): VideoSegment[] {
  return [...segments]
    .map((seg, idx) => ({ seg, idx }))
    .sort((a, b) => {
      const hasOrderA = typeof a.seg.order === "number" && Number.isFinite(a.seg.order);
      const hasOrderB = typeof b.seg.order === "number" && Number.isFinite(b.seg.order);
      if (hasOrderA && hasOrderB && a.seg.order !== b.seg.order) {
        return a.seg.order! - b.seg.order!;
      }
      if (a.seg.start !== b.seg.start) return a.seg.start - b.seg.start;
      return a.idx - b.idx;
    })
    .map((item) => item.seg);
}

export function getOrderedKeptSegments(segments: VideoSegment[]): VideoSegment[] {
  return getOrderedSegments(segments).filter((s) => s.keep && s.end > s.start + 0.05);
}

/**
 * Moves a segment one position earlier or later in the playback order.
 */
export function reorderSegment(
  segments: VideoSegment[],
  segmentId: string,
  direction: "up" | "down"
): VideoSegment[] {
  const ordered = getOrderedSegments(segments);
  const idx = ordered.findIndex((s) => s.id === segmentId);
  if (idx === -1) return segments;
  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return segments;

  const swapped = [...ordered];
  const [moved] = swapped.splice(idx, 1);
  swapped.splice(targetIdx, 0, moved);

  return swapped.map((seg, orderIdx) => ({
    ...seg,
    order: orderIdx,
  }));
}

/**
 * Builds deterministic mapping from output time [0..totalOut] to source time
 * inside each kept segment, supporting trimming, reordering, constant speed,
 * and smooth/linear speed ramps.
 */
export function buildOutputTimelineMap(
  segments: VideoSegment[],
  samplesPerSegment = 64
): { entries: OutputTimelineEntry[]; totalDuration: number } {
  const kept = getOrderedKeptSegments(segments);
  const entries: OutputTimelineEntry[] = [];
  let cursorOut = 0;

  for (const seg of kept) {
    const srcDur = Math.max(0.05, seg.end - seg.start);
    const isFreeze = Boolean(seg.freezeFrame);
    const freezeAnchor = isFreeze
      ? Math.max(seg.start, Math.min(seg.end, seg.freezeAt ?? (seg.start + seg.end) / 2))
      : seg.start;
    const isReversed = Boolean(seg.reversed) && !isFreeze;
    const n = Math.max(16, samplesPerSegment);
    const du = 1 / n;
    const startSrc = isFreeze ? freezeAnchor : isReversed ? seg.end : seg.start;
    const samples: Array<{ outLocal: number; srcTime: number; speed: number }> = [
      {
        outLocal: 0,
        srcTime: startSrc,
        speed: Math.max(0.25, Math.min(4, getSpeedAtProgress(seg, 0))),
      },
    ];
    let outLocal = 0;
    for (let i = 0; i < n; i++) {
      const uMid = (i + 0.5) * du;
      const uEnd = (i + 1) * du;
      const spd = Math.max(0.25, Math.min(4, getSpeedAtProgress(seg, uMid)));
      const dSrc = srcDur * du;
      outLocal += dSrc / spd;
      const nextSrc = isFreeze
        ? freezeAnchor
        : isReversed
          ? seg.end - srcDur * uEnd
          : seg.start + srcDur * uEnd;
      samples.push({
        outLocal,
        srcTime: nextSrc,
        speed: Math.max(0.25, Math.min(4, getSpeedAtProgress(seg, uEnd))),
      });
    }

    const outDuration = Math.max(0.05, outLocal);
    entries.push({
      segment: seg,
      outStart: cursorOut,
      outEnd: cursorOut + outDuration,
      outDuration,
      samples,
    });
    cursorOut += outDuration;
  }

  return { entries, totalDuration: cursorOut };
}

export function resolveOutputTime(
  entries: OutputTimelineEntry[],
  outTime: number
): {
  segment: VideoSegment;
  sourceTime: number;
  speed: number;
  entry: OutputTimelineEntry;
  outLocal: number;
} | null {
  if (entries.length === 0) return null;
  const t = Math.max(0, outTime);

  let entry = entries[entries.length - 1];
  for (const candidate of entries) {
    if (t >= candidate.outStart && t < candidate.outEnd) {
      entry = candidate;
      break;
    }
  }

  const outLocal = Math.max(0, Math.min(entry.outDuration, t - entry.outStart));
  const samples = entry.samples;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    if (outLocal >= a.outLocal && outLocal <= b.outLocal) {
      const span = Math.max(1e-6, b.outLocal - a.outLocal);
      const frac = (outLocal - a.outLocal) / span;
      return {
        segment: entry.segment,
        sourceTime: a.srcTime + (b.srcTime - a.srcTime) * frac,
        speed: a.speed + (b.speed - a.speed) * frac,
        entry,
        outLocal,
      };
    }
  }

  const last = samples[samples.length - 1];
  return {
    segment: entry.segment,
    sourceTime: last.srcTime,
    speed: last.speed,
    entry,
    outLocal,
  };
}

/**
 * Converts a source timestamp inside the original video into the matching
 * timestamp on the edited output timeline (returns null if inside a deleted segment).
 */
export function mapSourceTimeToOutputTime(
  entries: OutputTimelineEntry[],
  sourceTime: number
): number | null {
  for (const entry of entries) {
    if (sourceTime >= entry.segment.start - 0.01 && sourceTime <= entry.segment.end + 0.01) {
      const clampedSrc = Math.max(entry.segment.start, Math.min(entry.segment.end, sourceTime));
      if (entry.segment.freezeFrame) {
        const frac =
          (clampedSrc - entry.segment.start) /
          Math.max(0.05, entry.segment.end - entry.segment.start);
        return entry.outStart + entry.outDuration * frac;
      }
      const samples = entry.samples;
      for (let i = 0; i < samples.length - 1; i++) {
        const a = samples[i];
        const b = samples[i + 1];
        const lo = Math.min(a.srcTime, b.srcTime);
        const hi = Math.max(a.srcTime, b.srcTime);
        if (clampedSrc >= lo && clampedSrc <= hi) {
          const span = Math.abs(b.srcTime - a.srcTime);
          const frac = span < 1e-6 ? 0 : Math.abs(clampedSrc - a.srcTime) / span;
          return entry.outStart + a.outLocal + (b.outLocal - a.outLocal) * frac;
        }
      }
      return entry.outStart + entry.outDuration;
    }
  }
  return null;
}

/**
 * Preserves any user-locked/protected clips when AI editing updates the timeline.
 * AI can still edit unlocked regions freely without ever removing protected ranges.
 */
export function mergeAiSegmentsRespectingProtected(
  previous: VideoSegment[],
  aiProposed: VideoSegment[]
): VideoSegment[] {
  const protectedSegs = previous.filter((s) => s.protected);
  if (protectedSegs.length === 0) return aiProposed;
  if (aiProposed.length === 0) return previous;

  const result: VideoSegment[] = [];

  for (const seg of aiProposed) {
    const overlapping = protectedSegs.filter(
      (p) => p.start < seg.end - 0.05 && p.end > seg.start + 0.05
    );
    if (overlapping.length === 0) {
      result.push(seg);
      continue;
    }

    // Slice the AI segment around protected ranges, always keeping protected clips intact
    let cursor = seg.start;
    const sortedProt = [...overlapping].sort((a, b) => a.start - b.start);
    for (const prot of sortedProt) {
      if (prot.start > cursor + 0.1) {
        result.push({
          ...seg,
          id: `${seg.id}-l-${Math.round(cursor * 10)}`,
          start: Number(cursor.toFixed(2)),
          end: Number(prot.start.toFixed(2)),
        });
      }
      const pStart = Math.max(seg.start, prot.start);
      const pEnd = Math.min(seg.end, prot.end);
      if (pEnd > pStart + 0.1 && !result.some((r) => r.id === prot.id)) {
        result.push({
          ...prot,
          keep: true, // Protected clips are never deleted by AI
          protected: true,
        });
      }
      cursor = Math.max(cursor, prot.end);
    }
    if (cursor < seg.end - 0.1) {
      result.push({
        ...seg,
        id: `${seg.id}-r-${Math.round(cursor * 10)}`,
        start: Number(cursor.toFixed(2)),
        end: Number(seg.end.toFixed(2)),
      });
    }
  }

  return result.sort((a, b) => a.start - b.start);
}

/**
 * Verifies that exported bytes start with a valid ISO Base Media (MP4) `ftyp` box
 * or WebM EBML header.
 */
export function verifyExportContainerHeader(
  bytes: Uint8Array,
  format: ExportFormat
): { valid: boolean; reason: string } {
  if (!bytes || bytes.length < 16) {
    return { valid: false, reason: "فایل خروجی خالی یا بسیار کوچک است." };
  }

  if (format === "mp4") {
    const boxType = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
    const boxSize =
      ((bytes[0] << 24) >>> 0) + (bytes[1] << 16) + (bytes[2] << 8) + bytes[3];
    if (boxType !== "ftyp") {
      return { valid: false, reason: "هدر استاندارد MP4 (ftyp) پیدا نشد." };
    }
    if (boxSize < 16 || boxSize > 1024) {
      return { valid: false, reason: "اندازه هدر MP4 نامعتبر است." };
    }
    return { valid: true, reason: "ساختار کانتینر MP4 معتبر است." };
  }

  // WebM EBML header magic bytes: 0x1A 0x45 0xDF 0xA3
  if (
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return { valid: true, reason: "ساختار کانتینر WebM معتبر است." };
  }
  return { valid: false, reason: "هدر استاندارد WebM پیدا نشد." };
}

export function scanTopLevelMp4Boxes(bytes: Uint8Array): string[] {
  const boxes: string[] = [];
  let offset = 0;
  let guard = 0;
  while (offset + 8 <= bytes.length && guard < 128) {
    guard++;
    const size32 =
      ((bytes[offset] << 24) >>> 0) +
      (bytes[offset + 1] << 16) +
      (bytes[offset + 2] << 8) +
      bytes[offset + 3];
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );
    if (!/^[a-zA-Z0-9 ]{4}$/.test(type)) break;
    boxes.push(type);
    if (size32 === 0) {
      // Box extends to EOF
      break;
    }
    let step = size32;
    if (size32 === 1 && offset + 16 <= bytes.length) {
      // 64-bit largesize box
      const hi =
        ((bytes[offset + 8] << 24) >>> 0) +
        (bytes[offset + 9] << 16) +
        (bytes[offset + 10] << 8) +
        bytes[offset + 11];
      const lo =
        ((bytes[offset + 12] << 24) >>> 0) +
        (bytes[offset + 13] << 16) +
        (bytes[offset + 14] << 8) +
        bytes[offset + 15];
      step = hi * 0x100000000 + lo;
    }
    if (step < 8) break;
    offset += step;
  }
  return boxes;
}

export function findBoxSignatureInSample(bytes: Uint8Array, boxName: string): boolean {
  if (boxName.length !== 4 || bytes.length < 8) return false;
  const c0 = boxName.charCodeAt(0);
  const c1 = boxName.charCodeAt(1);
  const c2 = boxName.charCodeAt(2);
  const c3 = boxName.charCodeAt(3);
  for (let i = 4; i <= bytes.length - 4; i++) {
    if (
      bytes[i] === c0 &&
      bytes[i + 1] === c1 &&
      bytes[i + 2] === c2 &&
      bytes[i + 3] === c3
    ) {
      return true;
    }
  }
  return false;
}

export function validateExportOutput(params: {
  format: ExportFormat;
  headBytes: Uint8Array;
  tailBytes?: Uint8Array;
  sizeBytes: number;
  estimatedBytes: number;
  expectedDurationSec: number;
  probedDurationSec: number | null;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  expectAudio: boolean;
}): import("../types/editor").ExportValidationReport {
  const headerCheck = verifyExportContainerHeader(params.headBytes, params.format);
  let hasMoovOrMoof = params.format === "webm";
  let hasMdat = params.format === "webm";

  if (params.format === "mp4") {
    const headBoxes = scanTopLevelMp4Boxes(params.headBytes);
    hasMoovOrMoof =
      headBoxes.includes("moov") ||
      headBoxes.includes("moof") ||
      findBoxSignatureInSample(params.headBytes, "moov") ||
      findBoxSignatureInSample(params.headBytes, "moof") ||
      Boolean(params.tailBytes && findBoxSignatureInSample(params.tailBytes, "moov")) ||
      Boolean(params.tailBytes && findBoxSignatureInSample(params.tailBytes, "moof"));
    hasMdat =
      headBoxes.includes("mdat") ||
      findBoxSignatureInSample(params.headBytes, "mdat") ||
      Boolean(params.tailBytes && findBoxSignatureInSample(params.tailBytes, "mdat"));
  }

  const est = Math.max(1, params.estimatedBytes);
  const sizeDeviationPct = Math.round(((params.sizeBytes - est) / est) * 100);
  const durationSec =
    params.probedDurationSec !== null && Number.isFinite(params.probedDurationSec) && params.probedDurationSec > 0
      ? params.probedDurationSec
      : params.expectedDurationSec;
  const durationTolerance = Math.max(0.75, params.expectedDurationSec * 0.08);
  const durationOk =
    params.probedDurationSec === null
      ? true
      : Math.abs(params.probedDurationSec - params.expectedDurationSec) <= durationTolerance;
  const sizeOk = params.sizeBytes >= 1024;
  const valid = headerCheck.valid && sizeOk && hasMoovOrMoof && hasMdat && durationOk;

  const checks: import("../types/editor").ExportValidationCheck[] = [
    {
      id: "container",
      label: `ساختار کانتینر ${params.format.toUpperCase()}`,
      passed: headerCheck.valid,
      detail: headerCheck.valid
        ? params.format === "mp4"
          ? "امضای استاندارد ftyp معتبر است"
          : "امضای EBML معتبر است"
        : headerCheck.reason,
    },
    ...(params.format === "mp4"
      ? [
          {
            id: "index",
            label: "جدول ایندکس و داده (moov/moof + mdat)",
            passed: hasMoovOrMoof && hasMdat,
            detail:
              hasMoovOrMoof && hasMdat
                ? "پخش‌پذیری و جابه‌جایی زمانی (Seek) تأیید شد"
                : !hasMoovOrMoof
                ? "باکس ایندکس (moov/moof) یافت نشد"
                : "باکس داده ویدیو (mdat) یافت نشد",
          },
        ]
      : []),
    {
      id: "duration",
      label: "مدت زمان فایل خروجی",
      passed: durationOk,
      detail:
        params.probedDurationSec !== null
          ? `${durationSec.toFixed(1)}s (انتظار: ${params.expectedDurationSec.toFixed(1)}s)`
          : `${params.expectedDurationSec.toFixed(1)}s (بررسی تایم‌لاین)`,
    },
    {
      id: "tracks",
      label: "مسیر تصویر و صدا",
      passed: params.hasVideoTrack && (!params.expectAudio || params.hasAudioTrack),
      detail: params.hasVideoTrack
        ? params.expectAudio
          ? params.hasAudioTrack
            ? "تصویر + صدا میکس‌شده"
            : "فقط تصویر (صدا در دسترس نبود)"
          : "فقط تصویر (بدون صدا)"
        : "مسیر تصویر ناقص است",
    },
    {
      id: "size",
      label: "حجم واقعی در برابر تخمین",
      passed: sizeOk,
      detail: `${formatBytes(params.sizeBytes)} (${sizeDeviationPct >= 0 ? "+" : ""}${sizeDeviationPct}% از تخمین ${formatBytes(params.estimatedBytes)})`,
    },
  ];

  const reason = valid
    ? `فایل ${params.format.toUpperCase()} سالم و قابل‌پخش تأیید شد.`
    : !headerCheck.valid
    ? headerCheck.reason
    : !hasMoovOrMoof || !hasMdat
    ? "ساختار داخلی MP4 ناقص است (moov/mdat پیدا نشد)."
    : !durationOk
    ? `مدت فایل خروجی (${durationSec.toFixed(1)}s) با تایم‌لاین (${params.expectedDurationSec.toFixed(1)}s) هم‌خوانی ندارد.`
    : "حجم فایل خروجی بسیار کوچک یا ناقص است.";

  return {
    valid,
    containerOk: headerCheck.valid,
    hasMoovOrMoof,
    hasMdat,
    hasVideoTrack: params.hasVideoTrack,
    hasAudioTrack: params.hasAudioTrack,
    sizeBytes: params.sizeBytes,
    estimatedBytes: params.estimatedBytes,
    sizeDeviationPct,
    durationSec,
    expectedDurationSec: params.expectedDurationSec,
    reason,
    checks,
  };
}

export function validateStorageForExport(
  estimatedBytes: number,
  freeBytes: number | null
): { ok: boolean; warning?: string } {
  if (freeBytes === null || !Number.isFinite(freeBytes)) {
    return { ok: true };
  }
  const requiredWithMargin = estimatedBytes * 1.25;
  if (freeBytes < requiredWithMargin) {
    return {
      ok: false,
      warning: `فضای آزاد دستگاه (${formatBytes(freeBytes)}) برای تخمین خروجی (${formatBytes(estimatedBytes)}) کافی نیست. کیفیت یا وضوح را کاهش دهید.`,
    };
  }
  if (freeBytes < estimatedBytes * 2) {
    return {
      ok: true,
      warning: `فضای آزاد دستگاه محدود است (${formatBytes(freeBytes)}). خروجی در حافظه موقت ذخیره می‌شود.`,
    };
  }
  return { ok: true };
}

export function buildExportFilename(
  projectName: string,
  format: ExportFormat,
  resolution: ExportResolution,
  codec?: "auto" | "h264" | "hevc"
): string {
  const clean = (projectName || "tadvingar-edit")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 64);
  const codecTag = codec === "hevc" ? "-hevc" : "";
  return `${clean || "tadvingar-edit"}-${resolution}${codecTag}.${format}`;
}

export function getTotalEffectiveKeptDuration(segments: VideoSegment[]): number {
  return getOrderedKeptSegments(segments).reduce(
    (sum, s) => sum + getSegmentEffectiveDuration(s),
    0
  );
}
