import { ArrayBufferTarget, Muxer, StreamTarget } from "mp4-muxer";
import type {
  AspectRatio,
  ChannelModeId,
  EditorState,
  ExportCapabilities,
  ExportCodec,
  ExportEngineKind,
  ExportProgressInfo,
  ExportResolution,
  ExportResultInfo,
  ExportSettings,
  FacecamConfig,
  ResolutionSupport,
} from "../types/editor";
import { mixExportAudioBuffer } from "./audioMixer";
import { renderCompositeFrame } from "./canvasRenderer";
import {
  buildExportFilename,
  buildOutputTimelineMap,
  computeOutputDimensions,
  getRecommendedVideoBitrate,
  resolveEffectiveExportBitrates,
  resolveOutputTime,
  validateExportOutput,
  validateStorageForExport,
} from "./exportPlanner";
import { createTempExportFile, estimateDeviceStorage } from "./projectStorage";

type MuxerVideoCodec = "avc" | "hevc" | "vp9" | "av1";

interface SelectedMp4VideoCodec {
  muxerCodec: MuxerVideoCodec;
  webCodecsString: string;
  label: string;
  isFallback: boolean;
}

const AVC_PROFILES_BY_RES: Record<ExportResolution, string[]> = {
  source: ["avc1.64003e", "avc1.64003c", "avc1.640033", "avc1.64002a", "avc1.4d002a", "avc1.4d0028"],
  "240p": ["avc1.42001e", "avc1.4d001e", "avc1.64001e"],
  "360p": ["avc1.42001f", "avc1.4d001f", "avc1.64001f"],
  "480p": ["avc1.42001f", "avc1.4d001f", "avc1.4d0028"],
  "720p": ["avc1.4d0028", "avc1.640028", "avc1.42001f"],
  "1080p": ["avc1.64002a", "avc1.4d002a", "avc1.42002a"],
  "2k": ["avc1.640032", "avc1.640033", "avc1.4d0032"],
  "4k": ["avc1.640033", "avc1.640034", "avc1.4d0033"],
  "8k": ["avc1.64003c", "avc1.64003d", "avc1.64003e", "avc1.4d003c"],
};

const HEVC_PROFILES_BY_RES: Record<ExportResolution, string[]> = {
  source: ["hvc1.1.6.L186.B0", "hvc1.1.6.L180.B0", "hvc1.1.6.L150.B0", "hev1.1.6.L150.90", "hvc1.1.6.L120.B0", "hev1.1.6.L120.90"],
  "240p": ["hvc1.1.6.L63.B0", "hvc1.1.6.L93.B0"],
  "360p": ["hvc1.1.6.L90.B0", "hvc1.1.6.L93.B0"],
  "480p": ["hvc1.1.6.L93.B0", "hev1.1.6.L93.90"],
  "720p": ["hvc1.1.6.L93.B0", "hev1.1.6.L93.90", "hvc1.1.6.L120.B0", "hev1.1.6.L120.90"],
  "1080p": ["hvc1.1.6.L120.B0", "hev1.1.6.L120.90", "hvc1.1.6.L123.B0", "hev1.1.6.L123.90"],
  "2k": ["hvc1.1.6.L150.B0", "hev1.1.6.L150.90", "hvc1.1.6.L123.B0"],
  "4k": ["hvc1.1.6.L150.B0", "hev1.1.6.L150.90", "hvc1.1.6.L153.B0", "hev1.1.6.L153.90"],
  "8k": ["hvc1.1.6.L180.B0", "hev1.1.6.L180.90", "hvc1.1.6.L183.B0", "hev1.1.6.L183.90", "hvc1.1.6.L186.B0", "hev1.1.6.L186.90"],
};

const VP9_PROFILE = "vp09.00.10.08";
const VP9_PROFILE_8K = "vp09.00.60.08";
const AV1_PROFILE = "av01.0.04M.08";
const AV1_PROFILE_8K = "av01.0.16M.08";

// Cache real encoder smoke-test outcomes per codec family so probing stays fast
const encoderSmokeCache = new Map<string, boolean>();

function getCodecFamilyKey(codec: string): string {
  const prefix = codec.split(".")[0];
  if (prefix === "hvc1" || prefix === "hev1") return "hevc";
  if (prefix === "avc1" || prefix === "avc3") return "h264";
  if (prefix === "vp09") return "vp9";
  if (prefix === "av01") return "av1";
  return prefix;
}

async function smokeTestVideoEncoder(codec: string): Promise<boolean> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
    return false;
  }
  const cacheKey = getCodecFamilyKey(codec);
  if (encoderSmokeCache.has(cacheKey)) {
    return encoderSmokeCache.get(cacheKey)!;
  }
  try {
    const testW = 320;
    const testH = 180;
    const sup = await VideoEncoder.isConfigSupported({
      codec,
      width: testW,
      height: testH,
      bitrate: 1_000_000,
      framerate: 30,
    });
    if (!sup.supported) {
      encoderSmokeCache.set(cacheKey, false);
      return false;
    }

    const canvas = document.createElement("canvas");
    canvas.width = testW;
    canvas.height = testH;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, testW, testH);
    }

    let gotOutput = false;
    let flushed = false;
    let failed = false;
    const encoder = new VideoEncoder({
      output: () => {
        gotOutput = true;
      },
      error: () => {
        failed = true;
      },
    });
    encoder.configure({
      codec,
      width: testW,
      height: testH,
      bitrate: 1_000_000,
      framerate: 30,
    });
    const frame = new VideoFrame(canvas, { timestamp: 0, duration: 33333 });
    encoder.encode(frame, { keyFrame: true });
    frame.close();

    const flushPromise = encoder
      .flush()
      .then(() => {
        flushed = true;
      })
      .catch(() => {
        failed = true;
      });
    await Promise.race([
      flushPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 6500)),
    ]);

    try {
      if (encoder.state !== "closed") encoder.close();
    } catch {
      // ignore
    }

    const ok = gotOutput && flushed && !failed;
    encoderSmokeCache.set(cacheKey, ok);
    return ok;
  } catch {
    encoderSmokeCache.set(cacheKey, false);
    return false;
  }
}

async function findSupportedProfile(
  candidates: string[],
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<string | null> {
  if (typeof VideoEncoder === "undefined") return null;
  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (support.supported) return codec;
    } catch {
      // try next profile
    }
  }
  return null;
}

async function findSupportedAvcCodec(
  width: number,
  height: number,
  fps: number,
  bitrate: number,
  resolution: ExportResolution
): Promise<string | null> {
  return findSupportedProfile(AVC_PROFILES_BY_RES[resolution], width, height, fps, bitrate);
}

async function findSupportedHevcCodec(
  width: number,
  height: number,
  fps: number,
  bitrate: number,
  resolution: ExportResolution
): Promise<string | null> {
  return findSupportedProfile(HEVC_PROFILES_BY_RES[resolution], width, height, fps, bitrate);
}

async function findWorkingMp4VideoCodec(
  width: number,
  height: number,
  fps: number,
  bitrate: number,
  resolution: ExportResolution,
  preferredCodec: ExportCodec = "auto"
): Promise<SelectedMp4VideoCodec | null> {
  if (typeof VideoEncoder === "undefined") return null;

  // Explicit H.265/HEVC request: never silently lie by returning H.264
  if (preferredCodec === "hevc") {
    const hevc = await findSupportedHevcCodec(width, height, fps, bitrate, resolution);
    if (hevc && (await smokeTestVideoEncoder(hevc))) {
      return {
        muxerCodec: "hevc",
        webCodecsString: hevc,
        label: "H.265 / HEVC",
        isFallback: false,
      };
    }
    return null;
  }

  // 1. Prefer H.264 (AVC) for universal phone/YouTube compatibility
  const avc = await findSupportedAvcCodec(width, height, fps, bitrate, resolution);
  if (avc && (await smokeTestVideoEncoder(avc))) {
    return {
      muxerCodec: "avc",
      webCodecsString: avc,
      label: "H.264",
      isFallback: false,
    };
  }

  // 2. Auto mode may use H.265/HEVC if H.264 fails smoke-test
  if (preferredCodec === "auto") {
    const hevc = await findSupportedHevcCodec(width, height, fps, bitrate, resolution);
    if (hevc && (await smokeTestVideoEncoder(hevc))) {
      return {
        muxerCodec: "hevc",
        webCodecsString: hevc,
        label: "H.265 / HEVC",
        isFallback: true,
      };
    }
  }

  // 3. Fallback cleanly to VP9 inside MP4
  const vp9Candidate = resolution === "8k" || fps === 120 || width > 3840 ? VP9_PROFILE_8K : VP9_PROFILE;
  try {
    const vp9Sup = await VideoEncoder.isConfigSupported({
      codec: vp9Candidate,
      width,
      height,
      bitrate,
      framerate: fps,
    });
    if (vp9Sup.supported && (await smokeTestVideoEncoder(vp9Candidate))) {
      return {
        muxerCodec: "vp9",
        webCodecsString: vp9Candidate,
        label: "VP9",
        isFallback: true,
      };
    }
  } catch {
    // try AV1 next
  }

  // 4. Fallback cleanly to AV1 inside MP4
  const av1Candidate = resolution === "8k" || fps === 120 || width > 3840 ? AV1_PROFILE_8K : AV1_PROFILE;
  try {
    const av1Sup = await VideoEncoder.isConfigSupported({
      codec: av1Candidate,
      width,
      height,
      bitrate,
      framerate: fps,
    });
    if (av1Sup.supported && (await smokeTestVideoEncoder(av1Candidate))) {
      return {
        muxerCodec: "av1",
        webCodecsString: av1Candidate,
        label: "AV1",
        isFallback: true,
      };
    }
  } catch {
    // no working WebCodecs MP4 encoder
  }

  return null;
}

export async function probeExportCapabilities(
  aspectRatio: AspectRatio,
  sourceSize?: { width: number; height: number } | null
): Promise<ExportCapabilities> {
  const storage = await estimateDeviceStorage();
  const isAndroid =
    typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent || "");

  const hasVE = typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";
  const hasAE = typeof AudioEncoder !== "undefined" && typeof AudioData !== "undefined";

  let webCodecsAudioAac = false;
  let webCodecsAudioOpus = false;
  if (hasAE) {
    try {
      webCodecsAudioAac = Boolean(
        (
          await AudioEncoder.isConfigSupported({
            codec: "mp4a.40.2",
            sampleRate: 48000,
            numberOfChannels: 2,
            bitrate: 128_000,
          })
        ).supported
      );
    } catch {
      webCodecsAudioAac = false;
    }
    try {
      webCodecsAudioOpus = Boolean(
        (
          await AudioEncoder.isConfigSupported({
            codec: "opus",
            sampleRate: 48000,
            numberOfChannels: 2,
            bitrate: 128_000,
          })
        ).supported
      );
    } catch {
      webCodecsAudioOpus = false;
    }
  }

  const resolutions: ResolutionSupport[] = [];
  let webCodecsVideo = false;
  let h264Supported = false;
  let hevcSupported = false;
  for (const res of ["source", "720p", "1080p", "4k", "8k"] as ExportResolution[]) {
    const { width, height } = computeOutputDimensions(aspectRatio, res, sourceSize);
    const br30 = getRecommendedVideoBitrate(res, 30, "standard", sourceSize, "h264");
    const br60 = getRecommendedVideoBitrate(res, 60, "standard", sourceSize, "h264");
    const br120 = getRecommendedVideoBitrate(res, 120, "standard", sourceSize, "h264");
    const hevcBr30 = getRecommendedVideoBitrate(res, 30, "standard", sourceSize, "hevc");
    const hevcBr60 = getRecommendedVideoBitrate(res, 60, "standard", sourceSize, "hevc");
    const hevcBr120 = getRecommendedVideoBitrate(res, 120, "standard", sourceSize, "hevc");

    const h264P30 = hasVE ? await findSupportedAvcCodec(width, height, 30, br30, res) : null;
    const h264Fps30 = Boolean(h264P30 && (await smokeTestVideoEncoder(h264P30)));
    const h264P60 = hasVE ? await findSupportedAvcCodec(width, height, 60, br60, res) : null;
    const h264Fps60 = Boolean(h264P60 && (await smokeTestVideoEncoder(h264P60)));
    const h264P120 = hasVE ? await findSupportedAvcCodec(width, height, 120, br120, res) : null;
    const h264Fps120 = Boolean(h264P120 && (await smokeTestVideoEncoder(h264P120)));

    const hevcP30 = hasVE ? await findSupportedHevcCodec(width, height, 30, hevcBr30, res) : null;
    const hevcFps30 = Boolean(hevcP30 && (await smokeTestVideoEncoder(hevcP30)));
    const hevcP60 = hasVE ? await findSupportedHevcCodec(width, height, 60, hevcBr60, res) : null;
    const hevcFps60 = Boolean(hevcP60 && (await smokeTestVideoEncoder(hevcP60)));
    const hevcP120 = hasVE ? await findSupportedHevcCodec(width, height, 120, hevcBr120, res) : null;
    const hevcFps120 = Boolean(hevcP120 && (await smokeTestVideoEncoder(hevcP120)));

    if (h264Fps30 || h264Fps60 || h264Fps120) h264Supported = true;
    if (hevcFps30 || hevcFps60 || hevcFps120) hevcSupported = true;

    const fallback30 = !h264Fps30 && !hevcFps30 && hasVE
      ? Boolean(await findWorkingMp4VideoCodec(width, height, 30, br30, res, "auto"))
      : false;
    const fallback60 = !h264Fps60 && !hevcFps60 && hasVE
      ? Boolean(await findWorkingMp4VideoCodec(width, height, 60, br60, res, "auto"))
      : false;
    const fallback120 = !h264Fps120 && !hevcFps120 && hasVE
      ? Boolean(await findWorkingMp4VideoCodec(width, height, 120, br120, res, "auto"))
      : false;

    const fps30 = h264Fps30 || hevcFps30 || fallback30;
    const fps60 = h264Fps60 || hevcFps60 || fallback60;
    const fps120 = h264Fps120 || hevcFps120 || fallback120;
    if (fps30 || fps60 || fps120) webCodecsVideo = true;
    resolutions.push({
      resolution: res,
      width,
      height,
      fps30,
      fps60,
      fps120,
      h264Fps30,
      h264Fps60,
      h264Fps120,
      hevcFps30,
      hevcFps60,
      hevcFps120,
    });
  }

  const hasMR = typeof MediaRecorder !== "undefined";
  const mediaRecorderMp4 =
    hasMR &&
    ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4"].some(
      (m) => {
        try {
          return MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      }
    );
  const mediaRecorderWebm =
    hasMR &&
    ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].some(
      (m) => {
        try {
          return MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      }
    );

  let preferredEngine: ExportEngineKind = "mediarecorder_webm";
  if (webCodecsVideo) preferredEngine = "webcodecs_mp4";
  else if (mediaRecorderMp4) preferredEngine = "mediarecorder_mp4";

  return {
    webCodecsVideo,
    webCodecsAudioAac,
    webCodecsAudioOpus,
    h264Supported,
    hevcSupported,
    mediaRecorderMp4,
    mediaRecorderWebm,
    opfsAvailable: storage.opfsAvailable,
    opfsWritable: storage.opfsWritable,
    preferredEngine,
    resolutions,
    storageQuotaBytes: storage.quotaBytes,
    storageUsageBytes: storage.usageBytes,
    storageFreeBytes: storage.freeBytes,
    isAndroid,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) {
    throw new DOMException("خروجی توسط کاربر لغو شد.", "AbortError");
  }
}

async function createDetachedVideoDecoder(objectUrl: string): Promise<HTMLVideoElement> {
  const vid = document.createElement("video");
  vid.src = objectUrl;
  vid.muted = true; // Visual decode only; audio is mixed offline via OfflineAudioContext
  vid.playsInline = true;
  vid.preload = "auto";
  vid.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, 8000);
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("بارگذاری فایل ویدیو برای رندر ناموفق بود."));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      vid.removeEventListener("loadeddata", onLoaded);
      vid.removeEventListener("error", onError);
    };
    vid.addEventListener("loadeddata", onLoaded);
    vid.addEventListener("error", onError);
    vid.load();
  });
  return vid;
}

async function seekVideoExact(
  vid: HTMLVideoElement,
  targetTime: number,
  timeoutMs = 1800
): Promise<void> {
  const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : targetTime + 1;
  const clamped = Math.max(0, Math.min(Math.max(0, dur - 0.015), targetTime));
  if (Math.abs(vid.currentTime - clamped) < 0.008 && vid.readyState >= 2) {
    return;
  }
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      vid.removeEventListener("seeked", done);
      resolve();
    }, timeoutMs);
    const done = () => {
      window.clearTimeout(timer);
      vid.removeEventListener("seeked", done);
      resolve();
    };
    vid.addEventListener("seeked", done);
    vid.currentTime = clamped;
  });
}

async function waitForImageAssetsReady(state: EditorState) {
  const urls = state.memeEvents
    .map((m) => m.customImageUrl)
    .filter((u): u is string => Boolean(u));
  if (urls.length === 0) return;
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );
}

/**
 * Feeds a planar stereo AudioBuffer into a WebCodecs AudioEncoder in clean chunks.
 */
async function encodeAudioBufferToMuxer(
  encoder: AudioEncoder,
  audioBuffer: AudioBuffer,
  signal: AbortSignal
): Promise<void> {
  const sampleRate = audioBuffer.sampleRate;
  const channels = audioBuffer.numberOfChannels;
  const totalFrames = audioBuffer.length;
  const chunkFrames = 1024;
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = channels > 1 ? audioBuffer.getChannelData(1) : ch0;

  for (let offset = 0; offset < totalFrames; offset += chunkFrames) {
    throwIfAborted(signal);
    const frameCount = Math.min(chunkFrames, totalFrames - offset);
    const planar = new Float32Array(frameCount * 2);
    planar.set(ch0.subarray(offset, offset + frameCount), 0);
    planar.set(ch1.subarray(offset, offset + frameCount), frameCount);

    const timestampUs = Math.round((offset / sampleRate) * 1_000_000);
    const audioData = new AudioData({
      format: "f32-planar",
      sampleRate,
      numberOfFrames: frameCount,
      numberOfChannels: 2,
      timestamp: timestampUs,
      data: planar,
    });
    encoder.encode(audioData);
    audioData.close();

    // Prevent encoder queue buildup on mobile/Android
    if (encoder.encodeQueueSize > 16) {
      await sleep(4);
    }
  }
}

export interface RunRealExportParams {
  projectName: string;
  aspectRatio: AspectRatio;
  channelMode: ChannelModeId;
  settings: ExportSettings;
  capabilities: ExportCapabilities;
  editorState: EditorState;
  isDemoMode: boolean;
  isDemoFacecam: boolean;
  mainVideoUrl: string | null;
  mainVideoBlob: Blob | null;
  facecamUrl: string | null;
  facecamBlob: Blob | null;
  facecamConfig: FacecamConfig;
  sourceSize?: { width: number; height: number } | null;
  resolveAudioClipBlob?: (clip: NonNullable<EditorState["audioClips"]>[number]) => Promise<Blob | null>;
  resolveBrollClipBlob?: (clip: NonNullable<EditorState["videoOverlayClips"]>[number]) => Promise<Blob | null>;
  resolveCustomSfxBlob?: (sfx: EditorState["sfxEvents"][number]) => Promise<Blob | null>;
  signal: AbortSignal;
  onProgress: (info: ExportProgressInfo) => void;
}

async function probeExportedDurationSec(blobUrl: string): Promise<number | null> {
  return await new Promise<number | null>((resolve) => {
    const vid = document.createElement("video");
    vid.preload = "metadata";
    vid.muted = true;
    const cleanup = () => {
      window.clearTimeout(timer);
      vid.removeEventListener("loadedmetadata", onLoaded);
      vid.removeEventListener("error", onError);
      vid.src = "";
      vid.load();
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 5000);
    const onLoaded = () => {
      const d = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : null;
      cleanup();
      resolve(d);
    };
    const onError = () => {
      cleanup();
      resolve(null);
    };
    vid.addEventListener("loadedmetadata", onLoaded);
    vid.addEventListener("error", onError);
    vid.src = blobUrl;
  });
}

export async function runRealVideoExport(
  params: RunRealExportParams
): Promise<ExportResultInfo> {
  const startWall = performance.now();
  const { settings, capabilities, editorState, signal, onProgress } = params;
  const { width, height } = computeOutputDimensions(
    params.aspectRatio,
    settings.resolution,
    params.sourceSize
  );

  const timelineMap = buildOutputTimelineMap(editorState.segments);
  if (timelineMap.entries.length === 0 || timelineMap.totalDuration < 0.1) {
    throw new Error("هیچ بخش فعالی برای خروجی گرفتن روی تایم‌لاین وجود ندارد.");
  }

  const totalDuration = timelineMap.totalDuration;
  const requestedCodec: ExportCodec = settings.codec ?? "auto";
  const resolvedRates = resolveEffectiveExportBitrates({
    durationSec: totalDuration,
    width,
    height,
    resolution: settings.resolution,
    fps: settings.fps,
    quality: settings.quality,
    codec: requestedCodec,
    mode: settings.mode,
    targetSizeGb: settings.targetSizeGb,
    customVideoBitrateMbps: settings.customVideoBitrateMbps,
    audioBitrateKbps: settings.audioBitrateKbps,
    includeAudio: settings.includeAudio,
    sourceSize: params.sourceSize,
  });
  const videoBitrate = resolvedRates.videoBitrateBps;
  const audioBitrate = resolvedRates.audioBitrateBps;
  const estimatedBytes = resolvedRates.estimatedBytes;

  const storageCheck = validateStorageForExport(
    estimatedBytes,
    capabilities.storageFreeBytes
  );
  if (!storageCheck.ok) {
    throw new Error(storageCheck.warning || "فضای ذخیره‌سازی دستگاه کافی نیست.");
  }

  const filename = buildExportFilename(
    params.projectName,
    settings.format,
    settings.resolution,
    requestedCodec === "hevc" ? "hevc" : undefined
  );

  onProgress({
    phase: "preparing",
    percent: 2,
    renderedFrames: 0,
    totalFrames: Math.max(1, Math.ceil(totalDuration * settings.fps)),
    elapsedSec: 0,
    etaSec: null,
    bytesWritten: 0,
    message: "در حال بررسی کدک‌ها و آماده‌سازی بوم رندر...",
  });

  await waitForImageAssetsReady(editorState);
  throwIfAborted(signal);

  const wantMp4WebCodecs =
    settings.format === "mp4" && capabilities.webCodecsVideo;

  const combinedWarnings: string[] = [];
  if (storageCheck.warning) combinedWarnings.push(storageCheck.warning);
  if (resolvedRates.warning) combinedWarnings.push(resolvedRates.warning);

  if (wantMp4WebCodecs) {
    return await exportWithWebCodecsMp4({
      ...params,
      width,
      height,
      videoBitrate,
      audioBitrate,
      requestedCodec,
      timelineMap,
      estimatedBytes,
      filename,
      startWall,
      initialWarnings: combinedWarnings,
    });
  }

  // Honest MediaRecorder fallback when WebCodecs H.264/HEVC is unavailable on device
  return await exportWithMediaRecorderFallback({
    ...params,
    width,
    height,
    videoBitrate,
    audioBitrate,
    estimatedBytes,
    timelineMap,
    filename,
    startWall,
    initialWarnings: combinedWarnings,
  });
}

interface InternalWebCodecsParams extends RunRealExportParams {
  width: number;
  height: number;
  videoBitrate: number;
  audioBitrate: number;
  requestedCodec: ExportCodec;
  timelineMap: ReturnType<typeof buildOutputTimelineMap>;
  estimatedBytes: number;
  filename: string;
  startWall: number;
  initialWarnings: string[];
}

async function exportWithWebCodecsMp4(
  p: InternalWebCodecsParams
): Promise<ExportResultInfo> {
  const { width, height, videoBitrate, audioBitrate, requestedCodec, settings, timelineMap, signal } = p;
  const totalDuration = timelineMap.totalDuration;
  const totalFrames = Math.max(1, Math.ceil(totalDuration * settings.fps));
  const warnings: string[] = [...p.initialWarnings];

  const selectedCodec = await findWorkingMp4VideoCodec(
    width,
    height,
    settings.fps,
    videoBitrate,
    settings.resolution,
    requestedCodec
  );
  if (!selectedCodec) {
    throw new Error(
      requestedCodec === "hevc"
        ? `رمزگذار H.265 / HEVC برای ${settings.resolution} (${width}×${height}) در ${settings.fps} FPS روی این مرورگر پشتیبانی نمی‌شود. کدک H.264 را انتخاب کنید.`
        : `هیچ رمزگذار فعال MP4 (H.264/H.265/VP9/AV1) برای وضوح ${settings.resolution} (${width}×${height}) در ${settings.fps} FPS روی این دستگاه پاسخ نداد.`
    );
  }
  const videoCodec = selectedCodec.webCodecsString;
  if (selectedCodec.isFallback) {
    warnings.push(
      `رمزگذار H.264 در این مرورگر پاسخ نداد؛ ویدیو با کدک استاندارد ${selectedCodec.label} درون فایل MP4 رمزگذاری شد.`
    );
  }

  // Choose audio codec: prefer AAC (mp4a.40.2), fallback honestly to Opus-in-MP4
  let audioCodecKind: "aac" | "opus" | null = null;
  let audioCodecString = "none";
  if (settings.includeAudio) {
    if (p.capabilities.webCodecsAudioAac) {
      audioCodecKind = "aac";
      audioCodecString = "mp4a.40.2";
    } else if (p.capabilities.webCodecsAudioOpus) {
      audioCodecKind = "opus";
      audioCodecString = "opus";
      warnings.push(
        "مرورگر فعلی رمزگذار داخلی AAC ندارد؛ صدا با استاندارد Opus درون فایل MP4 بسته‌بندی شد."
      );
    } else {
      warnings.push("رمزگذار صوتی در مرورگر در دسترس نیست؛ ویدیو بدون صدا ساخته می‌شود.");
    }
  }

  // Use OPFS temporary streaming file when large (> 120MB) or long-form (> 5 min) so RAM stays bounded
  const useOpfsStream =
    p.capabilities.opfsWritable &&
    (p.estimatedBytes > 120 * 1024 * 1024 || totalDuration > 300);
  let tempFile: Awaited<ReturnType<typeof createTempExportFile>> = null;
  let writeChain: Promise<void> = Promise.resolve();
  let streamWriteError: Error | null = null;
  let target: ArrayBufferTarget | StreamTarget;

  if (useOpfsStream) {
    tempFile = await createTempExportFile(`export-${Date.now()}.mp4`);
    if (tempFile) {
      target = new StreamTarget({
        onData: (data, position) => {
          const copy = new Uint8Array(data);
          writeChain = writeChain
            .then(() => tempFile!.writable.write({ type: "write", position, data: copy }))
            .catch((err) => {
              streamWriteError =
                err instanceof Error ? err : new Error("خطا در نوشتن فایل موقت OPFS.");
            });
        },
        chunked: true,
        chunkSize: 4 * 1024 * 1024,
      });
    } else {
      target = new ArrayBufferTarget();
    }
  } else {
    target = new ArrayBufferTarget();
  }

  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;
  let mainDecoder: HTMLVideoElement | null = null;
  let fcDecoder: HTMLVideoElement | null = null;
  const brollDecoders = new Map<string, HTMLVideoElement>();
  let encoderFailure: Error | null = null;
  let bytesWritten = 0;

  try {
    const muxer = new Muxer({
      target,
      video: {
        codec: selectedCodec.muxerCodec,
        width,
        height,
        frameRate: settings.fps,
      },
      audio: audioCodecKind
        ? {
            codec: audioCodecKind,
            numberOfChannels: 2,
            sampleRate: 48000,
          }
        : undefined,
      fastStart: useOpfsStream && tempFile ? "fragmented" : "in-memory",
      firstTimestampBehavior: "offset",
    });

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          bytesWritten += chunk.byteLength;
          muxer.addVideoChunk(chunk, meta);
        } catch (err) {
          encoderFailure = err instanceof Error ? err : new Error(String(err));
        }
      },
      error: (err) => {
        encoderFailure = new Error(`خطای رمزگذاری تصویر: ${err.message}`);
      },
    });

    videoEncoder.configure({
      codec: videoCodec,
      width,
      height,
      bitrate: videoBitrate,
      framerate: settings.fps,
    });

    if (audioCodecKind) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          try {
            bytesWritten += chunk.byteLength;
            muxer.addAudioChunk(chunk, meta);
          } catch (err) {
            encoderFailure = err instanceof Error ? err : new Error(String(err));
          }
        },
        error: (err) => {
          encoderFailure = new Error(`خطای رمزگذاری صدا: ${err.message}`);
        },
      });
      audioEncoder.configure({
        codec: audioCodecString,
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: audioBitrate,
      });
    }

    // 1. Offline sample-accurate audio mix & encode
    if (audioEncoder) {
      p.onProgress({
        phase: "audio",
        percent: 6,
        renderedFrames: 0,
        totalFrames,
        elapsedSec: (performance.now() - p.startWall) / 1000,
        etaSec: null,
        message: "در حال میکس دقیق صدا، فیس‌کم و افکت‌های صوتی...",
      });
      const mixed = await mixExportAudioBuffer({
        entries: timelineMap.entries,
        totalDuration,
        sampleRate: 48000,
        mainVideoBlob: p.mainVideoBlob,
        facecamBlob: p.facecamBlob,
        facecamConfig: p.facecamConfig,
        isDemoMode: p.isDemoMode,
        isDemoFacecam: p.isDemoFacecam,
        sfxEvents: p.editorState.sfxEvents,
        audioClips: p.editorState.audioClips,
        tracks: p.editorState.tracks,
        brollClips: p.editorState.videoOverlayClips,
        resolveAudioClipBlob: p.resolveAudioClipBlob,
        resolveBrollClipBlob: p.resolveBrollClipBlob,
        resolveCustomSfxBlob: p.resolveCustomSfxBlob,
        signal,
      });
      warnings.push(...mixed.warnings);
      await encodeAudioBufferToMuxer(audioEncoder, mixed.audioBuffer, signal);
      await audioEncoder.flush();
      if (encoderFailure) throw encoderFailure;
    }

    // 2. Prepare detached ORIGINAL-QUALITY video decoders (never proxy, never preview monitor!)
    if (!p.isDemoMode && p.mainVideoUrl) {
      mainDecoder = await createDetachedVideoDecoder(p.mainVideoUrl);
    }
    if (!p.isDemoFacecam && p.facecamConfig.enabled && p.facecamUrl) {
      fcDecoder = await createDetachedVideoDecoder(p.facecamUrl);
    }
    for (const clip of p.editorState.videoOverlayClips || []) {
      if (!clip.isDemoPattern && clip.objectUrl) {
        try {
          brollDecoders.set(clip.id, await createDetachedVideoDecoder(clip.objectUrl));
        } catch {
          warnings.push(`ویدیوی لایه دوم «${clip.name}» بارگذاری نشد.`);
        }
      }
    }

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = width;
    exportCanvas.height = height;
    const offscreenCanvas = document.createElement("canvas");
    offscreenCanvas.width = width;
    offscreenCanvas.height = height;
    const ctx = exportCanvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("ایجاد بوم رندر خروجی ناموفق بود.");

    const frameDurationUs = Math.round(1_000_000 / settings.fps);
    const keyframeInterval = settings.fps * 2; // 2-second GOP for smooth YouTube seeking
    const videoStartWall = performance.now();

    // 3. Deterministic frame-by-frame offline render loop (no dropped frames, exact CFR timestamps!)
    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      throwIfAborted(signal);
      if (encoderFailure) throw encoderFailure;

      const outTime = frameIdx / settings.fps;
      const resolved = resolveOutputTime(timelineMap.entries, outTime);
      if (!resolved) continue;

      if (mainDecoder) {
        await seekVideoExact(mainDecoder, resolved.sourceTime);
      }
      if (fcDecoder && p.facecamConfig.enabled && resolved.segment.camMode !== "gameplay_full") {
        await seekVideoExact(
          fcDecoder,
          resolved.sourceTime + (p.facecamConfig.offsetSeconds || 0)
        );
      }

      for (const clip of p.editorState.videoOverlayClips || []) {
        const bDec = brollDecoders.get(clip.id);
        if (bDec && resolved.sourceTime >= clip.start && resolved.sourceTime <= clip.end) {
          await seekVideoExact(bDec, clip.trimStart + (resolved.sourceTime - clip.start));
        }
      }

      renderCompositeFrame({
        ctx,
        width,
        height,
        sourceTime: resolved.sourceTime,
        videoEl: mainDecoder,
        isDemoMode: p.isDemoMode,
        channelMode: p.channelMode,
        segment: resolved.segment,
        memes: p.editorState.memeEvents,
        texts: p.editorState.textOverlays,
        offscreenCanvas,
        facecamEl: fcDecoder,
        facecamConfig: p.facecamConfig,
        isDemoFacecam: p.isDemoFacecam,
        tracks: p.editorState.tracks,
        brollClips: p.editorState.videoOverlayClips,
        brollVideoMap: brollDecoders,
        animatedOverlays: p.editorState.animatedOverlays,
        fxClips: p.editorState.fxClips,
        transitionClips: p.editorState.transitionClips,
        aevfxClips: p.editorState.aevfxClips,
      });

      const frame = new VideoFrame(exportCanvas, {
        timestamp: frameIdx * frameDurationUs,
        duration: frameDurationUs,
      });
      videoEncoder.encode(frame, { keyFrame: frameIdx % keyframeInterval === 0 });
      frame.close(); // Immediate GPU/RAM cleanup

      // Backpressure + stall watchdog so software encoders & Android devices never hang
      const backpressureStart = performance.now();
      while (videoEncoder.encodeQueueSize > 4) {
        throwIfAborted(signal);
        if (encoderFailure) throw encoderFailure;
        if (performance.now() - backpressureStart > 35_000) {
          throw new Error("رمزگذار ویدیو متوقف شد. وضوح یا نرخ فریم را کاهش دهید و دوباره امتحان کنید.");
        }
        await sleep(10);
      }

      // Yield frequently so UI cancel button & progress bar stay responsive
      if (frameIdx % 2 === 0 || frameIdx === totalFrames - 1) {
        const elapsedSec = (performance.now() - p.startWall) / 1000;
        const renderElapsed = (performance.now() - videoStartWall) / 1000;
        const fpsActual = (frameIdx + 1) / Math.max(0.05, renderElapsed);
        const remainingFrames = totalFrames - (frameIdx + 1);
        const etaSec = Math.max(0, remainingFrames / Math.max(0.1, fpsActual));
        const pct = 10 + ((frameIdx + 1) / totalFrames) * 82;
        p.onProgress({
          phase: "video",
          percent: Math.min(92, pct),
          renderedFrames: frameIdx + 1,
          totalFrames,
          elapsedSec,
          etaSec,
          speedFps: fpsActual,
          bytesWritten,
          message: `در حال رندر فریم ${frameIdx + 1} از ${totalFrames}...`,
        });
        await sleep(0);
      }
    }

    throwIfAborted(signal);
    p.onProgress({
      phase: "muxing",
      percent: 94,
      renderedFrames: totalFrames,
      totalFrames,
      elapsedSec: (performance.now() - p.startWall) / 1000,
      etaSec: 1,
      bytesWritten,
      message: "در حال بسته‌بندی نهایی کانتینر MP4...",
    });

    await videoEncoder.flush();
    if (encoderFailure) throw encoderFailure;
    muxer.finalize();

    let finalBlob: Blob;
    let cleanupTempFile: (() => Promise<void>) | undefined;
    if (tempFile) {
      await writeChain;
      if (streamWriteError) throw streamWriteError;
      await tempFile.writable.close();
      const rawFile = await tempFile.getFile();
      finalBlob = new Blob([rawFile], { type: "video/mp4" });
      // Defer OPFS deletion until caller finishes download/revokes URL (prevents multi-GB Blob race!)
      const activeTemp = tempFile;
      cleanupTempFile = () => activeTemp.cleanup();
      tempFile = null;
    } else {
      const buffer = (target as ArrayBufferTarget).buffer;
      finalBlob = new Blob([buffer], { type: "video/mp4" });
    }

    // 4. Deep validation of exported MP4 structure (ftyp, moov/moof, mdat, tracks, duration, size)
    p.onProgress({
      phase: "verifying",
      percent: 98,
      renderedFrames: totalFrames,
      totalFrames,
      elapsedSec: (performance.now() - p.startWall) / 1000,
      etaSec: 0,
      bytesWritten: finalBlob.size,
      message: "در حال اعتبارسنجی ساختار، ایندکس و مدت فایل MP4...",
    });

    const sampleCap = 256 * 1024;
    const headBytes = new Uint8Array(
      await finalBlob.slice(0, Math.min(finalBlob.size, sampleCap)).arrayBuffer()
    );
    const tailBytes =
      finalBlob.size > sampleCap
        ? new Uint8Array(
            await finalBlob.slice(Math.max(0, finalBlob.size - sampleCap), finalBlob.size).arrayBuffer()
          )
        : undefined;
    const url = URL.createObjectURL(finalBlob);
    const probedDurationSec = await probeExportedDurationSec(url);
    const validationReport = validateExportOutput({
      format: "mp4",
      headBytes,
      tailBytes,
      sizeBytes: finalBlob.size,
      estimatedBytes: p.estimatedBytes,
      expectedDurationSec: totalDuration,
      probedDurationSec,
      hasVideoTrack: true,
      hasAudioTrack: Boolean(audioCodecKind),
      expectAudio: settings.includeAudio,
    });
    if (!validationReport.valid) {
      URL.revokeObjectURL(url);
      if (cleanupTempFile) await cleanupTempFile().catch(() => {});
      throw new Error(validationReport.reason || "اعتبارسنجی فایل خروجی MP4 ناموفق بود.");
    }

    const totalElapsedSec = (performance.now() - p.startWall) / 1000;
    p.onProgress({
      phase: "done",
      percent: 100,
      renderedFrames: totalFrames,
      totalFrames,
      elapsedSec: totalElapsedSec,
      etaSec: 0,
      bytesWritten: finalBlob.size,
      message: "خروجی MP4 با موفقیت ساخته و اعتبارسنجی شد.",
    });

    return {
      blob: finalBlob,
      url,
      filename: p.filename,
      format: "mp4",
      engine: "webcodecs_mp4",
      width,
      height,
      fps: settings.fps,
      durationSec: validationReport.durationSec,
      sizeBytes: finalBlob.size,
      estimatedBytes: p.estimatedBytes,
      targetVideoBitrateBps: videoBitrate,
      targetAudioBitrateBps: audioCodecKind ? audioBitrate : 0,
      codecRequested: requestedCodec,
      elapsedSec: totalElapsedSec,
      videoCodec,
      audioCodec: audioCodecString,
      verified: true,
      verificationNote: validationReport.reason,
      validationReport,
      warning: warnings.length > 0 ? warnings.join(" ") : undefined,
      cleanupTempFile,
    };
  } catch (err) {
    if (tempFile) {
      await tempFile.writable.abort().catch(() => {});
      await tempFile.cleanup().catch(() => {});
    }
    throw err;
  } finally {
    try {
      if (videoEncoder && videoEncoder.state !== "closed") videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== "closed") audioEncoder.close();
    } catch {
      // ignore
    }
    if (mainDecoder) {
      mainDecoder.pause();
      mainDecoder.src = "";
      mainDecoder.load();
    }
    if (fcDecoder) {
      fcDecoder.pause();
      fcDecoder.src = "";
      fcDecoder.load();
    }
    for (const dec of brollDecoders.values()) {
      dec.pause();
      dec.src = "";
      dec.load();
    }
    brollDecoders.clear();
  }
}

interface InternalFallbackParams extends RunRealExportParams {
  width: number;
  height: number;
  videoBitrate: number;
  audioBitrate: number;
  estimatedBytes: number;
  timelineMap: ReturnType<typeof buildOutputTimelineMap>;
  filename: string;
  startWall: number;
  initialWarnings: string[];
}

async function exportWithMediaRecorderFallback(
  p: InternalFallbackParams
): Promise<ExportResultInfo> {
  const { width, height, settings, timelineMap, signal } = p;
  const wantMp4 = settings.format === "mp4" && p.capabilities.mediaRecorderMp4;
  const actualFormat = wantMp4 ? "mp4" : "webm";
  const mimeCandidates = wantMp4
    ? ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4"]
    : ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

  const mimeType =
    mimeCandidates.find((m) => {
      try {
        return MediaRecorder.isTypeSupported(m);
      } catch {
        return false;
      }
    }) || "";

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("خطا در آماده‌سازی بوم رندر.");

  let mainDecoder: HTMLVideoElement | null = null;
  let fcDecoder: HTMLVideoElement | null = null;
  let audioCtx: AudioContext | null = null;

  try {
    const stream = canvas.captureStream(settings.fps);
    if (settings.includeAudio) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const mixed = await mixExportAudioBuffer({
        entries: timelineMap.entries,
        totalDuration: timelineMap.totalDuration,
        sampleRate: audioCtx.sampleRate,
        mainVideoBlob: p.mainVideoBlob,
        facecamBlob: p.facecamBlob,
        facecamConfig: p.facecamConfig,
        isDemoMode: p.isDemoMode,
        isDemoFacecam: p.isDemoFacecam,
        sfxEvents: p.editorState.sfxEvents,
        audioClips: p.editorState.audioClips,
        tracks: p.editorState.tracks,
        brollClips: p.editorState.videoOverlayClips,
        resolveAudioClipBlob: p.resolveAudioClipBlob,
        resolveBrollClipBlob: p.resolveBrollClipBlob,
        resolveCustomSfxBlob: p.resolveCustomSfxBlob,
        signal,
      });
      const src = audioCtx.createBufferSource();
      src.buffer = mixed.audioBuffer;
      src.connect(dest);
      dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      src.start();
    }

    if (!p.isDemoMode && p.mainVideoUrl) {
      mainDecoder = await createDetachedVideoDecoder(p.mainVideoUrl);
    }
    if (!p.isDemoFacecam && p.facecamConfig.enabled && p.facecamUrl) {
      fcDecoder = await createDetachedVideoDecoder(p.facecamUrl);
    }

    const recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType, videoBitsPerSecond: p.videoBitrate } : undefined
    );
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    const stopped = new Promise<Blob>((resolve) => {
      recorder.onstop = () =>
        resolve(new Blob(chunks, { type: mimeType || `video/${actualFormat}` }));
    });

    recorder.start(250);
    const totalDur = timelineMap.totalDuration;
    const totalFrames = Math.max(1, Math.ceil(totalDur * settings.fps));
    const renderStart = performance.now();

    while (true) {
      throwIfAborted(signal);
      const elapsed = (performance.now() - renderStart) / 1000;
      if (elapsed >= totalDur) break;

      const resolved = resolveOutputTime(timelineMap.entries, elapsed);
      if (resolved) {
        if (mainDecoder && Math.abs(mainDecoder.currentTime - resolved.sourceTime) > 0.25) {
          mainDecoder.currentTime = resolved.sourceTime;
        }
        if (fcDecoder && p.facecamConfig.enabled) {
          const fcT = resolved.sourceTime + (p.facecamConfig.offsetSeconds || 0);
          if (Math.abs(fcDecoder.currentTime - fcT) > 0.25) {
            fcDecoder.currentTime = Math.max(0, fcT);
          }
        }
        renderCompositeFrame({
          ctx,
          width,
          height,
          sourceTime: resolved.sourceTime,
          videoEl: mainDecoder,
          isDemoMode: p.isDemoMode,
          channelMode: p.channelMode,
          segment: resolved.segment,
          memes: p.editorState.memeEvents,
          texts: p.editorState.textOverlays,
          offscreenCanvas: offscreen,
          facecamEl: fcDecoder,
          facecamConfig: p.facecamConfig,
          isDemoFacecam: p.isDemoFacecam,
          tracks: p.editorState.tracks,
          brollClips: p.editorState.videoOverlayClips,
          animatedOverlays: p.editorState.animatedOverlays,
          fxClips: p.editorState.fxClips,
          transitionClips: p.editorState.transitionClips,
          aevfxClips: p.editorState.aevfxClips,
        });
      }

      const renderedFrames = Math.min(totalFrames, Math.floor(elapsed * settings.fps));
      p.onProgress({
        phase: "video",
        percent: Math.min(95, (elapsed / totalDur) * 95),
        renderedFrames,
        totalFrames,
        elapsedSec: (performance.now() - p.startWall) / 1000,
        etaSec: Math.max(0, totalDur - elapsed),
        message: "در حال ضبط ویدیو با موتور سازگاری مرورگر...",
      });
      await sleep(1000 / settings.fps);
    }

    recorder.stop();
    const blob = await stopped;
    const header = new Uint8Array(await blob.slice(0, 64 * 1024).arrayBuffer());
    const url = URL.createObjectURL(blob);
    const probedDurationSec = await probeExportedDurationSec(url);
    const validationReport = validateExportOutput({
      format: actualFormat,
      headBytes: header,
      sizeBytes: blob.size,
      estimatedBytes: p.estimatedBytes,
      expectedDurationSec: totalDur,
      probedDurationSec,
      hasVideoTrack: true,
      hasAudioTrack: settings.includeAudio,
      expectAudio: settings.includeAudio,
    });
    if (!validationReport.valid) {
      URL.revokeObjectURL(url);
      throw new Error(validationReport.reason || "اعتبارسنجی فایل خروجی ناموفق بود.");
    }

    const totalElapsedSec = (performance.now() - p.startWall) / 1000;
    p.onProgress({
      phase: "done",
      percent: 100,
      renderedFrames: totalFrames,
      totalFrames,
      elapsedSec: totalElapsedSec,
      etaSec: 0,
      bytesWritten: blob.size,
      message: "خروجی ویدیو آماده و اعتبارسنجی شد.",
    });

    return {
      blob,
      url,
      filename: buildExportFilename(p.projectName, actualFormat, settings.resolution),
      format: actualFormat,
      engine: wantMp4 ? "mediarecorder_mp4" : "mediarecorder_webm",
      width,
      height,
      fps: settings.fps,
      durationSec: validationReport.durationSec,
      sizeBytes: blob.size,
      estimatedBytes: p.estimatedBytes,
      targetVideoBitrateBps: p.videoBitrate,
      targetAudioBitrateBps: settings.includeAudio ? p.audioBitrate : 0,
      elapsedSec: totalElapsedSec,
      videoCodec: mimeType || actualFormat,
      audioCodec: settings.includeAudio ? "browser-default" : "none",
      verified: true,
      verificationNote: validationReport.reason,
      validationReport,
      warning: [
        "این مرورگر از WebCodecs پشتیبانی نکرد؛ خروجی با موتور جایگزین MediaRecorder ساخته شد.",
        ...p.initialWarnings,
      ].join(" "),
    };
  } finally {
    if (audioCtx) await audioCtx.close().catch(() => {});
    if (mainDecoder) {
      mainDecoder.pause();
      mainDecoder.src = "";
    }
    if (fcDecoder) {
      fcDecoder.pause();
      fcDecoder.src = "";
    }
  }
}
