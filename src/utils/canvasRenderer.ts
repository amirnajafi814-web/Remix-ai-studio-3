import { FILTER_PRESETS, MEME_PRESETS } from "../data/presets";
import type {
  AevfxClip,
  AnimatedOverlayClip,
  CameraTrackingConfig,
  ChannelModeId,
  FacecamConfig,
  FxLayerClip,
  MemeEvent,
  OverlayVideoClip,
  TextOverlay,
  TimelineTrackConfig,
  TransitionClip,
  VideoSegment,
} from "../types/editor";
import { renderAevfxClip, resolveTrackedAnchor } from "./aevfxEngine";
import {
  applyBackgroundRemovalToImageData,
  applyManualMaskOverlay,
} from "./backgroundRemoval";
import { computeTrackTransform } from "./cameraTracker";
import {
  computeOverlayAnimationTransform,
  deterministicRand,
  interpolateMotionKeyframes,
} from "./creativeOps";
import { computeEyeContactAdjustment } from "./cropPresets";
import { drawDemoFacecamFrame, drawDemoSourceFrame } from "./demoCanvas";
import {
  DEFAULT_TRACK_IDS,
  getActiveAnimatedOverlays,
  getActiveBrollClips,
  getActiveFxClips,
  getActiveTransitionClip,
  getVisualLayerOrder,
  isVisualTrackVisible,
} from "./multitrackOps";
import {
  applyChromaKeyToImageData,
  applySharpenToImageData,
  applyToneRecoveryToImageData,
  buildColorFilterCss,
  computeClipCropRect,
  computeStabilizationTransform,
  revealTextByMode,
  traceMaskPath,
} from "./proEffects";

const imageCache = new Map<string, HTMLImageElement>();

export function preloadImage(url: string): HTMLImageElement | null {
  if (!url) return null;
  const cached = imageCache.get(url);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  imageCache.set(url, img);
  return null;
}

// Note: meme images and virtual backgrounds are loaded lazily on first draw to keep mobile startup fast.
const manualMaskCache = new Map<string, HTMLImageElement>();
function getLoadedMaskImage(dataUrl: string): HTMLImageElement | null {
  if (!dataUrl) return null;
  const cached = manualMaskCache.get(dataUrl);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  if (manualMaskCache.size >= 8) {
    const oldestKey = manualMaskCache.keys().next().value;
    if (oldestKey) manualMaskCache.delete(oldestKey);
  }
  const img = new Image();
  img.src = dataUrl;
  manualMaskCache.set(dataUrl, img);
  return null;
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  sourceTime: number;
  videoEl: HTMLVideoElement | null;
  isDemoMode: boolean;
  channelMode?: ChannelModeId;
  segment: VideoSegment | null;
  memes: MemeEvent[];
  texts: TextOverlay[];
  offscreenCanvas: HTMLCanvasElement;
  facecamEl?: HTMLVideoElement | null;
  facecamConfig?: FacecamConfig;
  isDemoFacecam?: boolean;
  litePreview?: boolean;
  tracks?: TimelineTrackConfig[];
  brollClips?: OverlayVideoClip[];
  brollVideoMap?: Map<string, HTMLVideoElement>;
  animatedOverlays?: AnimatedOverlayClip[];
  fxClips?: FxLayerClip[];
  transitionClips?: TransitionClip[];
  aevfxClips?: AevfxClip[];
}

// Reusable scratch buffers for real-time pixel background removal
let _bgOrigCanvas: HTMLCanvasElement | null = null;
let _bgWorkCanvas: HTMLCanvasElement | null = null;
let _bgMaskWorkCanvas: HTMLCanvasElement | null = null;
let _cropCanvas: HTMLCanvasElement | null = null;

function drawCoverSource(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  scaleExtra = 1,
  offsetX = 0,
  offsetY = 0
) {
  if (srcW <= 0 || srcH <= 0) return;
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  let drawW = dstW;
  let drawH = dstH;

  if (srcRatio > dstRatio) {
    drawH = dstH;
    drawW = dstH * srcRatio;
  } else {
    drawW = dstW;
    drawH = dstW / srcRatio;
  }

  drawW *= scaleExtra;
  drawH *= scaleExtra;
  const x = (dstW - drawW) / 2 + offsetX;
  const y = (dstH - drawH) / 2 + offsetY;
  ctx.drawImage(source, x, y, drawW, drawH);
}

export function renderCompositeFrame(params: RenderFrameParams) {
  const {
    ctx,
    width,
    height,
    sourceTime,
    videoEl,
    isDemoMode,
    channelMode,
    segment,
    memes,
    texts,
    offscreenCanvas,
    facecamEl,
    facecamConfig,
    isDemoFacecam,
    litePreview,
    tracks,
    brollClips,
    brollVideoMap,
    animatedOverlays,
    fxClips,
    transitionClips,
    aevfxClips,
  } = params;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#05070A";
  ctx.fillRect(0, 0, width, height);

  // 1. Render raw frame onto offscreen canvas for clean effects/transitions
  if (offscreenCanvas.width !== width || offscreenCanvas.height !== height) {
    offscreenCanvas.width = width;
    offscreenCanvas.height = height;
  }
  const offCtx = offscreenCanvas.getContext("2d");
  if (!offCtx) {
    ctx.restore();
    return;
  }
  offCtx.save();
  offCtx.clearRect(0, 0, width, height);
  offCtx.fillStyle = "#05070A";
  offCtx.fillRect(0, 0, width, height);

  if (isDemoMode || !videoEl || videoEl.readyState < 2) {
    drawDemoSourceFrame(offCtx, width, height, sourceTime, channelMode || "football");
  } else {
    drawCoverSource(
      offCtx,
      videoEl,
      videoEl.videoWidth || width,
      videoEl.videoHeight || height,
      width,
      height
    );
  }
  offCtx.restore();

  // Apply crop onto offscreen source if configured
  const crop = segment?.crop;
  const hasCrop = Boolean(crop && (crop.top > 0.005 || crop.right > 0.005 || crop.bottom > 0.005 || crop.left > 0.005));
  if (hasCrop && crop) {
    const rect = computeClipCropRect(width, height, crop);
    const snap = offCtx.getImageData(rect.sx, rect.sy, rect.sw, rect.sh);
    if (!_cropCanvas) _cropCanvas = document.createElement("canvas");
    if (_cropCanvas.width !== rect.sw || _cropCanvas.height !== rect.sh) {
      _cropCanvas.width = rect.sw;
      _cropCanvas.height = rect.sh;
    }
    _cropCanvas.getContext("2d")?.putImageData(snap, 0, 0);
    offCtx.clearRect(0, 0, width, height);
    offCtx.drawImage(_cropCanvas, 0, 0, rect.sw, rect.sh, 0, 0, width, height);
  }

  // Apply pixel-level pro effects (chroma key, highlights/shadows, sharpen, background removal) when enabled
  const needChroma = Boolean(segment?.chromaKey?.enabled);
  const needBgRemoval = Boolean(segment?.bgRemoval?.enabled);
  const needTone =
    !litePreview &&
    (Math.abs(segment?.color?.highlights || 0) >= 2 || Math.abs(segment?.color?.shadows || 0) >= 2);
  const needSharpen = !litePreview && (segment?.color?.sharpen || 0) >= 3;
  let bgBackdropReady = false;
  if (needBgRemoval && typeof document !== "undefined") {
    if (!_bgOrigCanvas) _bgOrigCanvas = document.createElement("canvas");
    if (_bgOrigCanvas.width !== width || _bgOrigCanvas.height !== height) {
      _bgOrigCanvas.width = width;
      _bgOrigCanvas.height = height;
    }
    const bgOrigCtx = _bgOrigCanvas.getContext("2d");
    if (bgOrigCtx) {
      bgOrigCtx.clearRect(0, 0, width, height);
      bgOrigCtx.drawImage(offscreenCanvas, 0, 0, width, height);
      bgBackdropReady = true;
    }
  }
  if (needChroma || needTone || needSharpen || needBgRemoval) {
    try {
      if (needChroma || needTone || needSharpen) {
        const imgData = offCtx.getImageData(0, 0, width, height);
        if (needTone) {
          applyToneRecoveryToImageData(
            imgData.data,
            segment?.color?.highlights || 0,
            segment?.color?.shadows || 0
          );
        }
        if (needSharpen) {
          applySharpenToImageData(imgData.data, width, height, (segment?.color?.sharpen || 0) / 100);
        }
        if (needChroma && segment?.chromaKey) {
          applyChromaKeyToImageData(imgData.data, segment.chromaKey);
        }
        offCtx.putImageData(imgData, 0, 0);
      }

      if (needBgRemoval && segment?.bgRemoval && typeof document !== "undefined") {
        // Scale down for snappy flood-fill matting without freezing mobile CPU
        const maxWorkW = litePreview ? 240 : 480;
        const workScale = Math.min(1, maxWorkW / Math.max(1, width));
        const ww = Math.max(32, Math.round(width * workScale));
        const wh = Math.max(32, Math.round(height * workScale));
        if (!_bgWorkCanvas) _bgWorkCanvas = document.createElement("canvas");
        if (_bgWorkCanvas.width !== ww || _bgWorkCanvas.height !== wh) {
          _bgWorkCanvas.width = ww;
          _bgWorkCanvas.height = wh;
        }
        const workCtx = _bgWorkCanvas.getContext("2d", { willReadFrequently: true });
        if (workCtx) {
          workCtx.clearRect(0, 0, ww, wh);
          workCtx.drawImage(offscreenCanvas, 0, 0, ww, wh);
          const workImg = workCtx.getImageData(0, 0, ww, wh);
          const maskUrl = segment.bgRemoval.manualMaskDataUrl;
          const maskImg = maskUrl ? getLoadedMaskImage(maskUrl) : null;
          const origBytes = maskImg ? new Uint8ClampedArray(workImg.data) : null;
          applyBackgroundRemovalToImageData(workImg.data, ww, wh, segment.bgRemoval);
          if (maskImg && origBytes) {
            if (!_bgMaskWorkCanvas) _bgMaskWorkCanvas = document.createElement("canvas");
            if (_bgMaskWorkCanvas.width !== ww || _bgMaskWorkCanvas.height !== wh) {
              _bgMaskWorkCanvas.width = ww;
              _bgMaskWorkCanvas.height = wh;
            }
            const maskCtx = _bgMaskWorkCanvas.getContext("2d", { willReadFrequently: true });
            if (maskCtx) {
              maskCtx.clearRect(0, 0, ww, wh);
              maskCtx.drawImage(maskImg, 0, 0, ww, wh);
              const maskData = maskCtx.getImageData(0, 0, ww, wh).data;
              applyManualMaskOverlay(workImg.data, origBytes, maskData, ww * wh);
            }
          }
          workCtx.putImageData(workImg, 0, 0);
          offCtx.clearRect(0, 0, width, height);
          offCtx.drawImage(_bgWorkCanvas, 0, 0, ww, wh, 0, 0, width, height);
        }
      }
    } catch {
      // Cross-origin tainted video frames safely skip pixel effects
    }
  }

  // Compute segment local timing
  const segStart = segment?.start ?? 0;
  const segEnd = segment?.end ?? Math.max(segStart + 1, sourceTime + 1);
  const segDuration = Math.max(0.2, segEnd - segStart);
  const localTime = Math.max(0, sourceTime - segStart);
  const segProgress = Math.max(0, Math.min(1, localTime / segDuration));

  // Transition progress (configurable duration on segment, default 0.42s)
  const requestedTransDur = segment?.transitionDuration ?? 0.42;
  const transDur = Math.min(Math.max(0.15, requestedTransDur), segDuration * 0.45);
  const inTrans = localTime < transDur && segment && segment.transition !== "cut";
  const tProg = inTrans ? Math.max(0, Math.min(1, localTime / Math.max(0.05, transDur))) : 1;

  // 2. Dynamic zoom, shake & transition transform
  let scale = segment?.zoomLevel ?? 1;
  let tx = 0;
  let ty = 0;
  let extraBlur = 0;
  let motionEcho = 0;
  let motionDirX = 1;

  // Active FX & Transition track clips layered over segment defaults
  const activeFx = getActiveFxClips(fxClips, sourceTime, tracks);
  const activeTransClip = getActiveTransitionClip(transitionClips, sourceTime, tracks);
  const overrideFx = activeFx.length > 0 ? activeFx[activeFx.length - 1] : null;
  const overrideTrans = activeTransClip?.transition;

  const effect = overrideFx?.effect && overrideFx.effect !== "none" ? overrideFx.effect : (segment?.effect ?? "none");
  const fxIntensity = Math.max(0.2, Math.min(1.6, overrideFx?.intensity ?? segment?.effectIntensity ?? 1));
  const transKind = overrideTrans || segment?.transition || "cut";
  const inTransEffective = activeTransClip
    ? true
    : Boolean(inTrans && segment && segment.transition !== "cut");
  const effectiveTransDur = activeTransClip
    ? Math.max(0.15, activeTransClip.end - activeTransClip.start)
    : transDur;
  const effectiveLocalTrans = activeTransClip
    ? Math.max(0, sourceTime - activeTransClip.start)
    : localTime;
  const effectiveTProg = inTransEffective
    ? Math.max(0, Math.min(1, effectiveLocalTrans / Math.max(0.05, effectiveTransDur)))
    : 1;
  const effectiveEaseOut = 1 - Math.pow(1 - effectiveTProg, 3);

  if (effect === "zoom_in") {
    scale *= 1 + segProgress * 0.22 * fxIntensity;
  } else if (effect === "zoom_out") {
    scale *= 1 + (0.24 - segProgress * 0.22) * fxIntensity;
  } else if (effect === "cinematic_zoom") {
    const smooth = segProgress * segProgress * (3 - 2 * segProgress);
    scale *= 1 + smooth * 0.16 * fxIntensity;
  } else if (effect === "velocity_zoom") {
    const wave = Math.pow(Math.abs(Math.sin(segProgress * Math.PI * 2)), 2);
    scale *= 1 + wave * 0.34 * fxIntensity;
    motionEcho = wave * 0.45 * fxIntensity;
  } else if (effect === "punch_in") {
    const punch = localTime < 0.32 ? 1 + (1 - localTime / 0.32) * 0.26 * fxIntensity : 1 + 0.06 * fxIntensity;
    scale *= punch;
  } else if (effect === "whip_pan") {
    const cycle = Math.sin(sourceTime * 4.5);
    const snap = Math.sign(cycle) * Math.pow(Math.abs(cycle), 0.6);
    tx += snap * width * 0.08 * fxIntensity;
    scale *= 1 + 0.14 * fxIntensity;
    motionEcho = Math.abs(snap) * 0.72 * fxIntensity;
    motionDirX = snap >= 0 ? 1 : -1;
    extraBlur = Math.max(extraBlur, Math.abs(snap) * 4.5 * fxIntensity);
  } else if (effect === "motion_blur") {
    const sway = Math.sin(sourceTime * 5.2);
    motionEcho = Math.max(0.28, Math.abs(sway) * 0.75) * fxIntensity;
    motionDirX = sway >= 0 ? 1 : -1;
    extraBlur = Math.max(extraBlur, 3.2 * fxIntensity);
    scale *= 1 + 0.05 * fxIntensity;
  } else if (effect === "shake") {
    const intensity = Math.min(width, height) * 0.018 * fxIntensity;
    tx += Math.sin(sourceTime * 54) * intensity;
    ty += Math.cos(sourceTime * 47) * intensity * 0.7;
    scale *= 1 + 0.06 * fxIntensity;
  } else if (effect === "cartoon_meme") {
    const bump = Math.abs(Math.sin(sourceTime * 8.5)) * 0.05 * fxIntensity;
    scale *= 1 + 0.06 + bump;
    tx += Math.sin(sourceTime * 28) * Math.min(width, height) * 0.008 * fxIntensity;
  } else if (effect === "blur_pulse" && (activeTransClip || localTime < 0.45 || overrideFx)) {
    const pulseAmt = overrideFx ? 0.65 * fxIntensity : (1 - localTime / 0.45) * fxIntensity;
    extraBlur = Math.max(0, pulseAmt) * 8;
  }

  if (inTransEffective) {
    if (transKind === "zoom") {
      scale *= 1 + (1 - effectiveEaseOut) * 0.42;
      extraBlur = Math.max(extraBlur, (1 - effectiveEaseOut) * 6);
    } else if (transKind === "wipe_left") {
      tx += (1 - effectiveEaseOut) * width * 0.35;
    } else if (transKind === "wipe_right") {
      tx -= (1 - effectiveEaseOut) * width * 0.35;
    } else if (transKind === "whip_left") {
      tx += (1 - effectiveEaseOut) * width * 0.68;
      scale *= 1 + (1 - effectiveEaseOut) * 0.16;
      motionEcho = Math.max(motionEcho, (1 - effectiveEaseOut) * 0.9);
      motionDirX = 1;
      extraBlur = Math.max(extraBlur, (1 - effectiveEaseOut) * 8);
    } else if (transKind === "whip_right") {
      tx -= (1 - effectiveEaseOut) * width * 0.68;
      scale *= 1 + (1 - effectiveEaseOut) * 0.16;
      motionEcho = Math.max(motionEcho, (1 - effectiveEaseOut) * 0.9);
      motionDirX = -1;
      extraBlur = Math.max(extraBlur, (1 - effectiveEaseOut) * 8);
    } else if (transKind === "glitch") {
      tx += Math.sin(sourceTime * 110) * 18 * (1 - effectiveTProg);
    }
  }

  if (segment?.cameraTrack?.enabled) {
    const tracked = computeTrackTransform(
      segment.cameraTrack,
      sourceTime,
      width,
      height,
      scale
    );
    scale = tracked.scale;
    tx += tracked.tx;
    ty += tracked.ty;
  }

  // 3. Apply color grading filter (segment filter overridden by active FX clip filter if set)
  const effectiveFilterId = overrideFx?.filter && overrideFx.filter !== "none" ? overrideFx.filter : segment?.filter;
  const filterPreset = FILTER_PRESETS.find((f) => f.id === effectiveFilterId) || FILTER_PRESETS[0];
  // Render visual layers dynamically in track layer order (bottom -> top)
  const orderedLayers = getVisualLayerOrder(tracks);
  const videoTrackState = isVisualTrackVisible(tracks, DEFAULT_TRACK_IDS.video, "video");
  const activeBroll = getActiveBrollClips(brollClips, sourceTime, tracks);
  const activeAnimOverlays = getActiveAnimatedOverlays(animatedOverlays, sourceTime, tracks);

  for (const layer of orderedLayers) {
    if (!layer.visible || layer.opacity <= 0.005) continue;

    ctx.save();
    ctx.globalAlpha = layer.opacity;

    if (layer.kind === "video") {
      if (videoTrackState.visible) {
        const filterParts: string[] = [];
        if (filterPreset.css !== "none") filterParts.push(filterPreset.css);
        const proColorCss = buildColorFilterCss(segment?.color);
        if (proColorCss) filterParts.push(proColorCss);
        if (!litePreview && extraBlur > 0.2) filterParts.push(`blur(${extraBlur.toFixed(1)}px)`);

        const segOpacity = Math.max(0, Math.min(1, segment?.opacity ?? 1));
        const segScaleX = Math.max(0.25, Math.min(3, segment?.scaleX ?? 1)) * (segment?.flipH ? -1 : 1);
        const segScaleY = Math.max(0.25, Math.min(3, segment?.scaleY ?? 1)) * (segment?.flipV ? -1 : 1);
        const segRotRad = ((segment?.rotation ?? 0) * Math.PI) / 180;
        const stab = segment?.stabilization?.enabled
          ? computeStabilizationTransform(
              sourceTime,
              segment.stabilization.strength,
              segment.stabilization.cropMargin
            )
          : { dx: 0, dy: 0, rotRad: 0, scale: 1 };

        ctx.save();
        ctx.globalAlpha = layer.opacity * segOpacity;
        if (needBgRemoval && segment?.bgRemoval) {
          const rep = segment.bgRemoval.replaceMode;
          if (rep === "color") {
            ctx.fillStyle = segment.bgRemoval.bgColor || "#0f172a";
            ctx.fillRect(0, 0, width, height);
          } else if (rep === "gradient") {
            const bgGrad = ctx.createLinearGradient(0, 0, width, height);
            bgGrad.addColorStop(0, segment.bgRemoval.bgColor || "#0f172a");
            bgGrad.addColorStop(1, segment.bgRemoval.bgColorEnd || "#312e81");
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, width, height);
          } else if (rep === "blur" && bgBackdropReady && _bgOrigCanvas) {
            ctx.save();
            ctx.filter = "blur(18px) brightness(0.75)";
            ctx.drawImage(_bgOrigCanvas, -12, -12, width + 24, height + 24);
            ctx.restore();
          } else if (rep === "image" && segment.bgRemoval.bgImageUrl) {
            const bgImg = preloadImage(segment.bgRemoval.bgImageUrl);
            if (bgImg) {
              drawCoverSource(
                ctx,
                bgImg,
                bgImg.naturalWidth,
                bgImg.naturalHeight,
                width,
                height
              );
            } else {
              // Subtle dark studio fallback while background scene finishes loading
              ctx.fillStyle = "#111622";
              ctx.fillRect(0, 0, width, height);
            }
          } else {
            // Subtle dark studio checkerboard so removed transparency is unmistakably visible
            const cell = Math.max(14, Math.round(Math.min(width, height) / 26));
            ctx.fillStyle = "#111622";
            ctx.fillRect(0, 0, width, height);
            ctx.fillStyle = "#1b2334";
            for (let cy = 0; cy < height; cy += cell) {
              for (let cx = ((Math.floor(cy / cell) % 2) * cell); cx < width; cx += cell * 2) {
                ctx.fillRect(cx, cy, cell, cell);
              }
            }
          }
        }
        if (segment?.blendMode && segment.blendMode !== "source-over") {
          ctx.globalCompositeOperation = segment.blendMode;
        }
        ctx.filter = filterParts.length > 0 ? filterParts.join(" ") : "none";

        // Mask clipping when enabled
        if (segment?.mask && segment.mask.shape !== "none") {
          traceMaskPath(ctx, width, height, segment.mask);
          ctx.clip(segment.mask.invert ? "evenodd" : "nonzero");
        }

        // Apply rotation, flip, resize, and stabilization around frame center
        ctx.translate(width / 2 + tx + stab.dx * width, height / 2 + ty + stab.dy * height);
        const totalRot = segRotRad + stab.rotRad;
        if (Math.abs(totalRot) > 0.0005) ctx.rotate(totalRot);
        ctx.scale(segScaleX * stab.scale, segScaleY * stab.scale);

        const drawW = width * scale;
        const drawH = height * scale;
        const drawX = -drawW / 2;
        const drawY = -drawH / 2;

        if (effect === "rgb_split") {
          const splitShift = Math.round(7 * fxIntensity);
          ctx.globalAlpha = layer.opacity * segOpacity * 0.85;
          ctx.drawImage(offscreenCanvas, drawX, drawY, drawW, drawH);
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = layer.opacity * segOpacity * Math.min(0.45, 0.32 * fxIntensity);
          ctx.drawImage(offscreenCanvas, drawX - splitShift, drawY, drawW, drawH);
          ctx.drawImage(offscreenCanvas, drawX + splitShift, drawY + 2, drawW, drawH);
          ctx.globalCompositeOperation = "source-over";
        } else if (motionEcho > 0.05) {
          ctx.drawImage(offscreenCanvas, drawX, drawY, drawW, drawH);
          const ghosts = litePreview ? 2 : 4;
          const maxShift = width * 0.04 * motionEcho;
          for (let g = 1; g <= ghosts; g++) {
            const frac = g / ghosts;
            ctx.globalAlpha = layer.opacity * segOpacity * (0.28 * (1 - frac * 0.65));
            ctx.drawImage(
              offscreenCanvas,
              drawX - motionDirX * maxShift * frac,
              drawY,
              drawW,
              drawH
            );
          }
        } else if (segment?.smoothSlowMo && (segment.speed || 1) < 0.85) {
          // Lightweight frame-blend ghosting for smoother perceived slow-motion
          ctx.drawImage(offscreenCanvas, drawX, drawY, drawW, drawH);
          ctx.globalAlpha = layer.opacity * segOpacity * 0.22;
          ctx.drawImage(offscreenCanvas, drawX + 1.5, drawY, drawW * 1.004, drawH * 1.004);
        } else {
          ctx.drawImage(offscreenCanvas, drawX, drawY, drawW, drawH);
        }
        ctx.restore();

        if (filterPreset.tint) {
          ctx.fillStyle = filterPreset.tint;
          ctx.fillRect(0, 0, width, height);
        }
        // Color temperature & tint subtle overlays
        const temp = segment?.color?.temperature || 0;
        if (Math.abs(temp) >= 2) {
          ctx.fillStyle =
            temp > 0
              ? `rgba(251, 146, 60, ${Math.min(0.28, (temp / 100) * 0.24).toFixed(3)})`
              : `rgba(56, 189, 248, ${Math.min(0.28, (Math.abs(temp) / 100) * 0.24).toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
        const tint = segment?.color?.tint || 0;
        if (Math.abs(tint) >= 2) {
          ctx.fillStyle =
            tint > 0
              ? `rgba(232, 121, 249, ${Math.min(0.22, (tint / 100) * 0.18).toFixed(3)})`
              : `rgba(52, 211, 153, ${Math.min(0.22, (Math.abs(tint) / 100) * 0.18).toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
        // Custom pro vignette slider
        const vigAmt = segment?.color?.vignette || 0;
        if (vigAmt >= 2) {
          const vg = ctx.createRadialGradient(
            width / 2,
            height / 2,
            Math.min(width, height) * 0.25,
            width / 2,
            height / 2,
            Math.max(width, height) * 0.7
          );
          vg.addColorStop(0, "rgba(0,0,0,0)");
          vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, (vigAmt / 100) * 0.88).toFixed(3)})`);
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, width, height);
        }
      }
    } else if (layer.kind === "fx") {
      if (effect === "glitch") {
        const slices = litePreview ? 3 : 5;
        for (let i = 0; i < slices; i++) {
          const sy = Math.floor((Math.sin(sourceTime * 31 + i * 7.3) * 0.5 + 0.5) * height);
          const sh = Math.floor(height * (0.03 + (i % 3) * 0.025));
          const shift = Math.cos(sourceTime * 79 + i * 4.1) * (width * 0.045 * fxIntensity);
          ctx.drawImage(offscreenCanvas, 0, sy, width, sh, shift, sy, width, sh);
        }
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.08 * fxIntensity).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
      if (effect === "flash" && (localTime < 0.25 || overrideFx)) {
        const flashAmt = overrideFx ? 0.45 * fxIntensity : (1 - localTime / 0.25) * 0.85 * fxIntensity;
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.92, flashAmt).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
      if (effect === "light_leaks") {
        drawLightLeakEffect(ctx, width, height, sourceTime, fxIntensity, "rgba(251, 146, 60, 0.52)");
      }
      if (effect === "smoke") {
        drawSmokePlume(ctx, width, height, sourceTime, fxIntensity, "rgba(203, 213, 225, 0.52)", litePreview);
      }
      if (effect === "lightning") {
        drawLightningBolts(ctx, width, height, sourceTime, fxIntensity, "#7DD3FC", litePreview);
      }
      if (effect === "explosion") {
        drawExplosionBurst(ctx, width, height, localTime % 2.2, fxIntensity, "#F97316", litePreview);
      }
      if (effect === "particles") {
        drawMagicParticles(ctx, width, height, sourceTime, fxIntensity, "#FDE68A", litePreview);
      }
      if (effect === "cartoon_meme") {
        drawCartoonBurstOverlay(ctx, width, height, sourceTime, fxIntensity, "#FDE047", litePreview);
      }
      if (
        effect === "vignette" ||
        effect === "cinematic_zoom" ||
        segment?.filter === "cinematic" ||
        segment?.filter === "noir"
      ) {
        const vg = ctx.createRadialGradient(
          width / 2,
          height / 2,
          Math.min(width, height) * 0.28,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.72
        );
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.75, 0.52 * fxIntensity).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, width, height);
      }
      if (effect === "letterbox") {
        const barH = Math.round(height * Math.min(0.16, 0.11 * fxIntensity));
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, width, barH);
        ctx.fillRect(0, height - barH, width, barH);
      }
    } else if (layer.kind === "transition" && inTransEffective) {
      if (transKind === "glitch") {
        for (let i = 0; i < 4; i++) {
          const sy = Math.floor((Math.sin(sourceTime * 41 + i * 5.2) * 0.5 + 0.5) * height);
          const sh = Math.floor(height * 0.05);
          const shift = Math.cos(sourceTime * 90 + i * 3.1) * (width * 0.05) * (1 - effectiveTProg);
          ctx.drawImage(offscreenCanvas, 0, sy, width, sh, shift, sy, width, sh);
        }
      } else if (transKind === "fade") {
        ctx.fillStyle = `rgba(0, 0, 0, ${(1 - effectiveEaseOut).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "flash") {
        ctx.fillStyle = `rgba(255, 255, 255, ${((1 - effectiveEaseOut) * 0.92).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "light_leak") {
        const amt = Math.sin(effectiveTProg * Math.PI);
        drawLightLeakEffect(ctx, width, height, sourceTime * 2, amt * 1.4, "rgba(251, 146, 60, 0.78)");
      } else if (transKind === "wipe_left") {
        ctx.fillStyle = "#090B10";
        ctx.fillRect(0, 0, width * (1 - effectiveEaseOut), height);
      } else if (transKind === "wipe_right") {
        const covered = width * (1 - effectiveEaseOut);
        ctx.fillStyle = "#090B10";
        ctx.fillRect(width - covered, 0, covered, height);
      } else if (transKind === "whip_left" || transKind === "whip_right") {
        const sweepAlpha = (1 - effectiveEaseOut) * 0.35;
        ctx.fillStyle = `rgba(255,255,255,${sweepAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "page_curl") {
        const curlX = width * effectiveEaseOut;
        const grad = ctx.createLinearGradient(curlX - 60, 0, curlX + 40, 0);
        grad.addColorStop(0, "rgba(15,23,42,0.95)");
        grad.addColorStop(0.55, "rgba(226,232,240,0.92)");
        grad.addColorStop(0.7, "rgba(148,163,184,0.8)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = "#090B10";
        ctx.fillRect(curlX, 0, width - curlX, height);
        ctx.fillStyle = grad;
        ctx.fillRect(Math.max(0, curlX - 60), 0, 100, height);
      } else if (transKind === "circular_reveal") {
        const maxR = Math.hypot(width, height) * 0.55;
        const r = maxR * effectiveEaseOut;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, height);
        ctx.arc(width / 2, height / 2, Math.max(1, r), 0, Math.PI * 2, true);
        ctx.fillStyle = "#090B10";
        ctx.fill("evenodd");
        ctx.strokeStyle = `rgba(251,191,36,${((1 - effectiveEaseOut) * 0.7).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, Math.max(1, r), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (transKind === "radial_wipe") {
        ctx.save();
        ctx.translate(width / 2, height / 2);
        const startA = -Math.PI / 2 + Math.PI * 2 * effectiveEaseOut;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, Math.hypot(width, height) * 0.7, startA, Math.PI * 1.5);
        ctx.closePath();
        ctx.fillStyle = "#090B10";
        ctx.fill();
        ctx.restore();
      } else if (transKind === "zoom_blur") {
        const amt = 1 - effectiveEaseOut;
        ctx.save();
        ctx.globalAlpha = amt * 0.55;
        for (let i = 1; i <= 3; i++) {
          const z = 1 + i * 0.14 * amt;
          ctx.drawImage(offscreenCanvas, (width - width * z) / 2, (height - height * z) / 2, width * z, height * z);
        }
        ctx.fillStyle = `rgba(255,255,255,${(amt * 0.45).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      } else if (transKind === "split_screen") {
        const halfW = (width / 2) * (1 - effectiveEaseOut);
        ctx.fillStyle = "#090B10";
        ctx.fillRect(0, 0, halfW, height);
        ctx.fillRect(width - halfW, 0, halfW, height);
        ctx.fillStyle = `rgba(245,158,11,${((1 - effectiveEaseOut) * 0.8).toFixed(3)})`;
        ctx.fillRect(halfW - 2, 0, 4, height);
        ctx.fillRect(width - halfW - 2, 0, 4, height);
      } else if (transKind === "morph") {
        const amt = Math.sin(effectiveTProg * Math.PI);
        const s = 1 + amt * 0.12;
        ctx.save();
        ctx.globalAlpha = amt * 0.5;
        ctx.filter = `blur(${(amt * 14).toFixed(1)}px)`;
        ctx.drawImage(offscreenCanvas, (width - width * s) / 2, (height - height * s) / 2, width * s, height * s);
        ctx.restore();
      } else if (transKind === "smooth_warp") {
        const amt = Math.sin(effectiveTProg * Math.PI);
        const strips = 8;
        const sh = Math.ceil(height / strips);
        for (let i = 0; i < strips; i++) {
          const wave = Math.sin(i * 0.8 + effectiveTProg * Math.PI * 3) * width * 0.08 * amt;
          ctx.drawImage(offscreenCanvas, 0, i * sh, width, sh, wave, i * sh, width, sh);
        }
      } else if (transKind === "film_burn") {
        const amt = Math.sin(effectiveTProg * Math.PI);
        const g = ctx.createRadialGradient(
          width * (0.2 + effectiveTProg * 0.6),
          height * 0.5,
          10,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.85
        );
        g.addColorStop(0, `rgba(255,250,220,${(amt * 0.95).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(249,115,22,${(amt * 0.82).toFixed(3)})`);
        g.addColorStop(0.7, `rgba(185,28,28,${(amt * 0.5).toFixed(3)})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "liquid") {
        const amt = 1 - effectiveEaseOut;
        ctx.save();
        ctx.fillStyle = "#090B10";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const waveY = height * amt;
        ctx.lineTo(width, 0);
        for (let x = width; x >= 0; x -= Math.max(24, width / 16)) {
          const y = waveY + Math.sin(x * 0.025 + sourceTime * 9) * 32 * amt;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (transKind === "perspective") {
        const squeeze = Math.max(0.08, effectiveEaseOut);
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.scale(squeeze, 0.88 + 0.12 * squeeze);
        ctx.drawImage(offscreenCanvas, -width / 2, -height / 2, width, height);
        ctx.restore();
      } else if (transKind === "blur_cross") {
        const amt = 1 - effectiveEaseOut;
        const blurPx = Math.round(amt * 18);
        ctx.save();
        ctx.filter = blurPx > 0 ? `blur(${blurPx}px)` : "none";
        ctx.globalAlpha = 1 - amt * 0.45;
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
        ctx.fillStyle = `rgba(255,255,255,${(amt * 0.16).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "zoom_punch") {
        const amt = 1 - effectiveEaseOut;
        const z = 1 + amt * 0.55;
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.scale(z, z);
        ctx.drawImage(offscreenCanvas, -width / 2, -height / 2, width, height);
        ctx.restore();
        ctx.fillStyle = `rgba(255,255,255,${(amt * 0.25).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "rgb_warp") {
        const amt = 1 - effectiveEaseOut;
        const split = Math.round(amt * width * 0.025);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = amt * 0.6;
        ctx.drawImage(offscreenCanvas, -split, 0, width, height);
        ctx.drawImage(offscreenCanvas, split, 0, width, height);
        ctx.restore();
        ctx.fillStyle = `rgba(0,229,255,${(amt * 0.12).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "flip_page") {
        const amt = 1 - effectiveEaseOut;
        const flipScale = Math.max(0.05, Math.abs(Math.cos(amt * Math.PI * 0.5)));
        ctx.fillStyle = "#06080D";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.scale(flipScale, 1 - amt * 0.12);
        ctx.drawImage(offscreenCanvas, -width / 2, -height / 2, width, height);
        ctx.restore();
      } else if (transKind === "flash_cut") {
        const amt = 1 - effectiveEaseOut;
        const flash = Math.pow(amt, 0.7);
        const grad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          width * 0.05,
          width / 2,
          height / 2,
          width * 0.75
        );
        grad.addColorStop(0, `rgba(224,242,254,${(flash * 0.95).toFixed(3)})`);
        grad.addColorStop(1, `rgba(56,189,248,${(flash * 0.55).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "slide_up") {
        const amt = 1 - effectiveEaseOut;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(offscreenCanvas, 0, -height * amt, width, height);
      } else if (transKind === "slide_down") {
        const amt = 1 - effectiveEaseOut;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(offscreenCanvas, 0, height * amt, width, height);
      } else if (transKind === "cinematic_dip") {
        const amt = 1 - effectiveEaseOut;
        ctx.fillStyle = `rgba(4,6,10,${(amt * 0.92).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "slash_reveal") {
        const amt = 1 - effectiveEaseOut;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        const cutX = width * (1.2 - amt * 1.4);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(cutX + height * 0.35, 0);
        ctx.lineTo(cutX - height * 0.35, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
        ctx.strokeStyle = `rgba(255,255,255,${(Math.sin(effectiveEaseOut * Math.PI) * 0.9).toFixed(3)})`;
        ctx.lineWidth = Math.max(4, width * 0.012);
        ctx.beginPath();
        ctx.moveTo(cutX + height * 0.35, 0);
        ctx.lineTo(cutX - height * 0.35, height);
        ctx.stroke();
      } else if (transKind === "dreamy_halo") {
        const glow = Math.sin(effectiveEaseOut * Math.PI);
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        const g = ctx.createRadialGradient(width / 2, height / 2, width * 0.08, width / 2, height / 2, width * 0.65);
        g.addColorStop(0, `rgba(255,255,255,${(glow * 0.8).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(186,230,253,${(glow * 0.45).toFixed(3)})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      } else if (transKind === "raindrops_tr") {
        const amt = 1 - effectiveEaseOut;
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.fillStyle = `rgba(148,197,253,${(amt * 0.25).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = `rgba(219,234,254,${(amt * 0.85).toFixed(3)})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 28; i++) {
          const rx = deterministicRand(i * 17 + 1) * width;
          const ry = ((deterministicRand(i * 13 + 7) + amt * 1.4) % 1) * height;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4, ry + 26 + (i % 4) * 8);
          ctx.stroke();
        }
      } else if (transKind === "ink_bloom") {
        const rad = Math.max(width, height) * (effectiveEaseOut * 0.92 + 0.04);
        ctx.fillStyle = "#08090C";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const wobble = 1 + Math.sin(a * 5 + effectiveEaseOut * 6) * 0.14;
          const px = width / 2 + Math.cos(a) * rad * wobble;
          const py = height / 2 + Math.sin(a) * rad * wobble;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
      } else if (transKind === "diamond_zoom") {
        const s = Math.max(0.05, effectiveEaseOut);
        const rx = width * s * 0.95;
        const ry = height * s * 0.95;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(width / 2, height / 2 - ry);
        ctx.lineTo(width / 2 + rx, height / 2);
        ctx.lineTo(width / 2, height / 2 + ry);
        ctx.lineTo(width / 2 - rx, height / 2);
        ctx.closePath();
        ctx.clip();
        const zs = 1 + (1 - effectiveEaseOut) * 0.35;
        ctx.translate(width / 2, height / 2);
        ctx.scale(zs, zs);
        ctx.drawImage(offscreenCanvas, -width / 2, -height / 2, width, height);
        ctx.restore();
      } else if (transKind === "retro_flicker") {
        const flick = Math.sin(effectiveEaseOut * 48) > -0.15 ? 1 : 0.25;
        ctx.save();
        ctx.globalAlpha = flick;
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
        ctx.fillStyle = `rgba(255,243,199,${((1 - effectiveEaseOut) * 0.22 * (1 - flick + 0.3)).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "black_flash") {
        const darkness = Math.sin((1 - effectiveEaseOut) * Math.PI);
        ctx.fillStyle = `rgba(0,0,0,${Math.min(1, darkness * 1.15).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (transKind === "vintage_film_tr") {
        const amt = 1 - effectiveEaseOut;
        ctx.drawImage(offscreenCanvas, 0, (Math.sin(amt * 32) * 14) * amt, width, height);
        ctx.fillStyle = `rgba(120,74,28,${(amt * 0.32).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = `rgba(254,243,199,${(amt * 0.55).toFixed(3)})`;
        for (let i = 0; i < 6; i++) {
          const sx = ((deterministicRand(i * 19 + Math.floor(amt * 10)) * width) | 0);
          ctx.lineWidth = i % 2 === 0 ? 1.5 : 0.8;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + Math.sin(i + amt * 20) * 6, height);
          ctx.stroke();
        }
      } else if (transKind === "shake_tr") {
        const amt = 1 - effectiveEaseOut;
        const dx = Math.sin(amt * 58) * width * 0.045 * amt;
        const dy = Math.cos(amt * 46) * height * 0.035 * amt;
        const sc = 1 + amt * 0.14;
        ctx.save();
        ctx.translate(width / 2 + dx, height / 2 + dy);
        ctx.scale(sc, sc);
        ctx.drawImage(offscreenCanvas, -width / 2, -height / 2, width, height);
        ctx.restore();
      } else if (transKind === "snow_morph") {
        const amt = 1 - effectiveEaseOut;
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.fillStyle = `rgba(241,245,249,${(amt * 0.55).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 36; i++) {
          const x = deterministicRand(i * 11 + 3) * width;
          const y = ((deterministicRand(i * 23 + 5) + amt * 0.5) % 1) * height;
          const r = 2 + (i % 5) * 1.4;
          ctx.fillStyle = `rgba(255,255,255,${(amt * 0.9).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (transKind === "damaged_tape") {
        const amt = 1 - effectiveEaseOut;
        const bands = 8;
        const bh = height / bands;
        for (let b = 0; b < bands; b++) {
          const off = Math.sin(b * 3.7 + amt * 42) * width * 0.08 * amt;
          ctx.drawImage(offscreenCanvas, 0, b * bh, width, bh, off, b * bh, width, bh);
        }
        ctx.fillStyle = `rgba(255,255,255,${(amt * 0.18).toFixed(3)})`;
        for (let i = 0; i < 12; i++) {
          const y = (deterministicRand(i * 29 + Math.floor(amt * 20)) * height) | 0;
          ctx.fillRect(0, y, width, 2);
        }
      } else if (transKind === "horizontal_open") {
        const openH = height * effectiveEaseOut;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, (height - openH) / 2, width, openH);
        ctx.clip();
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
      } else if (transKind === "bokeh_fade") {
        const glow = Math.sin(effectiveEaseOut * Math.PI);
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const colors = ["rgba(251,191,36,", "rgba(244,114,182,", "rgba(253,224,71,", "rgba(56,189,248,"];
        for (let i = 0; i < 14; i++) {
          const x = deterministicRand(i * 13 + 2) * width;
          const y = deterministicRand(i * 19 + 4) * height;
          const r = Math.min(width, height) * (0.06 + (i % 4) * 0.035);
          ctx.fillStyle = `${colors[i % colors.length]}${(glow * 0.42).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (transKind === "camera_focus") {
        const amt = 1 - effectiveEaseOut;
        const blurPx = amt * 18;
        ctx.save();
        if (blurPx > 0.5 && "filter" in ctx) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
        const sc = 1 + amt * 0.16;
        ctx.translate(width / 2, height / 2);
        ctx.scale(sc, sc);
        ctx.drawImage(offscreenCanvas, -width / 2, -height / 2, width, height);
        ctx.restore();
        if (amt > 0.1) {
          ctx.strokeStyle = `rgba(255,255,255,${(amt * 0.7).toFixed(3)})`;
          ctx.lineWidth = 2;
          const bw = width * 0.28;
          const bh = height * 0.28;
          ctx.strokeRect((width - bw) / 2, (height - bh) / 2, bw, bh);
        }
      } else if (transKind === "sunset_glow") {
        const glow = Math.sin(effectiveEaseOut * Math.PI);
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        const sg = ctx.createLinearGradient(0, 0, width, height);
        sg.addColorStop(0, `rgba(251,146,60,${(glow * 0.72).toFixed(3)})`);
        sg.addColorStop(0.55, `rgba(244,63,94,${(glow * 0.5).toFixed(3)})`);
        sg.addColorStop(1, `rgba(124,58,237,${(glow * 0.35).toFixed(3)})`);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      } else if (transKind === "smoke_unveil") {
        const amt = 1 - effectiveEaseOut;
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        for (let i = 0; i < 8; i++) {
          const sx = (i / 7) * width + Math.sin(amt * 6 + i) * 30;
          const sy = height * (0.2 + (i % 3) * 0.3) - amt * 40;
          const r = Math.max(width, height) * (0.22 + amt * 0.18);
          const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, r);
          g.addColorStop(0, `rgba(203,213,225,${(amt * 0.65).toFixed(3)})`);
          g.addColorStop(1, "rgba(15,23,42,0)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        }
      } else if (transKind === "neon_sweep") {
        const x = width * effectiveEaseOut;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, x, height);
        ctx.clip();
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
        const ng = ctx.createLinearGradient(x - 36, 0, x + 16, 0);
        ng.addColorStop(0, "rgba(34,211,238,0)");
        ng.addColorStop(0.5, "rgba(34,211,238,0.95)");
        ng.addColorStop(0.8, "rgba(232,121,249,0.9)");
        ng.addColorStop(1, "rgba(232,121,249,0)");
        ctx.fillStyle = ng;
        ctx.fillRect(x - 36, 0, 52, height);
      } else if (transKind === "vertical_close") {
        const barH = (height / 2) * Math.sin((1 - effectiveEaseOut) * Math.PI);
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, width, barH);
        ctx.fillRect(0, height - barH, width, barH);
      } else if (transKind === "tv_on") {
        const sx = Math.min(1, effectiveEaseOut * 2.2);
        const sy = Math.max(0.015, Math.max(0, (effectiveEaseOut - 0.35) / 0.65));
        ctx.fillStyle = "#020306";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.scale(sx, sy);
        ctx.drawImage(offscreenCanvas, -width / 2, -height / 2, width, height);
        ctx.restore();
        if (effectiveEaseOut < 0.45) {
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.fillRect((width - width * sx) / 2, height / 2 - 2, width * sx, 4);
        }
      } else if (transKind === "eclipse_expand") {
        const r = Math.max(width, height) * 0.78 * effectiveEaseOut;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
        ctx.strokeStyle = `rgba(251,191,36,${((1 - effectiveEaseOut) * 0.9).toFixed(3)})`;
        ctx.lineWidth = Math.max(4, width * 0.01);
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (transKind === "vertical_blur") {
        const amt = 1 - effectiveEaseOut;
        ctx.save();
        if (amt > 0.05 && "filter" in ctx) ctx.filter = `blur(${(amt * 14).toFixed(1)}px)`;
        ctx.translate(0, -height * 0.14 * amt);
        ctx.scale(1, 1 + amt * 0.28);
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
      } else if (transKind === "scan_flash") {
        const y = height * effectiveEaseOut;
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        const sg = ctx.createLinearGradient(0, y - 40, 0, y + 40);
        sg.addColorStop(0, "rgba(255,255,255,0)");
        sg.addColorStop(0.5, "rgba(255,255,255,0.92)");
        sg.addColorStop(1, "rgba(56,189,248,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(0, y - 40, width, 80);
      } else if (transKind === "fire_line") {
        const x = width * effectiveEaseOut;
        ctx.fillStyle = "#090403";
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, x, height);
        ctx.clip();
        ctx.drawImage(offscreenCanvas, 0, 0, width, height);
        ctx.restore();
        const fg = ctx.createLinearGradient(x - 42, 0, x + 28, 0);
        fg.addColorStop(0, "rgba(239,68,68,0)");
        fg.addColorStop(0.45, "rgba(249,115,22,0.92)");
        fg.addColorStop(0.7, "rgba(253,224,71,0.98)");
        fg.addColorStop(1, "rgba(239,68,68,0)");
        ctx.fillStyle = fg;
        ctx.fillRect(x - 42, 0, 70, height);
      } else if (transKind === "square_shrink") {
        const s = Math.max(0.08, effectiveEaseOut);
        const w = width * s;
        const h = height * s;
        ctx.fillStyle = "#05070A";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(offscreenCanvas, (width - w) / 2, (height - h) / 2, w, h);
        ctx.strokeStyle = `rgba(255,255,255,${((1 - effectiveEaseOut) * 0.65).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.strokeRect((width - w) / 2, (height - h) / 2, w, h);
      }
    } else if (layer.kind === "broll") {
      for (const clip of activeBroll) {
        if (clip.trackId && clip.trackId !== layer.id) continue;
        drawBrollOverlay(ctx, width, height, clip, sourceTime, brollVideoMap?.get(clip.id) || null);
      }
    } else if (layer.kind === "facecam") {
      const camMode = segment?.camMode || "pip";
      if (facecamConfig?.enabled && camMode !== "gameplay_full") {
        drawFacecamOverlay(
          ctx,
          width,
          height,
          sourceTime,
          facecamConfig,
          facecamEl || null,
          Boolean(isDemoFacecam),
          camMode
        );
      }
    } else if (layer.kind === "overlay") {
      for (const ov of activeAnimOverlays) {
        if (ov.trackId && ov.trackId !== layer.id) continue;
        drawAnimatedOverlay(ctx, width, height, ov, sourceTime, litePreview, segment?.cameraTrack);
      }
    } else if (layer.kind === "image") {
      for (const meme of memes) {
        if (meme.trackId && meme.trackId !== layer.id) continue;
        if (sourceTime < meme.start || sourceTime > meme.end) continue;
        drawMemeOverlay(ctx, width, height, meme, sourceTime, segment?.cameraTrack);
      }
    } else if (layer.kind === "text") {
      for (const txt of texts) {
        if (txt.trackId && txt.trackId !== layer.id) continue;
        if (sourceTime < txt.start || sourceTime > txt.end) continue;
        drawTextOverlay(ctx, width, height, txt, sourceTime, segment?.cameraTrack);
      }
    }

    ctx.restore();
  }

  // Render stacked After Effects-inspired VFX clips across preview & export
  if (aevfxClips && aevfxClips.length > 0) {
    for (const vfx of aevfxClips) {
      renderAevfxClip(ctx, width, height, vfx, sourceTime, segment?.cameraTrack, Boolean(litePreview));
    }
  }

  ctx.restore();
}

let brollKeyCanvas: HTMLCanvasElement | null = null;
let brollKeyCtx: CanvasRenderingContext2D | null = null;

function drawBrollOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clip: OverlayVideoClip,
  sourceTime: number,
  videoEl: HTMLVideoElement | null
) {
  const localT = sourceTime - clip.start;
  const clipDur = Math.max(0.2, clip.end - clip.start);
  const anim = computeOverlayAnimationTransform({
    animIn: clip.animIn || "none",
    animOut: clip.animOut || "none",
    localTime: localT,
    duration: clipDur,
    animDuration: clip.animDuration ?? 0.32,
    frameWidth: width,
    frameHeight: height,
  });

  const baseW = Math.round(width * Math.max(0.14, Math.min(1, clip.width || 0.34)));
  const isImage = clip.mediaKind === "image";
  const imgEl = isImage && clip.objectUrl ? preloadImage(clip.objectUrl) : null;
  const hasVideoFrame = !isImage && videoEl && videoEl.readyState >= 2;

  const srcW = isImage
    ? imgEl?.naturalWidth || baseW
    : hasVideoFrame
    ? videoEl!.videoWidth || baseW
    : 16;
  const srcH = isImage
    ? imgEl?.naturalHeight || Math.round(baseW * (9 / 16))
    : hasVideoFrame
    ? videoEl!.videoHeight || Math.round(baseW * (9 / 16))
    : 9;

  const cropRect = clip.crop ? computeClipCropRect(srcW, srcH, clip.crop) : null;
  const effW = cropRect ? cropRect.sw : srcW;
  const effH = cropRect ? cropRect.sh : srcH;
  const aspect = Math.max(0.3, Math.min(3.5, effW / Math.max(1, effH)));

  const boxW = Math.round(baseW * anim.scale);
  const boxH = Math.round(boxW / aspect);
  const cx = width * (clip.x ?? 0.5) + anim.offsetX;
  const cy = height * (clip.y ?? 0.5) + anim.offsetY;
  const x = -boxW / 2;
  const y = -boxH / 2;
  const chromaActive = Boolean(clip.chromaKey?.enabled);
  const radius = chromaActive ? 0 : Math.round(Math.min(boxW, boxH) * 0.08);

  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, (clip.opacity ?? 1) * anim.alpha));
  ctx.translate(cx, cy);
  if (Math.abs(anim.rotationDeg) > 0.05) {
    ctx.rotate((anim.rotationDeg * Math.PI) / 180);
  }

  const drawSourceTo = (
    targetCtx: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    dw: number,
    dh: number
  ) => {
    const source = isImage ? imgEl : hasVideoFrame ? videoEl : null;
    if (!source) return false;
    if (cropRect) {
      targetCtx.drawImage(source, cropRect.sx, cropRect.sy, cropRect.sw, cropRect.sh, dx, dy, dw, dh);
    } else {
      targetCtx.drawImage(source, dx, dy, dw, dh);
    }
    return true;
  };

  if (chromaActive && clip.chromaKey && (imgEl || hasVideoFrame)) {
    // Process green/blue/custom-screen keying on a reused offscreen canvas (sharper cap for 4K/8K)
    const kw = Math.max(48, Math.min(960, Math.round(boxW)));
    const kh = Math.max(48, Math.min(960, Math.round(boxH)));
    if (!brollKeyCanvas) {
      brollKeyCanvas = document.createElement("canvas");
      brollKeyCtx = brollKeyCanvas.getContext("2d", { willReadFrequently: true });
    }
    if (brollKeyCanvas.width !== kw || brollKeyCanvas.height !== kh) {
      brollKeyCanvas.width = kw;
      brollKeyCanvas.height = kh;
    }
    if (brollKeyCtx) {
      brollKeyCtx.clearRect(0, 0, kw, kh);
      if (drawSourceTo(brollKeyCtx, 0, 0, kw, kh)) {
        try {
          const imgData = brollKeyCtx.getImageData(0, 0, kw, kh);
          applyChromaKeyToImageData(imgData.data, clip.chromaKey);
          brollKeyCtx.putImageData(imgData, 0, 0);
          ctx.drawImage(brollKeyCanvas, x, y, boxW, boxH);
        } catch {
          // CORS-tainted fallback: draw unkeyed
          drawSourceTo(ctx, x, y, boxW, boxH);
        }
      }
    }
    ctx.restore();
    return;
  }

  ctx.shadowColor = "rgba(0,0,0,0.62)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#0F1219";
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, radius);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, radius);
  ctx.clip();
  const drew = drawSourceTo(ctx, x, y, boxW, boxH);
  if (!drew) {
    // Sleek procedural B-roll frame for demo/placeholder cutaway
    const grad = ctx.createLinearGradient(x, y, x + boxW, y + boxH);
    grad.addColorStop(0, clip.accentColor || "#1E3A8A");
    grad.addColorStop(1, "#0F172A");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, boxW, boxH);
    const stripeX = x + ((localT * 90) % (boxW + 60)) - 30;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(stripeX, y, 22, boxH);
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `700 ${Math.max(12, Math.round(boxH * 0.14))}px "Vazirmatn", sans-serif`;
    ctx.fillText(clip.name || "B-Roll", 0, 0, boxW * 0.88);
  }
  ctx.restore();

  ctx.strokeStyle = clip.accentColor || "#38BDF8";
  ctx.lineWidth = Math.max(2, Math.round(width * 0.0028));
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, radius);
  ctx.stroke();
  ctx.restore();
}

function drawAnimatedOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ov: AnimatedOverlayClip,
  time: number,
  litePreview?: boolean,
  cameraTrack?: CameraTrackingConfig
) {
  const rawLocalT = time - ov.start;
  const speedMul = Math.max(0.25, Math.min(3.0, ov.speed ?? 1));
  const localT = rawLocalT * speedMul;
  const remaining = ov.end - time;
  const fade = Math.min(1, rawLocalT / 0.25, remaining / 0.25);
  const intensity = Math.max(0.2, Math.min(1.5, ov.intensity ?? 1));
  const animTime = ov.start + localT;

  ctx.save();
  if (ov.attachToTrack && cameraTrack?.enabled) {
    const tr = resolveTrackedAnchor(0.5, 0.5, true, cameraTrack, time);
    if (tr.tracked) {
      ctx.translate((tr.x - 0.5) * width * 0.85, (tr.y - 0.5) * height * 0.85);
    }
  }
  ctx.globalAlpha *= Math.max(0, Math.min(1, (ov.opacity ?? 0.9) * fade));

  switch (ov.kind) {
    case "rec_badge": {
      const pad = Math.round(Math.min(width, height) * 0.035);
      const blink = Math.sin(time * 5.2) > -0.1;
      const boxW = Math.round(width * 0.13);
      const boxH = Math.round(Math.min(width, height) * 0.055);
      ctx.fillStyle = "rgba(11, 13, 17, 0.72)";
      ctx.beginPath();
      ctx.roundRect(pad, pad, boxW, boxH, 8);
      ctx.fill();
      ctx.fillStyle = blink ? ov.color || "#EF4444" : "rgba(239,68,68,0.28)";
      ctx.beginPath();
      ctx.arc(pad + boxH * 0.5, pad + boxH * 0.5, boxH * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.direction = "ltr";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${Math.round(boxH * 0.46)}px "JetBrains Mono", monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("REC", pad + boxH * 0.92, pad + boxH * 0.52);
      break;
    }

    case "confetti": {
      const count = litePreview ? 18 : Math.round(32 * intensity);
      const colors = ["#F59E0B", "#38BDF8", "#FB7185", "#34D399", "#A78BFA", "#FDE047"];
      for (let i = 0; i < count; i++) {
        const seed = (i * 9301 + 49297) % 233280;
        const rx = seed / 233280;
        const speed = 130 + (i % 5) * 45;
        const x = (rx * width + Math.sin(localT * 3 + i) * 24 + width) % width;
        const y = ((localT * speed + i * 37) % (height + 40)) - 20;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(localT * (2 + (i % 3)) + i);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(-5, -3, 10, 6);
        ctx.restore();
      }
      break;
    }

    case "speed_lines": {
      const lines = litePreview ? 14 : Math.round(24 * intensity);
      const cx = width / 2;
      const cy = height / 2;
      ctx.strokeStyle = ov.color || "rgba(255,255,255,0.65)";
      for (let i = 0; i < lines; i++) {
        const angle = (i / lines) * Math.PI * 2 + Math.sin(time * 8 + i) * 0.04;
        const inner = Math.min(width, height) * (0.28 + ((i + Math.floor(time * 18)) % 4) * 0.05);
        const outer = Math.max(width, height) * 0.72;
        ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
        ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
        ctx.stroke();
      }
      break;
    }

    case "light_leak": {
      const sweep = (Math.sin(localT * 1.8) * 0.5 + 0.5) * width;
      const g = ctx.createRadialGradient(sweep, height * 0.35, 10, sweep, height * 0.35, width * 0.55);
      g.addColorStop(0, ov.color || "rgba(251, 146, 60, 0.52)");
      g.addColorStop(0.5, "rgba(244, 114, 182, 0.22)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
      break;
    }

    case "floating_hearts": {
      const count = litePreview ? 8 : Math.round(14 * intensity);
      ctx.font = `${Math.round(Math.min(width, height) * 0.065)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < count; i++) {
        const x = width * (0.12 + ((i * 0.17) % 0.78)) + Math.sin(localT * 2.5 + i) * 18;
        const y = height - (((localT * 95 + i * 85) % (height + 80)) - 40);
        ctx.fillText("❤️", x, y);
      }
      break;
    }

    case "pulse_ring": {
      const cx = width / 2;
      const cy = height / 2;
      const prog = (localT * 1.4) % 1;
      ctx.strokeStyle = ov.color || "#F59E0B";
      ctx.lineWidth = Math.max(2, 6 * (1 - prog));
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(width, height) * (0.12 + prog * 0.38), 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "matrix_rain": {
      const cols = litePreview ? 12 : 20;
      ctx.fillStyle = ov.color || "#34D399";
      ctx.font = `700 ${Math.max(12, Math.round(height * 0.032))}px "JetBrains Mono", monospace`;
      for (let i = 0; i < cols; i++) {
        const x = (i / cols) * width + 10;
        const y = ((localT * 160 + i * 53) % (height + 80)) - 40;
        ctx.fillText((i + Math.floor(localT * 8)) % 2 === 0 ? "10" : "01", x, y);
      }
      break;
    }

    case "smoke_plume": {
      drawSmokePlume(ctx, width, height, localT, intensity, ov.color || "rgba(203, 213, 225, 0.55)", litePreview);
      break;
    }

    case "lightning_bolt": {
      drawLightningBolts(ctx, width, height, time, intensity, ov.color || "#22D3EE", litePreview);
      break;
    }

    case "explosion_burst": {
      drawExplosionBurst(ctx, width, height, localT, intensity, ov.color || "#F97316", litePreview);
      break;
    }

    case "magic_particles": {
      drawMagicParticles(ctx, width, height, localT, intensity, ov.color || "#FDE68A", litePreview);
      break;
    }

    case "cartoon_burst": {
      drawCartoonBurstOverlay(ctx, width, height, time, intensity, ov.color || "#FDE047", litePreview);
      break;
    }

    case "arrow_pointer": {
      const color = ov.color || "#F59E0B";
      const targetX = width * (ov.targetX ?? ov.x ?? 0.5);
      const targetY = height * (ov.targetY ?? ov.y ?? 0.45);
      const dist = Math.min(width, height) * 0.22 * (ov.scale ?? 1);
      const angle = ((ov.rotation ?? -135) * Math.PI) / 180;
      const bounce = Math.sin(localT * 9.5) * dist * 0.14 * intensity;
      const startX = targetX + Math.cos(angle) * (dist + bounce);
      const startY = targetY + Math.sin(angle) * (dist + bounce);
      const tipX = targetX + Math.cos(angle) * (bounce * 0.5);
      const tipY = targetY + Math.sin(angle) * (bounce * 0.5);

      ctx.strokeStyle = "#000000";
      ctx.lineWidth = Math.max(8, dist * 0.13);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(4, dist * 0.085);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      const headLen = Math.max(18, dist * 0.28);
      const headAngle = Math.atan2(tipY - startY, tipX - startX);
      ctx.fillStyle = color;
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - headLen * Math.cos(headAngle - 0.55), tipY - headLen * Math.sin(headAngle - 0.55));
      ctx.lineTo(tipX - headLen * Math.cos(headAngle + 0.55), tipY - headLen * Math.sin(headAngle + 0.55));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "highlight_circle": {
      const cx = width * (ov.x ?? 0.5);
      const cy = height * (ov.y ?? 0.5);
      const pulse = 1 + Math.sin(localT * 7) * 0.06 * intensity;
      const r = Math.min(width, height) * 0.14 * (ov.scale ?? 1) * pulse;
      const color = ov.color || "#F43F5E";
      const sweep = Math.min(1, localT / 0.35);

      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.lineWidth = Math.max(7, r * 0.12);
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sweep);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(4, r * 0.075);
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sweep);
      ctx.stroke();
      break;
    }

    case "highlight_box": {
      const cx = width * (ov.x ?? 0.5);
      const cy = height * (ov.y ?? 0.5);
      const bw = Math.min(width, height) * 0.32 * (ov.scale ?? 1);
      const bh = bw * 0.62;
      const pulse = 1 + Math.sin(localT * 6) * 0.03 * intensity;
      const color = ov.color || "#38BDF8";
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(((ov.rotation ?? 0) * Math.PI) / 180);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = `${color}22`;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 8]);
      ctx.lineDashOffset = -localT * 42;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case "goal_our_team": {
      const pulse = 1 + Math.sin(localT * 10) * 0.06 * intensity;
      // Golden stadium flare
      const flare = ctx.createRadialGradient(width * 0.5, height * 0.2, 12, width * 0.5, height * 0.2, width * 0.65);
      flare.addColorStop(0, "rgba(254, 240, 138, 0.65)");
      flare.addColorStop(0.5, "rgba(245, 158, 11, 0.28)");
      flare.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, width, height);

      // Confetti burst
      const cnt = litePreview ? 20 : 38;
      const cols = ["#FBBF24", "#FDE047", "#34D399", "#FFFFFF", "#F97316"];
      for (let i = 0; i < cnt; i++) {
        const rx = deterministicRand(i * 19 + 3);
        const x = (rx * width + Math.sin(localT * 3 + i) * 32 + width) % width;
        const y = ((localT * (160 + (i % 4) * 55) + i * 29) % (height + 40)) - 20;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(localT * 3.5 + i);
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(-6, -3, 12, 6);
        ctx.restore();
      }

      // Bold celebration banner
      ctx.save();
      ctx.translate(width * 0.5, height * 0.16);
      ctx.scale(pulse, pulse);
      const bw = Math.min(width * 0.78, 460);
      const bh = Math.max(54, Math.min(height * 0.14, 88));
      ctx.fillStyle = "rgba(6, 78, 59, 0.94)";
      ctx.strokeStyle = ov.color || "#FBBF24";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 16);
      ctx.fill();
      ctx.stroke();
      ctx.direction = "rtl";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FEF08A";
      ctx.font = `900 ${Math.round(bh * 0.46)}px "Lalezar", "Vazirmatn", sans-serif`;
      ctx.fillText("⚽ گلللل! برای تیم ما", 0, 2);
      ctx.restore();
      break;
    }

    case "goal_opponent": {
      // Dramatic red danger vignette + subtle shock shake lines
      const pulse = 0.5 + 0.5 * Math.sin(localT * 12);
      const vg = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.2, width / 2, height / 2, Math.max(width, height) * 0.72);
      vg.addColorStop(0, "rgba(0,0,0,0.08)");
      vg.addColorStop(1, `rgba(185, 28, 28, ${(0.55 + pulse * 0.25).toFixed(3)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);

      // Stylized crack rays on corners
      ctx.strokeStyle = "rgba(254, 202, 202, 0.55)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.2;
        ctx.beginPath();
        ctx.moveTo(width / 2 + Math.cos(a) * width * 0.36, height / 2 + Math.sin(a) * height * 0.36);
        ctx.lineTo(width / 2 + Math.cos(a + 0.08) * width * 0.46, height / 2 + Math.sin(a + 0.04) * height * 0.46);
        ctx.lineTo(width / 2 + Math.cos(a - 0.04) * width * 0.58, height / 2 + Math.sin(a + 0.09) * height * 0.58);
        ctx.stroke();
      }

      const bw = Math.min(width * 0.76, 440);
      const bh = Math.max(52, Math.min(height * 0.13, 82));
      ctx.save();
      ctx.translate(width * 0.5 + Math.sin(localT * 44) * 4 * intensity, height * 0.16);
      ctx.fillStyle = "rgba(69, 10, 10, 0.94)";
      ctx.strokeStyle = ov.color || "#EF4444";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 14);
      ctx.fill();
      ctx.stroke();
      ctx.direction = "rtl";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FECACA";
      ctx.font = `900 ${Math.round(bh * 0.44)}px "Lalezar", "Vazirmatn", sans-serif`;
      ctx.fillText("💔 گل خوردیم! (تیم حریف)", 0, 2);
      ctx.restore();
      break;
    }

    case "var_check": {
      const bw = Math.min(width * 0.48, 300);
      const bh = Math.max(46, Math.round(height * 0.11));
      const x = (width - bw) / 2;
      const y = height * 0.09;
      ctx.fillStyle = "rgba(12, 74, 110, 0.92)";
      ctx.strokeStyle = ov.color || "#38BDF8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 10);
      ctx.fill();
      ctx.stroke();
      const scanX = x + ((localT * 180) % bw);
      ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
      ctx.fillRect(Math.max(x, scanX - 24), y, 24, bh);
      ctx.direction = "ltr";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#E0F2FE";
      ctx.font = `800 ${Math.round(bh * 0.44)}px "JetBrains Mono", monospace`;
      ctx.fillText("📺 VAR CHECK", width / 2, y + bh / 2);
      break;
    }

    case "red_card_flash": {
      const drop = Math.min(1, localT / 0.22);
      const y = -80 + drop * (height * 0.25 + 80);
      ctx.save();
      ctx.translate(width * 0.82, y);
      ctx.rotate(-0.18 + Math.sin(localT * 12) * 0.04);
      const cw = Math.min(width, height) * 0.13;
      const ch = cw * 1.38;
      ctx.fillStyle = "#DC2626";
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case "trophy_rain": {
      const count = litePreview ? 7 : 12;
      ctx.font = `${Math.round(Math.min(width, height) * 0.075)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < count; i++) {
        const x = width * (0.08 + ((i * 0.13) % 0.86));
        const y = ((localT * (110 + (i % 3) * 40) + i * 75) % (height + 80)) - 40;
        ctx.fillText(i % 2 === 0 ? "🏆" : "⭐", x, y);
      }
      break;
    }

    case "gaming_killfeed": {
      const slide = Math.min(1, localT / 0.22);
      const bw = Math.min(width * 0.44, 280);
      const bh = 42;
      const x = width - bw * slide - 18;
      const y = 24;
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = ov.color || "#10B981";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 8);
      ctx.fill();
      ctx.stroke();
      ctx.direction = "ltr";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#6EE7B7";
      ctx.font = `700 15px "JetBrains Mono", monospace`;
      ctx.fillText("⚡ CLUTCH +1000 PTS", x + bw / 2, y + bh / 2);
      break;
    }

    case "comic_shock_lines": {
      const lines = litePreview ? 18 : 30;
      ctx.strokeStyle = ov.color || "#FFFFFF";
      ctx.lineWidth = 3;
      const cx = width / 2;
      const cy = height / 2;
      for (let i = 0; i < lines; i++) {
        const a = (i / lines) * Math.PI * 2 + Math.floor(animTime * 12) * 0.1;
        const r1 = Math.min(width, height) * (0.28 + (i % 3) * 0.04);
        const r2 = Math.max(width, height) * 0.72;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      break;
    }

    case "rain_fall": {
      const count = litePreview ? 45 : Math.round(95 * intensity);
      const color = ov.color || "rgba(186,230,253,0.72)";
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      const slant = width * 0.055;
      for (let i = 0; i < count; i++) {
        const rx = deterministicRand(i * 19 + 3);
        const ry = deterministicRand(i * 23 + 11);
        const dropSpeed = 620 + (i % 5) * 140;
        const len = 18 + (i % 4) * 12 * Math.max(0.6, intensity);
        const y = ((ry * height + localT * dropSpeed) % (height + 60)) - 30;
        const x = ((rx * width - localT * dropSpeed * 0.18) % width + width) % width;
        ctx.lineWidth = i % 4 === 0 ? 2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - slant * (len / height) * 3.2, y + len);
        ctx.stroke();
      }
      break;
    }

    case "snow_fall": {
      const count = litePreview ? 28 : Math.round(68 * intensity);
      const color = ov.color || "#FFFFFF";
      for (let i = 0; i < count; i++) {
        const rx = deterministicRand(i * 17 + 7);
        const ry = deterministicRand(i * 29 + 5);
        const fallSpeed = 52 + (i % 5) * 24;
        const r = Math.max(1.5, (2 + (i % 4) * 1.4) * Math.min(1.4, intensity));
        const x = ((rx * width + Math.sin(localT * 1.6 + i) * 28) % width + width) % width;
        const y = ((ry * height + localT * fallSpeed) % (height + 30)) - 15;
        ctx.fillStyle = color;
        ctx.globalAlpha = Math.max(0.25, Math.min(0.95, (0.45 + (i % 5) * 0.12) * intensity));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "crying_tears": {
      const anchorX = width * (ov.x ?? 0.5);
      const anchorY = height * (ov.y ?? 0.36);
      const spread = Math.min(width, height) * 0.14 * (ov.scale ?? 1);
      const color = ov.color || "#38BDF8";
      const streams = litePreview ? 4 : Math.round(7 * intensity);
      // Two stylized waterfall streams + bouncing teardrops
      [-1, 1].forEach((side) => {
        const ex = anchorX + side * spread * 0.65;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(4, spread * 0.14 * intensity);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(ex, anchorY);
        ctx.bezierCurveTo(
          ex + side * spread * 0.18,
          anchorY + spread * 0.7,
          ex + side * spread * 0.08 + Math.sin(localT * 8 + side) * 6,
          anchorY + spread * 1.6,
          ex + side * spread * 0.15,
          anchorY + spread * 2.2
        );
        ctx.stroke();
        for (let i = 0; i < streams; i++) {
          const p = (localT * 1.6 + i / streams) % 1;
          const dx = ex + side * spread * 0.16 + Math.sin(p * 8 + i) * 10;
          const dy = anchorY + p * spread * 2.4;
          const dr = Math.max(3, spread * (0.09 + (1 - p) * 0.04));
          ctx.fillStyle = "#BAE6FD";
          ctx.beginPath();
          ctx.ellipse(dx, dy, dr * 0.75, dr * 1.15, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      break;
    }

    case "wind_gust_fx": {
      const streaks = litePreview ? 10 : Math.round(18 * intensity);
      ctx.strokeStyle = ov.color || "rgba(226,232,240,0.65)";
      ctx.lineCap = "round";
      for (let i = 0; i < streaks; i++) {
        const ry = deterministicRand(i * 31 + 2);
        const speed = 340 + (i % 4) * 120;
        const len = 60 + (i % 5) * 35;
        const x = ((width + len) - ((localT * speed + i * 97) % (width + len * 2)));
        const y = ry * height + Math.sin(localT * 4 + i) * 14;
        ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len * 0.5, y - 14 * Math.sin(localT * 5 + i), x + len, y);
        ctx.stroke();
      }
      break;
    }

    case "fireworks_spark": {
      const bursts = litePreview ? 2 : Math.max(2, Math.round(3 * intensity));
      const palette = ["#FDE047", "#FB7185", "#38BDF8", "#34D399", "#F97316", "#C084FC"];
      for (let b = 0; b < bursts; b++) {
        const cycle = (localT * 0.85 + b * 0.37) % 1;
        const cx = width * (0.2 + deterministicRand(b * 41 + Math.floor(localT * 0.85 + b * 0.37) * 7) * 0.6);
        const cy = height * (0.18 + deterministicRand(b * 53 + Math.floor(localT * 0.85 + b * 0.37) * 11) * 0.42);
        const rays = litePreview ? 14 : Math.round(24 * intensity);
        const maxR = Math.min(width, height) * 0.24 * Math.min(1.4, intensity);
        const color = palette[(b + Math.floor(localT * 0.85 + b * 0.37)) % palette.length];
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, 3 * (1 - cycle));
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2;
          const r0 = maxR * cycle * 0.38;
          const r1 = maxR * Math.pow(cycle, 0.72);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 + cycle * cycle * 18);
          ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 + cycle * cycle * 28);
          ctx.stroke();
        }
      }
      break;
    }

    case "falling_leaves": {
      const count = litePreview ? 12 : Math.round(24 * intensity);
      const colors = ["#F97316", "#EA580C", "#F59E0B", "#DC2626", "#FBBF24"];
      for (let i = 0; i < count; i++) {
        const rx = deterministicRand(i * 13 + 9);
        const ry = deterministicRand(i * 37 + 1);
        const fallSpeed = 68 + (i % 4) * 28;
        const x = ((rx * width + Math.sin(localT * 2.2 + i) * 42) % width + width) % width;
        const y = ((ry * height + localT * fallSpeed) % (height + 40)) - 20;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(localT * (1.8 + (i % 3) * 0.6) + i);
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case "bubble_float": {
      const count = litePreview ? 12 : Math.round(24 * intensity);
      const color = ov.color || "#A5F3FC";
      for (let i = 0; i < count; i++) {
        const rx = deterministicRand(i * 17 + 5);
        const ry = deterministicRand(i * 43 + 3);
        const riseSpeed = 62 + (i % 5) * 22;
        const r = Math.max(6, (8 + (i % 5) * 6) * Math.min(1.4, intensity));
        const x = ((rx * width + Math.sin(localT * 2 + i) * 22) % width + width) % width;
        const y = height - (((ry * height + localT * riseSpeed) % (height + 60)) - 30);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "star_twinkle": {
      const count = litePreview ? 18 : Math.round(36 * intensity);
      const color = ov.color || "#FEF08A";
      for (let i = 0; i < count; i++) {
        const x = deterministicRand(i * 23 + 11) * width;
        const y = deterministicRand(i * 41 + 17) * height;
        const pulse = 0.25 + 0.75 * Math.pow(Math.abs(Math.sin(localT * (1.8 + (i % 4) * 0.7) + i)), 2);
        const r = (4 + (i % 4) * 2.5) * pulse * Math.min(1.4, intensity);
        ctx.fillStyle = color;
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.28, Math.sin(a + Math.PI / 4) * r * 0.28);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }
  }

  ctx.restore();
}

function drawLightLeakEffect(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  intensity: number,
  baseColor: string
) {
  const sweep = (Math.sin(time * 1.8) * 0.5 + 0.5) * width;
  const g = ctx.createRadialGradient(sweep, height * 0.35, 10, sweep, height * 0.35, width * 0.58);
  g.addColorStop(0, baseColor);
  g.addColorStop(0.5, "rgba(244, 114, 182, 0.24)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha *= Math.max(0.15, Math.min(1, intensity));
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawSmokePlume(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  intensity: number,
  color: string,
  litePreview?: boolean
) {
  const count = litePreview ? 7 : 13;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const rx = deterministicRand(i * 11 + 3);
    const speed = 0.08 + deterministicRand(i * 5 + 1) * 0.09;
    const progress = (time * speed + rx) % 1;
    const x = width * (0.1 + rx * 0.8) + Math.sin(time * 1.2 + i) * width * 0.06;
    const y = height * (1.12 - progress * 1.25);
    const radius = Math.min(width, height) * (0.18 + progress * 0.22);
    const alpha = Math.sin(progress * Math.PI) * 0.28 * Math.min(1.4, intensity);

    const g = ctx.createRadialGradient(x, y, 4, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(148, 163, 184, 0)");
    ctx.globalAlpha = Math.max(0, Math.min(0.6, alpha));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLightningBolts(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  intensity: number,
  color: string,
  litePreview?: boolean
) {
  const strikeBucket = Math.floor(time * 6.5);
  const active = deterministicRand(strikeBucket * 17 + 7) > 0.35;
  if (!active) return;

  ctx.save();
  // Brief ambient flash
  ctx.fillStyle = `rgba(186, 230, 253, ${(0.18 * Math.min(1.4, intensity)).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);

  const bolts = litePreview ? 1 : 2;
  for (let b = 0; b < bolts; b++) {
    let x = width * (0.2 + deterministicRand(strikeBucket * 31 + b * 13) * 0.6);
    let y = 0;
    const steps = 8;
    const pts: Array<{ x: number; y: number }> = [{ x, y }];
    for (let s = 1; s <= steps; s++) {
      x += (deterministicRand(strikeBucket * 97 + b * 41 + s * 11) - 0.5) * width * 0.14;
      y = (s / steps) * height * 0.92;
      pts.push({ x, y });
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(4, width * 0.012) * intensity;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = Math.max(2, width * 0.0045) * intensity;
    ctx.globalAlpha = 0.95;
    ctx.stroke();
  }
  ctx.restore();
}

function drawExplosionBurst(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  localT: number,
  intensity: number,
  color: string,
  litePreview?: boolean
) {
  const cx = width * 0.5;
  const cy = height * 0.52;
  const cycle = (localT * 0.85) % 1;
  const maxR = Math.min(width, height) * 0.48 * Math.min(1.3, intensity);

  ctx.save();
  // Fireball core
  const fireR = maxR * (0.2 + cycle * 0.8);
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, fireR);
  g.addColorStop(0, "rgba(255, 251, 235, 0.95)");
  g.addColorStop(0.35, color);
  g.addColorStop(0.75, "rgba(220, 38, 38, 0.45)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.globalAlpha = Math.max(0, 1 - cycle * 0.95);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, fireR, 0, Math.PI * 2);
  ctx.fill();

  // Shockwave ring
  ctx.strokeStyle = "#FEF08A";
  ctx.lineWidth = Math.max(2, 10 * (1 - cycle));
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * (0.15 + cycle * 0.95), 0, Math.PI * 2);
  ctx.stroke();

  // Flying sparks
  const sparks = litePreview ? 12 : Math.round(24 * intensity);
  for (let i = 0; i < sparks; i++) {
    const angle = deterministicRand(i * 19 + 5) * Math.PI * 2;
    const dist = maxR * (0.2 + cycle * (0.65 + deterministicRand(i * 7 + 2) * 0.6));
    const sx = cx + Math.cos(angle) * dist;
    const sy = cy + Math.sin(angle) * dist + cycle * cycle * maxR * 0.25;
    ctx.fillStyle = i % 2 === 0 ? "#FEF08A" : color;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(2, (1 - cycle) * 7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMagicParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  intensity: number,
  color: string,
  litePreview?: boolean
) {
  const count = litePreview ? 16 : Math.round(34 * intensity);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < count; i++) {
    const rx = deterministicRand(i * 13 + 7);
    const ry = deterministicRand(i * 29 + 3);
    const speed = 28 + deterministicRand(i * 7 + 9) * 58;
    const x = (rx * width + Math.sin(time * 2 + i) * 26 + width) % width;
    const y = (ry * height - time * speed + height * 4) % height;
    const pulse = 0.45 + 0.55 * Math.sin(time * 4.5 + i * 1.9);
    const r = Math.max(2, (2.2 + deterministicRand(i * 3) * 4.5) * pulse * Math.min(1.4, intensity));
    ctx.globalAlpha = 0.4 + pulse * 0.5;
    ctx.fillStyle = i % 3 === 0 ? "#FFFFFF" : color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCartoonBurstOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  intensity: number,
  color: string,
  litePreview?: boolean
) {
  const cx = width / 2;
  const cy = height / 2;
  const spikes = litePreview ? 12 : 18;
  const rot = Math.sin(time * 5.2) * 0.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.globalAlpha = Math.min(0.85, 0.55 * intensity);
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2;
    const inner = Math.min(width, height) * (0.32 + ((i % 2) * 0.06));
    const outer = Math.max(width, height) * 0.72;
    ctx.lineWidth = i % 2 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }
  // Comic border frame
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = Math.max(6, Math.min(width, height) * 0.018);
  ctx.strokeRect(-cx, -cy, width, height);
  ctx.restore();
}

function drawFacecamOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sourceTime: number,
  config: FacecamConfig,
  facecamEl: HTMLVideoElement | null,
  isDemoFacecam: boolean,
  camMode: "pip" | "pip_zoom" | "facecam_full"
) {
  const eye = computeEyeContactAdjustment(config);
  if (camMode === "facecam_full") {
    ctx.save();
    if (eye.active) {
      ctx.filter = `brightness(${eye.brightnessBoost.toFixed(2)}) contrast(${eye.contrastBoost.toFixed(2)})`;
    }
    ctx.translate(width / 2 + eye.shiftX * width, height / 2 + eye.shiftY * height);
    ctx.scale(config.mirror ? -eye.zoomBoost : eye.zoomBoost, eye.zoomBoost);
    ctx.translate(-width / 2, -height / 2);
    if (isDemoFacecam || !facecamEl || facecamEl.readyState < 2) {
      drawDemoFacecamFrame(ctx, width, height, sourceTime + (config.offsetSeconds || 0));
    } else {
      drawCoverSource(
        ctx,
        facecamEl,
        facecamEl.videoWidth || width,
        facecamEl.videoHeight || height,
        width,
        height
      );
    }
    ctx.restore();
    if (eye.active) {
      ctx.save();
      const grad = ctx.createRadialGradient(
        width * (0.5 + eye.shiftX),
        height * (0.36 + eye.shiftY),
        width * 0.02,
        width * (0.5 + eye.shiftX),
        height * (0.36 + eye.shiftY),
        width * 0.24
      );
      grad.addColorStop(0, `rgba(255,255,255,${eye.eyeLiftAlpha.toFixed(3)})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    return;
  }

  const sizeMultiplier = camMode === "pip_zoom" ? 1.55 : 1;
  const marginFrac = Math.max(0.01, Math.min(0.12, config.marginPct ?? 0.032));
  const pad = Math.round(Math.min(width, height) * marginFrac);
  const pipW = Math.round(
    width * Math.max(0.14, Math.min(0.58, config.size * sizeMultiplier))
  );
  const pipH =
    config.shape === "circle" || config.shape === "square"
      ? pipW
      : config.shape === "vertical"
      ? Math.round(pipW * (4 / 3))
      : Math.round(pipW * (9 / 16));

  let x = pad;
  let y = pad;
  if (config.useCustomPosition && config.customX !== undefined && config.customY !== undefined) {
    x = Math.round(Math.max(0, Math.min(width - pipW, config.customX * width - pipW / 2)));
    y = Math.round(Math.max(0, Math.min(height - pipH, config.customY * height - pipH / 2)));
  } else if (config.position === "top-right") {
    x = width - pipW - pad;
    y = pad;
  } else if (config.position === "bottom-right") {
    x = width - pipW - pad;
    y = height - pipH - pad;
  } else if (config.position === "bottom-left") {
    x = pad;
    y = height - pipH - pad;
  }

  const radius =
    config.shape === "circle"
      ? pipW / 2
      : config.shape === "frameless"
      ? Math.round(Math.min(pipW, pipH) * 0.04)
      : Math.round(Math.min(pipW, pipH) * 0.1);

  const shadowStrength = Math.max(0, Math.min(1, config.shadowStrength ?? 0.68));
  const frameOpacity = Math.max(0.25, Math.min(1, config.opacity ?? 1));
  const innerZoom = Math.max(1, Math.min(2.2, config.zoom ?? 1));

  ctx.save();
  ctx.globalAlpha = frameOpacity;
  if (shadowStrength > 0.02) {
    ctx.shadowColor = `rgba(0,0,0,${shadowStrength.toFixed(2)})`;
    ctx.shadowBlur = Math.round((camMode === "pip_zoom" ? 30 : 22) * (0.4 + shadowStrength * 0.8));
    ctx.shadowOffsetY = Math.round(6 * shadowStrength);
  }
  ctx.fillStyle = "#0F1219";
  ctx.beginPath();
  ctx.roundRect(x, y, pipW, pipH, radius);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, pipW, pipH, radius);
  ctx.clip();

  ctx.translate(x + pipW / 2 + eye.shiftX * pipW, y + pipH / 2 + eye.shiftY * pipH);
  const pipZoom = innerZoom * eye.zoomBoost;
  ctx.scale(config.mirror ? -pipZoom : pipZoom, pipZoom);
  ctx.translate(-pipW / 2, -pipH / 2);
  if (eye.active) {
    ctx.filter = `brightness(${eye.brightnessBoost.toFixed(2)}) contrast(${eye.contrastBoost.toFixed(2)})`;
  }

  if (isDemoFacecam || !facecamEl || facecamEl.readyState < 2) {
    drawDemoFacecamFrame(ctx, pipW, pipH, sourceTime + (config.offsetSeconds || 0));
  } else {
    drawCoverSource(
      ctx,
      facecamEl,
      facecamEl.videoWidth || pipW,
      facecamEl.videoHeight || pipH,
      pipW,
      pipH
    );
  }
  ctx.restore();
  if (eye.active) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, pipW, pipH, radius);
    ctx.clip();
    const grad = ctx.createRadialGradient(
      x + pipW * (0.5 + eye.shiftX),
      y + pipH * (0.36 + eye.shiftY),
      pipW * 0.03,
      x + pipW * (0.5 + eye.shiftX),
      y + pipH * (0.36 + eye.shiftY),
      pipW * 0.34
    );
    grad.addColorStop(0, `rgba(255,255,255,${eye.eyeLiftAlpha.toFixed(3)})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, pipW, pipH);
    ctx.restore();
  }

  if ((config.border && config.shape !== "frameless") || camMode === "pip_zoom") {
    ctx.strokeStyle =
      camMode === "pip_zoom" ? "#EF4444" : config.borderColor || "#F59E0B";
    const userBw = config.borderWidth ?? Math.round(width * 0.004);
    ctx.lineWidth = Math.max(1.5, camMode === "pip_zoom" ? Math.max(4, userBw) : userBw);
    ctx.beginPath();
    ctx.roundRect(x, y, pipW, pipH, radius);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawMemeOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  meme: MemeEvent,
  time: number,
  cameraTrack?: CameraTrackingConfig
) {
  const localT = time - meme.start;
  const duration = Math.max(0.2, meme.end - meme.start);
  const progress = Math.max(0, Math.min(1, localT / duration));

  const kf = interpolateMotionKeyframes(meme.motionKeyframes, progress, {
    x: meme.x,
    y: meme.y,
    scale: meme.scale,
    rotation: meme.rotation ?? 0,
  });

  const tracked = resolveTrackedAnchor(kf.x, kf.y, meme.attachToTrack, cameraTrack, time);

  const anim = computeOverlayAnimationTransform({
    animIn: meme.animation || "pop",
    animOut: meme.animOut || "fade",
    localTime: localT,
    duration,
    animDuration: meme.animDuration ?? 0.28,
    intensity: meme.animIntensity ?? 1,
    frameWidth: width,
    frameHeight: height,
  });

  const baseSize = Math.min(width, height) * 0.28 * kf.scale * anim.scale;
  const cx = width * tracked.x + anim.offsetX;
  const cy = height * tracked.y + anim.offsetY;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, anim.alpha));
  ctx.translate(cx, cy);
  const totalRot = ((kf.rotation + anim.rotationDeg) * Math.PI) / 180;
  if (Math.abs(totalRot) > 0.001) ctx.rotate(totalRot);

  const preset = MEME_PRESETS.find((p) => p.id === meme.memeId);
  const imageUrl = meme.customImageUrl || preset?.imageUrl;

  // Looping GIF-style motion for animated memes (renders live in preview AND MP4 export)
  if (preset?.gifEffect) {
    switch (preset.gifEffect) {
      case "bounce": {
        const yOff = -Math.abs(Math.sin(time * 6.5)) * baseSize * 0.08;
        const sc = 1 + Math.abs(Math.sin(time * 6.5)) * 0.04;
        ctx.translate(0, yOff);
        ctx.scale(sc, sc);
        break;
      }
      case "shake": {
        ctx.translate(Math.sin(time * 28) * baseSize * 0.025, Math.cos(time * 22) * baseSize * 0.015);
        ctx.rotate(Math.sin(time * 18) * 0.045);
        break;
      }
      case "wobble": {
        ctx.rotate(Math.sin(time * 4.8) * 0.08);
        const sc = 1 + Math.sin(time * 4.8) * 0.03;
        ctx.scale(sc, sc);
        break;
      }
      case "zoom_loop": {
        const sc = 1 + Math.sin(time * 4.2) * 0.09;
        ctx.scale(sc, sc);
        break;
      }
      case "glitch": {
        if (Math.sin(time * 9.5) > 0.72) {
          ctx.translate((Math.sin(time * 63) > 0 ? 1 : -1) * baseSize * 0.035, 0);
          ctx.rotate((Math.sin(time * 41) > 0 ? 1 : -1) * 0.03);
        }
        break;
      }
      case "spin_pop": {
        const sc = 1 + Math.sin(time * 5.2) * 0.07;
        ctx.scale(sc, sc);
        ctx.rotate(Math.sin(time * 3.6) * 0.14);
        break;
      }
      default:
        break;
    }
  }

  if (imageUrl) {
    const img = preloadImage(imageUrl);
    const radius = baseSize * 0.14;
    const chromaActive = Boolean(meme.chromaKey?.enabled);

    if (chromaActive && meme.chromaKey && img) {
      const cropRect = meme.crop
        ? computeClipCropRect(img.naturalWidth, img.naturalHeight, meme.crop)
        : null;
      const effW = cropRect ? cropRect.sw : img.naturalWidth;
      const effH = cropRect ? cropRect.sh : img.naturalHeight;
      const sRatio = effW / Math.max(1, effH);
      let dw = baseSize;
      let dh = baseSize;
      if (sRatio > 1) {
        dw = baseSize * sRatio;
      } else {
        dh = baseSize / sRatio;
      }
      const kw = Math.max(48, Math.min(720, Math.round(dw)));
      const kh = Math.max(48, Math.min(720, Math.round(dh)));
      if (!brollKeyCanvas) {
        brollKeyCanvas = document.createElement("canvas");
        brollKeyCtx = brollKeyCanvas.getContext("2d", { willReadFrequently: true });
      }
      if (brollKeyCanvas.width !== kw || brollKeyCanvas.height !== kh) {
        brollKeyCanvas.width = kw;
        brollKeyCanvas.height = kh;
      }
      if (brollKeyCtx) {
        brollKeyCtx.clearRect(0, 0, kw, kh);
        if (cropRect) {
          brollKeyCtx.drawImage(img, cropRect.sx, cropRect.sy, cropRect.sw, cropRect.sh, 0, 0, kw, kh);
        } else {
          brollKeyCtx.drawImage(img, 0, 0, kw, kh);
        }
        try {
          const imgData = brollKeyCtx.getImageData(0, 0, kw, kh);
          applyChromaKeyToImageData(imgData.data, meme.chromaKey);
          brollKeyCtx.putImageData(imgData, 0, 0);
          ctx.drawImage(brollKeyCanvas, -dw / 2, -dh / 2, dw, dh);
        } catch {
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        }
      }
    } else {
      // Sticker shadow & crisp border
      ctx.shadowColor = "rgba(0,0,0,0.65)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(-baseSize / 2 - 4, -baseSize / 2 - 4, baseSize + 8, baseSize + 8, radius + 3);
      ctx.fill();
      ctx.shadowColor = "transparent";

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-baseSize / 2, -baseSize / 2, baseSize, baseSize, radius);
      ctx.clip();
      if (img) {
        const cropRect = meme.crop
          ? computeClipCropRect(img.naturalWidth, img.naturalHeight, meme.crop)
          : null;
        const effW = cropRect ? cropRect.sw : img.naturalWidth;
        const effH = cropRect ? cropRect.sh : img.naturalHeight;
        const sRatio = effW / Math.max(1, effH);
        let dw = baseSize;
        let dh = baseSize;
        if (sRatio > 1) {
          dw = baseSize * sRatio;
        } else {
          dh = baseSize / sRatio;
        }
        if (cropRect) {
          ctx.drawImage(img, cropRect.sx, cropRect.sy, cropRect.sw, cropRect.sh, -dw / 2, -dh / 2, dw, dh);
        } else {
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        }
      } else {
        ctx.fillStyle = "#1E293B";
        ctx.fillRect(-baseSize / 2, -baseSize / 2, baseSize, baseSize);
      }
      ctx.restore();
    }
  } else if (preset?.kind === "sticker") {
    // Expressive glossy sticker badge with bold emoji, animation wobble, and label
    const pillW = baseSize * 1.15;
    const pillH = baseSize * 1.05;
    if (preset.animated && !preset.gifEffect) {
      const pulse = 1 + Math.sin(time * 7.5) * 0.07;
      ctx.scale(pulse, pulse);
      ctx.rotate(Math.sin(time * 5.2) * 0.08);
    }
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = preset.cardBg || "#18181B";
    ctx.strokeStyle = preset.cardAccent || "#FBBF24";
    ctx.lineWidth = Math.max(3, baseSize * 0.032);
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, Math.round(pillH * 0.28));
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = "transparent";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${Math.round(pillH * 0.48)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    ctx.fillText(preset.emoji || "⭐", 0, -pillH * 0.12);

    ctx.direction = preset.dir === "ltr" ? "ltr" : "rtl";
    ctx.fillStyle = preset.cardAccent || "#FBBF24";
    ctx.font = `800 ${Math.round(pillH * 0.2)}px "Vazirmatn", sans-serif`;
    ctx.fillText(preset.badgeText || preset.name, 0, pillH * 0.29);
  } else {
    // Stylized graphic Persian or English meme card
    const isLtr = preset?.dir === "ltr";
    const cardW = baseSize * (isLtr ? 1.62 : 1.5);
    const cardH = baseSize * 0.62;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 20;
    ctx.fillStyle = preset?.cardBg || "#111827";
    ctx.strokeStyle = preset?.cardAccent || "#F59E0B";
    ctx.lineWidth = Math.max(3, baseSize * 0.028);
    ctx.beginPath();
    ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = "transparent";

    ctx.direction = isLtr ? "ltr" : "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = preset?.cardAccent || "#F59E0B";
    const labelLen = (preset?.badgeText || "").length;
    const fontRatio = labelLen > 14 ? 0.29 : labelLen > 10 ? 0.34 : 0.42;
    ctx.font = isLtr
      ? `800 ${Math.round(cardH * fontRatio)}px "JetBrains Mono", "Vazirmatn", sans-serif`
      : `800 ${Math.round(cardH * fontRatio)}px "Vazirmatn", sans-serif`;
    ctx.fillText(preset?.badgeText || "میم!", 0, 0, cardW * 0.9);
  }

  // Optional meme caption pill underneath
  if (meme.caption && meme.caption.trim()) {
    const capFont = Math.max(13, Math.round(Math.min(width, height) * 0.036 * meme.scale));
    ctx.font = `700 ${capFont}px "Vazirmatn", sans-serif`;
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const metrics = ctx.measureText(meme.caption);
    const padX = capFont * 0.8;
    const boxW = metrics.width + padX * 2;
    const boxH = capFont * 1.7;
    const boxY = imageUrl ? baseSize / 2 + boxH * 0.65 : baseSize * 0.31 + boxH * 0.6;

    ctx.fillStyle = "rgba(11, 13, 17, 0.88)";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, boxY - boxH / 2, boxW, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(meme.caption, 0, boxY);
  }

  ctx.restore();
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  txt: TextOverlay,
  time: number,
  cameraTrack?: CameraTrackingConfig
) {
  const localT = time - txt.start;
  const duration = Math.max(0.2, txt.end - txt.start);
  const progress = Math.max(0, Math.min(1, localT / duration));

  const kf = interpolateMotionKeyframes(txt.motionKeyframes, progress, {
    x: txt.x,
    y: txt.y,
    scale: txt.scale,
    rotation: txt.rotation ?? 0,
  });
  const tracked = resolveTrackedAnchor(kf.x, kf.y, txt.attachToTrack, cameraTrack, time);

  const anim = computeOverlayAnimationTransform({
    animIn: txt.animIn ?? "pop",
    animOut: txt.animOut ?? "fade",
    localTime: localT * (txt.animSpeed ?? 1),
    duration,
    animDuration: txt.animDuration ?? 0.24,
    intensity: txt.animIntensity ?? 1,
    frameWidth: width,
    frameHeight: height,
  });

  // Progressive text reveal for typewriter / word_by_word modes
  const revealSpan = Math.min(duration * 0.72, Math.max(0.4, (txt.animDuration ?? 0.5) * 3.2));
  const revealProg = Math.max(0, Math.min(1, (localT * (txt.animSpeed ?? 1)) / revealSpan));
  const displayText =
    txt.animIn === "typewriter"
      ? revealTextByMode(txt.text, revealProg, "typewriter")
      : txt.animIn === "word_by_word"
        ? revealTextByMode(txt.text, revealProg, "word_by_word")
        : txt.text;

  const baseFont = Math.min(width, height) * 0.056 * kf.scale;
  const fontFam = txt.fontFamily || '"Vazirmatn", sans-serif';
  const cx = width * tracked.x + anim.offsetX;
  const cy = height * tracked.y + anim.offsetY;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, anim.alpha * (txt.opacity ?? 1)));
  ctx.translate(cx, cy);
  const totalRot = ((kf.rotation + anim.rotationDeg) * Math.PI) / 180;
  if (Math.abs(totalRot) > 0.001) ctx.rotate(totalRot);
  // 3D rotation horizontal foreshortening
  if (txt.animIn === "rotate_3d" && localT < (txt.animDuration ?? 0.45) * 1.4) {
    const p3d = Math.min(1, localT / Math.max(0.15, (txt.animDuration ?? 0.45) * 1.4));
    const sx = Math.max(0.22, Math.abs(Math.cos((1 - p3d) * Math.PI * 1.5)));
    ctx.scale(anim.scale * sx, anim.scale);
  } else {
    ctx.scale(anim.scale, anim.scale);
  }

  // Optional After Effects-style transform/glow upgrades on text layers
  const aeStyle = txt.aevfxStyle && txt.aevfxStyle !== "none" ? txt.aevfxStyle : null;
  if (aeStyle === "camera_perspective_3d") {
    const tilt = (1 - Math.min(1, progress * 1.8)) * 0.32;
    ctx.transform(Math.max(0.7, Math.cos(tilt)), Math.sin(tilt) * 0.25, -Math.sin(tilt) * 0.12, 1, 0, 0);
  } else if (aeStyle === "cinematic_reveal") {
    const revealW = width * Math.min(1, progress * 2.4);
    ctx.beginPath();
    ctx.rect(-revealW / 2, -height * 0.25, revealW, height * 0.5);
    ctx.clip();
  }

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Custom optional shadow
  if ((txt.shadowBlur ?? 0) > 0) {
    ctx.shadowColor = txt.shadowColor || "rgba(0,0,0,0.85)";
    ctx.shadowBlur = txt.shadowBlur || 0;
  }
  if (aeStyle === "deep_glow") {
    ctx.shadowColor = txt.customColor || "#38bdf8";
    ctx.shadowBlur = 32;
  } else if (aeStyle === "hologram") {
    ctx.globalAlpha *= 0.86 + Math.sin(time * 24) * 0.1;
    ctx.shadowColor = "#06b6d4";
    ctx.shadowBlur = 22;
  } else if (aeStyle === "ground_shadow_3d" || aeStyle === "long_shadow") {
    const steps = aeStyle === "long_shadow" ? 16 : 6;
    ctx.save();
    ctx.font = `800 ${Math.round(baseFont)}px ${fontFam}`;
    if (aeStyle === "ground_shadow_3d") {
      ctx.transform(1, 0, 0.7, -0.35, 10, baseFont * 0.55);
      ctx.fillStyle = "rgba(0,0,0,0.48)";
      ctx.fillText(displayText, 0, 0, width * 0.9);
    } else {
      for (let i = steps; i >= 1; i--) {
        ctx.fillStyle = `rgba(2,6,23,${(0.14 + (1 - i / steps) * 0.18).toFixed(2)})`;
        ctx.fillText(displayText, i * 1.8, i * 1.8, width * 0.9);
      }
    }
    ctx.restore();
  } else if (aeStyle === "text_extrusion_3d") {
    ctx.save();
    ctx.font = `900 ${Math.round(baseFont)}px ${fontFam}`;
    for (let i = 10; i >= 1; i--) {
      ctx.fillStyle = `rgba(30,41,59,${(0.28 + (1 - i / 10) * 0.55).toFixed(2)})`;
      ctx.fillText(displayText, i * 1.3, i * 1.5, width * 0.9);
    }
    ctx.restore();
  } else if (aeStyle === "liquid_glass") {
    ctx.save();
    ctx.font = `800 ${Math.round(baseFont)}px ${fontFam}`;
    const mw = Math.min(width * 0.9, ctx.measureText(displayText).width + baseFont * 1.2);
    const mh = baseFont * 1.6;
    ctx.fillStyle = "rgba(165,243,252,0.18)";
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-mw / 2, -mh / 2, mw, mh, 16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (aeStyle === "roughen_edges") {
    ctx.shadowColor = txt.customColor || "#f59e0b";
    ctx.shadowBlur = 4;
    ctx.translate(Math.sin(time * 22) * 1.1, Math.cos(time * 18) * 0.8);
  }

  const accent = txt.customColor;
  const customStrokeW = txt.strokeWidth ?? 0;
  const customStrokeC = txt.strokeColor || "rgba(0,0,0,0.92)";

  const maybeStroke = (textStr: string, defaultWidth = 0, defaultColor = "rgba(0,0,0,0.92)") => {
    const sw = customStrokeW > 0 ? customStrokeW : defaultWidth;
    if (sw > 0) {
      ctx.lineWidth = sw;
      ctx.lineJoin = "round";
      ctx.strokeStyle = customStrokeW > 0 ? customStrokeC : defaultColor;
      ctx.strokeText(textStr, 0, 0, width * 0.92);
    }
  };

  switch (txt.style) {
    case "bold_pop": {
      const fSize = Math.round(baseFont * 1.05);
      ctx.font = `800 ${fSize}px ${fontFam}`;
      maybeStroke(displayText, Math.max(4, fSize * 0.16));
      ctx.fillStyle = accent || "#FBBF24";
      ctx.fillText(displayText, 0, 0, width * 0.92);
      break;
    }

    case "neon_glow": {
      const fSize = Math.round(baseFont * 1.0);
      const glow = accent || "#22D3EE";
      ctx.font = `800 ${fSize}px ${fontFam}`;
      ctx.shadowColor = glow;
      ctx.shadowBlur = Math.max(24, txt.shadowBlur || 0);
      maybeStroke(displayText, Math.max(2, fSize * 0.06), glow);
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(displayText, 0, 0, width * 0.9);
      break;
    }

    case "text_3d": {
      const fSize = Math.round(baseFont * 1.12);
      ctx.font = `900 ${fSize}px ${fontFam}`;
      const depth = Math.max(5, Math.round(fSize * 0.13));
      for (let d = depth; d >= 1; d--) {
        ctx.fillStyle = d === depth ? "#0F172A" : "rgba(120, 53, 15, 0.9)";
        ctx.fillText(displayText, d * 1.4, d * 1.4, width * 0.9);
      }
      maybeStroke(displayText, 3, "#000000");
      ctx.fillStyle = accent || "#FBBF24";
      ctx.fillText(displayText, 0, 0, width * 0.9);
      break;
    }

    case "gradient_pop": {
      const fSize = Math.round(baseFont * 1.08);
      ctx.font = `900 ${fSize}px ${fontFam}`;
      const grad = ctx.createLinearGradient(-width * 0.3, 0, width * 0.3, 0);
      grad.addColorStop(0, accent || "#F472B6");
      grad.addColorStop(0.5, "#FDE047");
      grad.addColorStop(1, txt.gradientTo || "#22D3EE");
      maybeStroke(displayText, Math.max(4, fSize * 0.12), "rgba(0,0,0,0.88)");
      ctx.fillStyle = grad;
      ctx.fillText(displayText, 0, 0, width * 0.92);
      break;
    }

    case "outlined_shadow": {
      const fSize = Math.round(baseFont * 1.02);
      ctx.font = `800 ${fSize}px ${fontFam}`;
      ctx.shadowColor = txt.shadowColor || "rgba(0,0,0,0.95)";
      ctx.shadowBlur = Math.max(16, txt.shadowBlur || 0);
      ctx.shadowOffsetY = 6;
      maybeStroke(displayText, Math.max(6, fSize * 0.18), customStrokeC);
      ctx.fillStyle = accent || "#FFFFFF";
      ctx.fillText(displayText, 0, 0, width * 0.92);
      break;
    }

    case "glass_card": {
      const fSize = Math.round(baseFont * 0.84);
      ctx.font = `700 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.9, m.width + fSize * 1.8);
      const bh = fSize * 1.95;
      ctx.fillStyle = txt.bgColor || "rgba(255, 255, 255, 0.16)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent || "#FFFFFF";
      ctx.fillText(displayText, 0, 0, width * 0.84);
      break;
    }

    case "metallic_chrome": {
      const fSize = Math.round(baseFont * 1.1);
      ctx.font = `900 ${fSize}px ${fontFam}`;
      const grad = ctx.createLinearGradient(0, -fSize * 0.6, 0, fSize * 0.6);
      grad.addColorStop(0, "#FFFFFF");
      grad.addColorStop(0.32, "#CBD5E1");
      grad.addColorStop(0.5, "#334155");
      grad.addColorStop(0.68, "#F8FAFC");
      grad.addColorStop(1, "#94A3B8");
      maybeStroke(displayText, Math.max(3, fSize * 0.09), "#0F172A");
      ctx.fillStyle = grad;
      ctx.fillText(displayText, 0, 0, width * 0.92);
      break;
    }

    case "embossed": {
      const fSize = Math.round(baseFont * 1.0);
      ctx.font = `800 ${fSize}px ${fontFam}`;
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fillText(displayText, -2, -2, width * 0.9);
      ctx.fillStyle = "rgba(0,0,0,0.85)";
      ctx.fillText(displayText, 2, 2, width * 0.9);
      ctx.fillStyle = accent || "#CBD5E1";
      ctx.fillText(displayText, 0, 0, width * 0.9);
      break;
    }

    case "animated_bg": {
      const fSize = Math.round(baseFont * 0.86);
      ctx.font = `800 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.9, m.width + fSize * 1.9);
      const bh = fSize * 1.95;
      const shift = Math.sin(time * 3.5) * bw * 0.28;
      const grad = ctx.createLinearGradient(-bw / 2 + shift, -bh / 2, bw / 2 + shift, bh / 2);
      grad.addColorStop(0, "#4F46E5");
      grad.addColorStop(0.5, "#DB2777");
      grad.addColorStop(1, accent || "#F59E0B");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 14);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(displayText, 0, 0, width * 0.84);
      break;
    }

    case "comic_burst": {
      const fSize = Math.round(baseFont * 0.9);
      ctx.rotate(-0.04);
      ctx.font = `800 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.88, m.width + fSize * 1.5);
      const bh = fSize * 1.8;
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.roundRect(-bw / 2 + 6, -bh / 2 + 6, bw, bh, 12);
      ctx.fill();
      ctx.fillStyle = txt.bgColor || accent || "#FDE047";
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#09090B";
      ctx.fillText(displayText, 0, 0, width * 0.82);
      break;
    }

    case "breaking_news": {
      const fSize = Math.round(baseFont * 0.78);
      ctx.font = `800 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.92, m.width + fSize * 2.4);
      const bh = fSize * 1.95;
      ctx.fillStyle = txt.bgColor || accent || "#DC2626";
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 6);
      ctx.fill();
      ctx.fillStyle = "#FBBF24";
      ctx.fillRect(bw / 2 - 10, -bh / 2, 10, bh);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(displayText, -6, 0, width * 0.84);
      break;
    }

    case "handwritten_tag": {
      const fSize = Math.round(baseFont * 0.8);
      ctx.font = `700 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.86, m.width + fSize * 1.6);
      const bh = fSize * 1.85;
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = txt.bgColor || accent || "#FEF3C7";
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#1E293B";
      ctx.fillText(displayText, 0, 0, width * 0.8);
      break;
    }

    case "subtitle": {
      const fSize = Math.round(baseFont * 0.72);
      ctx.font = `600 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.88, m.width + fSize * 1.4);
      const bh = fSize * 1.85;
      ctx.fillStyle = txt.bgColor || "rgba(9, 11, 16, 0.82)";
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
      ctx.fill();
      ctx.fillStyle = accent || "#F8FAFC";
      ctx.fillText(displayText, 0, 0, width * 0.84);
      break;
    }

    case "lower_third": {
      const fSize = Math.round(baseFont * 0.76);
      ctx.font = `700 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.82, m.width + fSize * 2);
      const bh = fSize * 1.9;
      ctx.fillStyle = txt.bgColor || "rgba(15, 23, 42, 0.92)";
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8);
      ctx.fill();
      ctx.fillStyle = accent || "#F59E0B";
      ctx.fillRect(bw / 2 - 6, -bh / 2, 6, bh);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(displayText, -4, 0, width * 0.76);
      break;
    }

    case "meme_top": {
      const fSize = Math.round(baseFont * 0.88);
      ctx.font = `800 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.94, m.width + fSize * 1.2);
      const bh = fSize * 1.7;
      ctx.fillStyle = txt.bgColor || accent || "rgba(255,255,255,0.96)";
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
      ctx.fill();
      ctx.fillStyle = "#0F172A";
      ctx.fillText(displayText, 0, 0, width * 0.9);
      break;
    }

    case "cinematic_title": {
      const fSize = Math.round(baseFont * 0.95);
      ctx.font = `600 ${fSize}px ${fontFam}`;
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 20;
      ctx.fillStyle = accent || "#F8FAFC";
      ctx.fillText(displayText, 0, 0, width * 0.88);
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
      ctx.fillRect(-width * 0.08, fSize * 0.72, width * 0.16, 2.5);
      break;
    }

    case "callout": {
      const fSize = Math.round(baseFont * 0.78);
      ctx.font = `700 ${fSize}px ${fontFam}`;
      const m = ctx.measureText(displayText);
      const bw = Math.min(width * 0.82, m.width + fSize * 1.4);
      const bh = fSize * 1.8;
      ctx.fillStyle = txt.bgColor || accent || "#F59E0B";
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 999);
      ctx.fill();
      ctx.fillStyle = "#0B0D11";
      ctx.fillText(displayText, 0, 0, width * 0.76);
      break;
    }
  }

  if (aeStyle === "light_sweep") {
    const sweep = (((time - txt.start) * 0.85) % 1.4) - 0.2;
    const sx = (sweep - 0.5) * width * 0.8;
    const grad = ctx.createLinearGradient(sx - 45, -baseFont, sx + 45, baseFont);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.62)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = grad;
    ctx.fillRect(-width * 0.42, -baseFont * 1.1, width * 0.84, baseFont * 2.2);
  }

  ctx.restore();
}
