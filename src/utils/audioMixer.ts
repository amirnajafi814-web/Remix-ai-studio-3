import { BUILTIN_SFX_URLS, createNoiseBuffer, scheduleSfxOnContext } from "../audio/sfxEngine";
import type {
  AudioClip,
  FacecamConfig,
  OverlayVideoClip,
  SfxEvent,
  TimelineTrackConfig,
} from "../types/editor";
import {
  mapSourceTimeToOutputTime,
  type OutputTimelineEntry,
} from "./exportPlanner";
import { DEFAULT_TRACK_IDS, getAudioTrackGain } from "./multitrackOps";

export interface MixExportAudioParams {
  entries: OutputTimelineEntry[];
  totalDuration: number;
  sampleRate?: number;
  mainVideoBlob?: Blob | null;
  facecamBlob?: Blob | null;
  facecamConfig: FacecamConfig;
  isDemoMode: boolean;
  isDemoFacecam: boolean;
  sfxEvents: SfxEvent[];
  audioClips?: AudioClip[];
  tracks?: TimelineTrackConfig[];
  brollClips?: OverlayVideoClip[];
  resolveAudioClipBlob?: (clip: AudioClip) => Promise<Blob | null>;
  resolveBrollClipBlob?: (clip: OverlayVideoClip) => Promise<Blob | null>;
  resolveCustomSfxBlob?: (sfx: SfxEvent) => Promise<Blob | null>;
  signal?: AbortSignal;
}

const MAX_DECODE_FILE_BYTES = 180 * 1024 * 1024; // 180 MB memory guard for browser decodeAudioData

async function safeDecodeAudio(
  blob: Blob | null | undefined,
  sampleRate: number
): Promise<{ buffer: AudioBuffer | null; warning?: string }> {
  if (!blob) return { buffer: null };
  if (blob.size > MAX_DECODE_FILE_BYTES) {
    return {
      buffer: null,
      warning:
        "فایل ویدیو بزرگ‌تر از ۱۸۰ مگابایت است؛ برای جلوگیری از پر شدن رم مرورگر، استخراج کامل صدای آن انجام نشد.",
    };
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const tmpCtx = new AudioCtx({ sampleRate });
  try {
    const raw = await blob.arrayBuffer();
    const decoded = await tmpCtx.decodeAudioData(raw.slice(0));
    return { buffer: decoded };
  } catch {
    return {
      buffer: null,
      warning: "مسیر صوتی یکی از فایل‌ها قابل رمزگشایی نبود و رد شد.",
    };
  } finally {
    await tmpCtx.close().catch(() => {});
  }
}

function createReversedSubBuffer(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  srcStart: number,
  srcEnd: number
): AudioBuffer | null {
  const sr = buffer.sampleRate;
  const s0 = Math.max(0, Math.min(buffer.length, Math.floor(srcStart * sr)));
  const s1 = Math.max(0, Math.min(buffer.length, Math.floor(srcEnd * sr)));
  const len = s1 - s0;
  if (len <= 64) return null;
  const rev = ctx.createBuffer(buffer.numberOfChannels, len, sr);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const srcData = buffer.getChannelData(c);
    const dstData = rev.getChannelData(c);
    for (let i = 0; i < len; i++) {
      dstData[i] = srcData[s1 - 1 - i];
    }
  }
  return rev;
}

/**
 * Applies a Mid/Side DSP matrix onto a stereo AudioBuffer for lightweight vocal-boost or instrumental-cut.
 * Note: This is a classic stereo DSP approximation, NOT neural AI stem separation.
 */
function applyStereoSeparationFilter(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  mode: "none" | "vocal_boost" | "instrumental_cut"
): AudioBuffer {
  if (mode === "none" || buffer.numberOfChannels < 2) return buffer;
  const out = ctx.createBuffer(2, buffer.length, buffer.sampleRate);
  const L = buffer.getChannelData(0);
  const R = buffer.getChannelData(1);
  const oL = out.getChannelData(0);
  const oR = out.getChannelData(1);
  for (let i = 0; i < buffer.length; i++) {
    const mid = (L[i] + R[i]) * 0.5;
    const side = (L[i] - R[i]) * 0.5;
    if (mode === "vocal_boost") {
      // Emphasize center-panned speech/vocals, attenuate wide stereo bed
      oL[i] = mid * 1.12 + side * 0.28;
      oR[i] = mid * 1.12 - side * 0.28;
    } else {
      // Suppress center-panned vocals, preserve stereo music/ambient bed
      oL[i] = side * 1.25 + mid * 0.14;
      oR[i] = -side * 1.25 + mid * 0.14;
    }
  }
  return out;
}

/**
 * Connects a lightweight DSP noise reduction chain (high-pass rumble cut + low-pass hiss cut + gentle compression).
 */
function buildAudioDspChain(
  ctx: BaseAudioContext,
  input: AudioNode,
  destination: AudioNode,
  noiseReduction = 0
): AudioNode {
  const nr = Math.max(0, Math.min(1, noiseReduction || 0));
  if (nr <= 0.02) {
    input.connect(destination);
    return destination;
  }
  const hpf = ctx.createBiquadFilter();
  hpf.type = "highpass";
  hpf.frequency.value = 65 + nr * 110; // 65..175 Hz
  hpf.Q.value = 0.7;

  const lpf = ctx.createBiquadFilter();
  lpf.type = "lowpass";
  lpf.frequency.value = 14000 - nr * 6500; // 14k..7.5k Hz
  lpf.Q.value = 0.7;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24 - nr * 10;
  comp.knee.value = 12;
  comp.ratio.value = 2.5 + nr * 3.5;
  comp.attack.value = 0.006;
  comp.release.value = 0.12;

  input.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(comp);
  comp.connect(destination);
  return comp;
}

/**
 * Schedules a decoded AudioBuffer across an edited segment honoring speed, speed ramps,
 * reverse playback, freeze-frame muting, fades, noise reduction, and stereo separation mode.
 */
function scheduleSegmentAudioBuffer(
  offline: OfflineAudioContext,
  buffer: AudioBuffer,
  entry: OutputTimelineEntry,
  gainValue: number,
  sourceOffset = 0,
  masterNoiseReduction = 0
) {
  const fx = entry.segment.audioFx;
  if (fx?.muted || entry.segment.freezeFrame) return;
  const segVol = fx?.volume ?? 1;
  const finalGain = Math.max(0, Math.min(2, gainValue * segVol));
  if (finalGain <= 0.001) return;

  const gainNode = offline.createGain();
  const outStart = entry.outStart;
  const outDurTotal = Math.max(0.05, entry.outDuration);
  const fadeIn = Math.min(outDurTotal * 0.45, Math.max(0, fx?.fadeIn || 0));
  const fadeOut = Math.min(outDurTotal * 0.45, Math.max(0, fx?.fadeOut || 0));
  if (fadeIn > 0.02) {
    gainNode.gain.setValueAtTime(0.001, outStart);
    gainNode.gain.linearRampToValueAtTime(finalGain, outStart + fadeIn);
  } else {
    gainNode.gain.setValueAtTime(finalGain, outStart);
  }
  if (fadeOut > 0.02) {
    gainNode.gain.setValueAtTime(finalGain, Math.max(outStart, outStart + outDurTotal - fadeOut));
    gainNode.gain.linearRampToValueAtTime(0.001, outStart + outDurTotal);
  }

  const combinedNr = Math.max(fx?.noiseReduction || 0, masterNoiseReduction || 0);
  buildAudioDspChain(offline, gainNode, offline.destination, combinedNr);

  const processedBuffer =
    fx?.separationMode && fx.separationMode !== "none"
      ? applyStereoSeparationFilter(offline, buffer, fx.separationMode)
      : buffer;

  if (entry.segment.reversed) {
    const srcStart = Math.max(0, entry.segment.start + sourceOffset);
    const srcEnd = Math.min(processedBuffer.duration, entry.segment.end + sourceOffset);
    const revBuf = createReversedSubBuffer(offline, processedBuffer, srcStart, srcEnd);
    if (!revBuf) return;
    const speed = Math.max(0.25, Math.min(4, entry.segment.speed || 1));
    const src = offline.createBufferSource();
    src.buffer = revBuf;
    src.playbackRate.value = speed;
    src.connect(gainNode);
    src.start(outStart, 0, Math.min(revBuf.duration, Math.max(0.05, entry.outDuration * speed)));
    return;
  }

  const samples = entry.samples;
  const hasRamp = Boolean(entry.segment.speedRamp?.enabled);

  if (!hasRamp) {
    const speed = Math.max(0.25, Math.min(4, entry.segment.speed || 1));
    const srcStart = entry.segment.start + sourceOffset;
    if (
      srcStart >= processedBuffer.duration ||
      srcStart + (entry.segment.end - entry.segment.start) <= 0
    ) {
      return;
    }
    const clampedStart = Math.max(0, srcStart);
    const delayWithinOut = clampedStart > srcStart ? (clampedStart - srcStart) / speed : 0;
    const availSrcDur = Math.max(
      0,
      Math.min(processedBuffer.duration, entry.segment.end + sourceOffset) - clampedStart
    );
    if (availSrcDur <= 0.02) return;

    const src = offline.createBufferSource();
    src.buffer = processedBuffer;
    src.playbackRate.value = speed;
    src.connect(gainNode);
    src.start(entry.outStart + delayWithinOut, clampedStart, availSrcDur);
    return;
  }

  // Variable speed ramp: schedule slices matching the exact timeline lookup table
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const srcStart = a.srcTime + sourceOffset;
    const srcDur = b.srcTime - a.srcTime;
    const outDur = b.outLocal - a.outLocal;
    if (srcDur <= 0.005 || outDur <= 0.005) continue;
    if (srcStart < 0 || srcStart >= processedBuffer.duration) continue;

    const clampedDur = Math.min(srcDur, processedBuffer.duration - srcStart);
    const sliceSpeed = Math.max(0.25, Math.min(4, srcDur / outDur));
    const src = offline.createBufferSource();
    src.buffer = processedBuffer;
    src.playbackRate.value = sliceSpeed;
    src.connect(gainNode);
    src.start(entry.outStart + a.outLocal, srcStart, clampedDur);
  }
}

/**
 * Renders the complete stereo output mix (main video + facecam + extra audio clips + SFX)
 * offline using OfflineAudioContext so preview mute state never silences exported videos.
 */
export async function mixExportAudioBuffer(
  params: MixExportAudioParams
): Promise<{ audioBuffer: AudioBuffer; warnings: string[] }> {
  const sampleRate = params.sampleRate || 48000;
  const totalSamples = Math.max(1, Math.ceil(params.totalDuration * sampleRate));
  const warnings: string[] = [];

  if (params.signal?.aborted) {
    throw new DOMException("Export canceled", "AbortError");
  }

  const mainDecoded = !params.isDemoMode
    ? await safeDecodeAudio(params.mainVideoBlob, sampleRate)
    : { buffer: null };
  if (mainDecoded.warning) warnings.push(mainDecoded.warning);

  const facecamDecoded =
    !params.isDemoFacecam && params.facecamConfig.enabled
      ? await safeDecodeAudio(params.facecamBlob, sampleRate)
      : { buffer: null };
  if (facecamDecoded.warning) warnings.push(facecamDecoded.warning);

  if (params.signal?.aborted) {
    throw new DOMException("Export canceled", "AbortError");
  }

  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  const mainTrackGain = getAudioTrackGain(params.tracks, DEFAULT_TRACK_IDS.audioMain, "audio");
  const facecamTrackGain = getAudioTrackGain(params.tracks, DEFAULT_TRACK_IDS.facecam, "facecam");
  const sfxTrackGain = getAudioTrackGain(params.tracks, DEFAULT_TRACK_IDS.sfx, "sfx");

  const mainGain = (params.facecamConfig.gameplayVolume ?? 0.55) * mainTrackGain;
  const facecamGain = (params.facecamConfig.volume ?? 1) * facecamTrackGain;
  const facecamOffset = params.facecamConfig.offsetSeconds || 0;
  const globalNoiseReduction = Math.max(0, Math.min(1, params.facecamConfig.noiseReduction ?? 0));

  // Voice/main activity windows used for real Audio Ducking automation on background clips
  const duckRanges = params.entries
    .filter((e) => !e.segment.freezeFrame && !e.segment.audioFx?.muted)
    .map((e) => ({ start: e.outStart, end: e.outEnd }));

  for (const entry of params.entries) {
    if (mainDecoded.buffer && entry.segment.camMode !== "facecam_full") {
      scheduleSegmentAudioBuffer(
        offline,
        mainDecoded.buffer,
        entry,
        mainGain,
        0,
        globalNoiseReduction
      );
    } else if (mainDecoded.buffer) {
      scheduleSegmentAudioBuffer(
        offline,
        mainDecoded.buffer,
        entry,
        mainGain * 0.65,
        0,
        globalNoiseReduction
      );
    }

    if (
      facecamDecoded.buffer &&
      params.facecamConfig.enabled &&
      entry.segment.camMode !== "gameplay_full"
    ) {
      scheduleSegmentAudioBuffer(
        offline,
        facecamDecoded.buffer,
        entry,
        facecamGain,
        facecamOffset,
        globalNoiseReduction
      );
    }
  }

  // Schedule extra imported audio clips (music / voiceover / extracted audio) honoring track mute/solo, fades, ducking, noise reduction & separation
  if (params.audioClips && params.audioClips.length > 0 && params.resolveAudioClipBlob) {
    for (const clip of params.audioClips) {
      if (clip.muted || clip.volume <= 0.001) continue;
      if (clip.start >= params.totalDuration) continue;
      const trackGain = getAudioTrackGain(
        params.tracks,
        clip.trackId || DEFAULT_TRACK_IDS.audioMusic,
        "audio"
      );
      if (trackGain <= 0.001) continue;
      try {
        const blob = await params.resolveAudioClipBlob(clip);
        const decoded = await safeDecodeAudio(blob, sampleRate);
        if (decoded.warning) warnings.push(decoded.warning);
        if (decoded.buffer) {
          const buf =
            clip.separationMode && clip.separationMode !== "none"
              ? applyStereoSeparationFilter(offline, decoded.buffer, clip.separationMode)
              : decoded.buffer;
          const trimStart = Math.max(0, Math.min(buf.duration - 0.05, clip.trimStart || 0));
          const maxPlayable = Math.min(
            clip.duration || buf.duration - trimStart,
            buf.duration - trimStart,
            params.totalDuration - clip.start
          );
          if (maxPlayable > 0.05) {
            const targetGain = Math.max(0, Math.min(1.5, clip.volume * trackGain));
            const outStart = Math.max(0, clip.start);
            const g = offline.createGain();
            const fadeIn = Math.min(maxPlayable * 0.45, Math.max(0, clip.fadeIn || 0));
            const fadeOut = Math.min(maxPlayable * 0.45, Math.max(0, clip.fadeOut || 0));

            if (clip.ducking && duckRanges.length > 0) {
              const duckAmt = Math.max(0, Math.min(0.9, clip.duckingAmount ?? 0.55));
              const step = 0.25;
              g.gain.setValueAtTime(targetGain, outStart);
              for (let t = outStart; t <= outStart + maxPlayable; t += step) {
                const insideVoice = duckRanges.some((r) => t >= r.start && t <= r.end);
                const fadeMul =
                  fadeIn > 0.02 && t - outStart < fadeIn
                    ? Math.max(0.001, (t - outStart) / fadeIn)
                    : fadeOut > 0.02 && outStart + maxPlayable - t < fadeOut
                      ? Math.max(0.001, (outStart + maxPlayable - t) / fadeOut)
                      : 1;
                const val = Math.max(0.001, targetGain * (insideVoice ? 1 - duckAmt : 1) * fadeMul);
                g.gain.linearRampToValueAtTime(val, t);
              }
            } else {
              if (fadeIn > 0.02) {
                g.gain.setValueAtTime(0.001, outStart);
                g.gain.linearRampToValueAtTime(targetGain, outStart + fadeIn);
              } else {
                g.gain.setValueAtTime(targetGain, outStart);
              }
              if (fadeOut > 0.02) {
                g.gain.setValueAtTime(targetGain, Math.max(outStart, outStart + maxPlayable - fadeOut));
                g.gain.linearRampToValueAtTime(0.001, outStart + maxPlayable);
              }
            }

            buildAudioDspChain(
              offline,
              g,
              offline.destination,
              Math.max(clip.noiseReduction || 0, globalNoiseReduction)
            );
            const src = offline.createBufferSource();
            src.buffer = buf;
            src.connect(g);
            src.start(outStart, trimStart, maxPlayable);
          }
        }
      } catch {
        warnings.push(`پخش صدای اضافه «${clip.name}» در خروجی ممکن نشد.`);
      }
    }
  }

  // Schedule optional B-roll video clip audio when present and audible
  if (params.brollClips && params.brollClips.length > 0 && params.resolveBrollClipBlob) {
    for (const clip of params.brollClips) {
      if (clip.muted || clip.isDemoPattern || clip.volume <= 0.001) continue;
      const trackGain = getAudioTrackGain(params.tracks, clip.trackId, "broll");
      if (trackGain <= 0.001) continue;
      const outStart = mapSourceTimeToOutputTime(params.entries, clip.start);
      if (outStart === null || outStart >= params.totalDuration) continue;
      try {
        const blob = await params.resolveBrollClipBlob(clip);
        const decoded = await safeDecodeAudio(blob, sampleRate);
        if (decoded.buffer) {
          const trimStart = Math.max(0, Math.min(decoded.buffer.duration - 0.05, clip.trimStart || 0));
          const maxPlayable = Math.min(
            clip.end - clip.start,
            decoded.buffer.duration - trimStart,
            params.totalDuration - outStart
          );
          if (maxPlayable > 0.05) {
            const g = offline.createGain();
            g.gain.value = Math.max(0, Math.min(1.5, clip.volume * trackGain));
            g.connect(offline.destination);
            const src = offline.createBufferSource();
            src.buffer = decoded.buffer;
            src.connect(g);
            src.start(outStart, trimStart, maxPlayable);
          }
        }
      } catch {
        // non-fatal
      }
    }
  }

  // Schedule all procedural & custom SFX mapped onto exact output timeline timestamps
  if (sfxTrackGain > 0.001) {
    const noiseBuffer = createNoiseBuffer(offline);
    const customCache = new Map<string, AudioBuffer | null>();
    for (const sfx of params.sfxEvents) {
      const outTime = mapSourceTimeToOutputTime(params.entries, sfx.time);
      if (outTime === null || outTime >= params.totalDuration) continue;
      const localTrackGain = getAudioTrackGain(params.tracks, sfx.trackId || DEFAULT_TRACK_IDS.sfx, "sfx");
      if (localTrackGain <= 0.001) continue;
      const finalGain = Math.max(0.05, Math.min(1.5, sfx.volume * localTrackGain));

      const builtinUrl = BUILTIN_SFX_URLS[sfx.sfxId];
      if (sfx.sfxId === "custom" || builtinUrl) {
        const cacheKey = builtinUrl || sfx.customAudioRefId || sfx.customAudioUrl || sfx.id;
        let decodedBuf = customCache.get(cacheKey);
        if (decodedBuf === undefined) {
          decodedBuf = null;
          try {
            let blob: Blob | null = null;
            if (builtinUrl) {
              const res = await fetch(builtinUrl);
              if (res.ok) blob = await res.blob();
            } else if (params.resolveCustomSfxBlob) {
              blob = await params.resolveCustomSfxBlob(sfx);
            } else if (sfx.customAudioUrl) {
              const res = await fetch(sfx.customAudioUrl);
              if (res.ok) blob = await res.blob();
            }
            if (blob) {
              const d = await safeDecodeAudio(blob, sampleRate);
              decodedBuf = d.buffer;
            }
          } catch {
            decodedBuf = null;
          }
          customCache.set(cacheKey, decodedBuf);
        }
        if (decodedBuf) {
          const g = offline.createGain();
          g.gain.value = finalGain;
          g.connect(offline.destination);
          const src = offline.createBufferSource();
          src.buffer = decodedBuf;
          const ds = sfx.durationScale ?? 1;
          if (ds !== 1) src.playbackRate.value = Math.max(0.5, Math.min(2.0, 1 / ds));
          src.connect(g);
          const playable = Math.min(decodedBuf.duration * Math.max(0.5, ds), Math.max(0.05, params.totalDuration - outTime));
          src.start(outTime, 0, playable);
        }
        continue;
      }

      scheduleSfxOnContext(
        offline,
        offline.destination,
        noiseBuffer,
        sfx.sfxId,
        outTime,
        finalGain,
        sfx.durationScale ?? 1,
        sfx.synthSpec
      );
    }
  }

  const audioBuffer = await offline.startRendering();
  return { audioBuffer, warnings };
}
