/**
 * Client-side real keyframe extraction for locally uploaded video files.
 * Works purely in the browser via <video> + <canvas> — zero server cost.
 * Note: Cannot extract frames from cross-origin YouTube iframes due to browser CORS policy.
 */
export async function extractKeyframesFromVideoUrl(
  videoUrl: string,
  timestampsSeconds: number[],
  maxFrames = 10
): Promise<Record<number, string>> {
  const uniqueTargets = Array.from(
    new Set(
      timestampsSeconds
        .map((s) => Math.max(0, Math.floor(s)))
        .sort((a, b) => a - b)
    )
  ).slice(0, maxFrames);

  if (!videoUrl || uniqueTargets.length === 0) return {};

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.src = videoUrl;

  const waitForEvent = (eventName: string, timeoutMs = 6000) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("timeout"));
      }, timeoutMs);
      const onOk = () => {
        cleanup();
        resolve();
      };
      const onErr = () => {
        cleanup();
        reject(new Error("video_error"));
      };
      const cleanup = () => {
        clearTimeout(timer);
        video.removeEventListener(eventName, onOk);
        video.removeEventListener("error", onErr);
      };
      video.addEventListener(eventName, onOk, { once: true });
      video.addEventListener("error", onErr, { once: true });
    });

  const frames: Record<number, string> = {};

  try {
    if (video.readyState < 1) {
      await waitForEvent("loadedmetadata", 8000);
    }

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const width = Math.min(480, video.videoWidth || 480);
    const height =
      video.videoWidth && video.videoHeight
        ? Math.round((video.videoHeight / video.videoWidth) * width)
        : 270;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return {};

    for (const targetSec of uniqueTargets) {
      const safeSec =
        duration > 0 ? Math.min(Math.max(0.1, targetSec), Math.max(0.1, duration - 0.1)) : targetSec;
      try {
        video.currentTime = safeSec;
        await waitForEvent("seeked", 5000);
        ctx.drawImage(video, 0, 0, width, height);
        frames[targetSec] = canvas.toDataURL("image/jpeg", 0.72);
      } catch {
        // Skip single frame if browser cannot decode that timestamp
      }
    }
  } catch {
    // Gracefully return whatever frames succeeded (empty if unsupported codec)
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }

  return frames;
}

export interface LocalVideoTechMetadata {
  durationSeconds: number;
  width: number;
  height: number;
  aspectRatioLabel: string;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export async function extractVideoTechMetadata(
  videoUrl: string
): Promise<LocalVideoTechMetadata | null> {
  if (!videoUrl) return null;
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "metadata";
  video.src = videoUrl;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), 6000);
      video.addEventListener(
        "loadedmetadata",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
      video.addEventListener(
        "error",
        () => {
          clearTimeout(timer);
          reject(new Error("error"));
        },
        { once: true }
      );
    });
    const w = video.videoWidth || 0;
    const h = video.videoHeight || 0;
    const d = gcd(w, h);
    const ratio = w > 0 && h > 0 ? `${Math.round(w / d)}:${Math.round(h / d)}` : "نامشخص";
    return {
      durationSeconds: Number.isFinite(video.duration) ? Math.round(video.duration) : 0,
      width: w,
      height: h,
      aspectRatioLabel: ratio,
    };
  } catch {
    return null;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

