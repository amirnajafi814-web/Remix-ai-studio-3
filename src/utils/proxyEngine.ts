import { Muxer, StreamTarget } from "mp4-muxer";
import type {
  ChannelModeId,
  ProxyMediaRecord,
  ProxyQuality,
  ProxyResolution,
} from "../types/editor";
import { drawDemoSourceFrame } from "./demoCanvas";
import {
  estimateProxySizeBytes,
  getProxyBitrate,
  getProxyDimensions,
} from "./multitrackOps";
import {
  createProxyOpfsWriter,
  estimateDeviceStorage,
} from "./projectStorage";

export interface ProxyGenerationParams {
  mediaId: string;
  sourceName: string;
  sourceKind: "main_video" | "facecam_video" | "broll_video";
  sourceObjectUrl: string | null;
  sourceSizeBytes: number;
  sourceWidth: number;
  sourceHeight: number;
  sourceDurationSec: number;
  isDemoSource?: boolean;
  channelMode?: ChannelModeId;
  resolution: ProxyResolution;
  quality: ProxyQuality;
  signal: AbortSignal;
  onProgress: (record: ProxyMediaRecord) => void;
}

export interface ProxyGenerationResult {
  record: ProxyMediaRecord;
  proxyFile: File | null;
  proxyUrl: string | null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) {
    throw new DOMException("ساخت پروکسی لغو شد.", "AbortError");
  }
}

async function pickProxyVideoCodec(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<{ muxerCodec: "avc" | "vp9"; codec: string } | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
    return null;
  }
  const candidates: Array<{ muxerCodec: "avc" | "vp9"; codec: string }> = [
    { muxerCodec: "avc", codec: "avc1.42001f" },
    { muxerCodec: "avc", codec: "avc1.4d0028" },
    { muxerCodec: "vp9", codec: "vp09.00.10.08" },
  ];
  for (const c of candidates) {
    try {
      const sup = await VideoEncoder.isConfigSupported({
        codec: c.codec,
        width,
        height,
        bitrate,
        framerate: fps,
        latencyMode: "realtime",
      });
      if (sup.supported) return c;
    } catch {
      // try next
    }
  }
  return null;
}

async function createDetachedProxyVideo(url: string): Promise<HTMLVideoElement> {
  const vid = document.createElement("video");
  vid.src = url;
  vid.muted = true;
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
      reject(new Error("بارگذاری فایل اصلی برای ساخت پروکسی ناموفق بود."));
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

async function seekExact(vid: HTMLVideoElement, time: number): Promise<void> {
  const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : time + 1;
  const clamped = Math.max(0, Math.min(Math.max(0, dur - 0.02), time));
  if (Math.abs(vid.currentTime - clamped) < 0.02 && vid.readyState >= 2) return;
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      vid.removeEventListener("seeked", done);
      resolve();
    }, 1500);
    const done = () => {
      window.clearTimeout(timer);
      vid.removeEventListener("seeked", done);
      resolve();
    };
    vid.addEventListener("seeked", done);
    vid.currentTime = clamped;
  });
}

/**
 * Generates a lightweight streaming proxy inside OPFS without loading the original
 * video into RAM and without ever modifying or duplicating the original file.
 * If hardware/codec/storage constraints prevent safe generation, returns an honest
 * unsupported/interrupted status without freezing the UI.
 */
export async function generateStreamingVideoProxy(
  params: ProxyGenerationParams
): Promise<ProxyGenerationResult> {
  const {
    mediaId,
    sourceName,
    sourceKind,
    sourceObjectUrl,
    sourceSizeBytes,
    sourceWidth,
    sourceHeight,
    sourceDurationSec,
    isDemoSource,
    channelMode,
    resolution,
    quality,
    signal,
    onProgress,
  } = params;

  const baseRecord: ProxyMediaRecord = {
    mediaId,
    sourceName,
    sourceKind,
    sourceSizeBytes,
    sourceWidth,
    sourceHeight,
    sourceDurationSec,
    status: "generating",
    resolution,
    quality,
    progress: 0,
    updatedAt: Date.now(),
  };

  onProgress(baseRecord);

  // Guard 1: Check device storage capacity before starting streaming proxy write
  const storage = await estimateDeviceStorage();
  const estBytes = estimateProxySizeBytes(sourceDurationSec, resolution, quality);
  if (!storage.opfsAvailable || !storage.opfsWritable) {
    const unsupported: ProxyMediaRecord = {
      ...baseRecord,
      status: "unsupported",
      progress: 0,
      message:
        "حافظه جریانی مرورگر (OPFS) روی این دستگاه در دسترس نیست؛ پیش‌نمایش هوشمند بدون ساخت فایل پروکسی فعال می‌ماند.",
      updatedAt: Date.now(),
    };
    onProgress(unsupported);
    return { record: unsupported, proxyFile: null, proxyUrl: null };
  }
  if (storage.freeBytes !== null && storage.freeBytes < estBytes * 1.25) {
    const noSpace: ProxyMediaRecord = {
      ...baseRecord,
      status: "error",
      progress: 0,
      message: "فضای آزاد دستگاه برای ساخت فایل پروکسی کافی نیست. وضوح پروکسی را روی 360p بگذارید یا کش قبلی را پاک کنید.",
      updatedAt: Date.now(),
    };
    onProgress(noSpace);
    return { record: noSpace, proxyFile: null, proxyUrl: null };
  }

  const { width, height } = getProxyDimensions(resolution, sourceWidth || 1280, sourceHeight || 720);
  const fps = 15; // GOP-friendly lightweight editing proxy frame rate
  const bitrate = getProxyBitrate(resolution, quality);
  const codecPick = await pickProxyVideoCodec(width, height, fps, bitrate);

  if (!codecPick) {
    const unsupported: ProxyMediaRecord = {
      ...baseRecord,
      status: "unsupported",
      progress: 0,
      message:
        "مرورگر فعلی رمزگذار سریع WebCodecs را پشتیبانی نمی‌کند؛ بدون قفل شدن برنامه از پیش‌نمایش سبک بوم استفاده می‌شود.",
      updatedAt: Date.now(),
    };
    onProgress(unsupported);
    return { record: unsupported, proxyFile: null, proxyUrl: null };
  }

  // Guard 2: Extremely long 3-4h sources inside a mobile browser should be chunk-aware and honest
  const safeDuration = Math.max(0.5, sourceDurationSec || 1);
  if (safeDuration > 2400 && typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent)) {
    const honestFallback: ProxyMediaRecord = {
      ...baseRecord,
      status: "unsupported",
      progress: 0,
      message:
        "برای ویدیوهای بالای ۴۰ دقیقه روی موبایل، ساخت پروکسی تمام‌طول داخل مرورگر باعث گرما و فشار به باتری می‌شود. پیش‌نمایش سبک (Lite) به‌صورت زنده فعال است و فایل اصلی محفوظ می‌ماند.",
      updatedAt: Date.now(),
    };
    onProgress(honestFallback);
    return { record: honestFallback, proxyFile: null, proxyUrl: null };
  }

  const proxyKey = `proxy_${mediaId.replace(/[^a-zA-Z0-9_-]/g, "")}_${resolution}_${quality}.mp4`;
  const writer = await createProxyOpfsWriter(proxyKey);
  if (!writer) {
    const errRec: ProxyMediaRecord = {
      ...baseRecord,
      status: "error",
      message: "ایجاد فایل جریانی پروکسی در OPFS ناموفق بود.",
      updatedAt: Date.now(),
    };
    onProgress(errRec);
    return { record: errRec, proxyFile: null, proxyUrl: null };
  }

  let videoEl: HTMLVideoElement | null = null;
  let encoder: VideoEncoder | null = null;
  let writeChain = Promise.resolve();
  let streamErr: Error | null = null;

  try {
    if (!isDemoSource && sourceObjectUrl) {
      videoEl = await createDetachedProxyVideo(sourceObjectUrl);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("ایجاد بوم پروکسی ناموفق بود.");

    const target = new StreamTarget({
      onData: (data, position) => {
        const copy = new Uint8Array(data);
        writeChain = writeChain
          .then(() => writer.writable.write({ type: "write", position, data: copy }))
          .catch((e) => {
            streamErr = e instanceof Error ? e : new Error("خطا در نوشتن پروکسی روی OPFS.");
          });
      },
      chunked: true,
      chunkSize: 1024 * 1024, // 1 MB chunks keep Android RAM footprint tiny
    });

    const muxer = new Muxer({
      target,
      video: {
        codec: codecPick.muxerCodec,
        width,
        height,
        frameRate: fps,
      },
      fastStart: "fragmented",
      firstTimestampBehavior: "offset",
    });

    let encodeErr: Error | null = null;
    encoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          muxer.addVideoChunk(chunk, meta);
        } catch (err) {
          encodeErr = err instanceof Error ? err : new Error(String(err));
        }
      },
      error: (err) => {
        encodeErr = new Error(`خطای رمزگذاری پروکسی: ${err.message}`);
      },
    });
    encoder.configure({
      codec: codecPick.codec,
      width,
      height,
      bitrate,
      framerate: fps,
      latencyMode: "realtime",
    });

    const totalFrames = Math.max(1, Math.ceil(safeDuration * fps));
    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyframeEvery = fps; // 1-second GOP for ultra-snappy timeline scrubbing!

    let lastProgressAt = performance.now();
    let lastYieldAt = performance.now();
    for (let i = 0; i < totalFrames; i++) {
      throwIfAborted(signal);
      if (encodeErr) throw encodeErr;
      if (streamErr) throw streamErr;

      const t = Math.min(safeDuration, i / fps);
      if (isDemoSource || !videoEl) {
        drawDemoSourceFrame(ctx, width, height, t, channelMode || "football");
      } else {
        await seekExact(videoEl, t);
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(videoEl, 0, 0, width, height);
      }

      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i % keyframeEvery === 0 });
      frame.close();

      // Backpressure watchdog so mobile encoders never hang or freeze UI
      const waitStart = performance.now();
      while (encoder.encodeQueueSize > 6) {
        throwIfAborted(signal);
        if (encodeErr) throw encodeErr;
        if (performance.now() - waitStart > 15_000) {
          throw new Error("رمزگذار پروکسی متوقف شد.");
        }
        await sleep(6);
      }

      const now = performance.now();
      if (now - lastProgressAt >= 250 || i === totalFrames - 1) {
        lastProgressAt = now;
        const pct = Math.min(98, Math.round(((i + 1) / totalFrames) * 98));
        onProgress({
          ...baseRecord,
          progress: pct,
          message: `در حال ساخت پروکسی ${resolution} (${i + 1}/${totalFrames} فریم)...`,
          updatedAt: Date.now(),
        });
      }
      if (now - lastYieldAt >= 45 || i === totalFrames - 1) {
        lastYieldAt = now;
        await sleep(0); // Yield regularly so editing UI stays responsive
      }
    }

    throwIfAborted(signal);
    await encoder.flush();
    if (encodeErr) throw encodeErr;
    muxer.finalize();
    await writeChain;
    if (streamErr) throw streamErr;
    await writer.finalize();

    const proxyFile = await writer.getFile();
    const proxyUrl = URL.createObjectURL(proxyFile);
    const doneRecord: ProxyMediaRecord = {
      ...baseRecord,
      status: "ready",
      progress: 100,
      proxyOpfsKey: writer.key,
      proxySizeBytes: proxyFile.size,
      codec: codecPick.codec,
      engine: "webcodecs_mp4",
      message: `پروکسی ${resolution} آماده است (فایل اصلی بدون تغییر حفظ شد).`,
      updatedAt: Date.now(),
    };
    onProgress(doneRecord);
    return { record: doneRecord, proxyFile, proxyUrl };
  } catch (err) {
    await writer.abortAndRemove();
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    const failRecord: ProxyMediaRecord = {
      ...baseRecord,
      status: isAbort ? "interrupted" : "error",
      message: isAbort
        ? "ساخت پروکسی متوقف شد و فایل ناقص با امنیت پاک‌سازی گردید."
        : err instanceof Error
        ? err.message
        : "خطا در ساخت فایل پروکسی.",
      updatedAt: Date.now(),
    };
    onProgress(failRecord);
    return { record: failRecord, proxyFile: null, proxyUrl: null };
  } finally {
    try {
      if (encoder && encoder.state !== "closed") encoder.close();
    } catch {
      // ignore
    }
    if (videoEl) {
      videoEl.pause();
      videoEl.src = "";
      videoEl.load();
    }
  }
}
