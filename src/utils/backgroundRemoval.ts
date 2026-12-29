import type { BackgroundRemovalConfig } from "../types/editor";
import { hexToRgb } from "./proEffects";

export interface BgRemovalStats {
  totalPixels: number;
  removedPixels: number;
  retainedPixels: number;
  removedRatio: number;
}

export const DEFAULT_BG_REMOVAL: BackgroundRemovalConfig = {
  enabled: false,
  mode: "edge_matte",
  tolerance: 48,
  feather: 14,
  replaceMode: "transparent",
  bgColor: "#0f172a",
  bgColorEnd: "#312e81",
  edgeBias: 0.35,
};

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Slightly green/blue-aware perceptual weighting
  return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114) * 1.732;
}

/**
 * Pure pixel-level smart background removal using border-seeded flood-fill
 * (edge_matte) or global chroma-distance matte (chroma_plus) with soft edge
 * feathering and optional center-subject protection bias.
 *
 * Honest scope: Best for solid, studio, bright/dark, or high-contrast
 * backgrounds. Complex crowded outdoor scenes need an external ML portrait
 * segmentation model (e.g., MediaPipe / server GPU segmentation).
 */
export function applyBackgroundRemovalToImageData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  config: BackgroundRemovalConfig
): BgRemovalStats {
  const totalPixels = width * height;
  if (!config.enabled || totalPixels <= 0) {
    return {
      totalPixels,
      removedPixels: 0,
      retainedPixels: totalPixels,
      removedRatio: 0,
    };
  }

  const tolerance = Math.max(8, Math.min(140, Number(config.tolerance) || 48));
  const feather = Math.max(0, Math.min(60, Number(config.feather) || 14));
  const edgeBias = Math.max(0, Math.min(0.85, Number(config.edgeBias) || 0.35));
  const maskAlpha = new Float32Array(totalPixels); // 1 = keep foreground, 0 = background
  maskAlpha.fill(1);

  if (config.mode === "chroma_plus") {
    // Sample target color from override hex or average top border corners
    let tr = 0;
    let tg = 255;
    let tb = 0;
    if (config.targetColorHex) {
      const rgb = hexToRgb(config.targetColorHex);
      tr = rgb.r;
      tg = rgb.g;
      tb = rgb.b;
    } else {
      const cornerOffsets = [0, (width - 1) * 4, (height - 1) * width * 4, (totalPixels - 1) * 4];
      tr = cornerOffsets.reduce((acc, o) => acc + data[o], 0) / 4;
      tg = cornerOffsets.reduce((acc, o) => acc + data[o + 1], 0) / 4;
      tb = cornerOffsets.reduce((acc, o) => acc + data[o + 2], 0) / 4;
    }

    for (let i = 0; i < totalPixels; i++) {
      const o = i * 4;
      const d = colorDist(data[o], data[o + 1], data[o + 2], tr, tg, tb);
      if (d <= tolerance) {
        maskAlpha[i] = 0;
      } else if (feather > 0 && d < tolerance + feather) {
        maskAlpha[i] = (d - tolerance) / feather;
      }
    }
  } else {
    // Edge-seeded BFS flood fill from all border pixels using local color similarity
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    // Average border color reference so flood doesn't eat into subject tones
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let borderCount = 0;
    const stepX = Math.max(1, Math.floor(width / 24));
    const stepY = Math.max(1, Math.floor(height / 24));

    const pushSeed = (x: number, y: number) => {
      const idx = y * width + x;
      if (visited[idx]) return;
      visited[idx] = 1;
      const o = idx * 4;
      sumR += data[o];
      sumG += data[o + 1];
      sumB += data[o + 2];
      borderCount++;
      queue[tail++] = idx;
      maskAlpha[idx] = 0;
    };

    for (let x = 0; x < width; x += stepX) {
      pushSeed(x, 0);
      pushSeed(x, height - 1);
    }
    for (let y = 0; y < height; y += stepY) {
      pushSeed(0, y);
      pushSeed(width - 1, y);
    }

    const refR = borderCount ? sumR / borderCount : 0;
    const refG = borderCount ? sumG / borderCount : 0;
    const refB = borderCount ? sumB / borderCount : 0;
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy) || 1;

    // Also include remaining border pixels in queue without inflating reference skew
    for (let x = 0; x < width; x++) {
      for (const y of [0, height - 1]) {
        const idx = y * width + x;
        if (!visited[idx]) {
          const o = idx * 4;
          const dRef = colorDist(data[o], data[o + 1], data[o + 2], refR, refG, refB);
          if (dRef <= tolerance * 1.15) {
            visited[idx] = 1;
            queue[tail++] = idx;
            maskAlpha[idx] = 0;
          }
        }
      }
    }
    for (let y = 1; y < height - 1; y++) {
      for (const x of [0, width - 1]) {
        const idx = y * width + x;
        if (!visited[idx]) {
          const o = idx * 4;
          const dRef = colorDist(data[o], data[o + 1], data[o + 2], refR, refG, refB);
          if (dRef <= tolerance * 1.15) {
            visited[idx] = 1;
            queue[tail++] = idx;
            maskAlpha[idx] = 0;
          }
        }
      }
    }

    const neighbors = [-1, 1, -width, width];
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
      const po = idx * 4;
      const pr = data[po];
      const pg = data[po + 1];
      const pb = data[po + 2];

      for (let n = 0; n < 4; n++) {
        const next = idx + neighbors[n];
        if (next < 0 || next >= totalPixels || visited[next]) continue;
        // Prevent horizontal wrap-around
        if (n === 0 && x === 0) continue;
        if (n === 1 && x === width - 1) continue;

        const no = next * 4;
        const nr = data[no];
        const ng = data[no + 1];
        const nb = data[no + 2];

        const dRef = colorDist(nr, ng, nb, refR, refG, refB);
        const dPrev = colorDist(nr, ng, nb, pr, pg, pb);

        // Protect center subject gently when edgeBias > 0
        const nx = next % width;
        const ny = (next - nx) / width;
        const normDist = Math.hypot(nx - cx, ny - cy) / maxR; // 0 center .. 1 corners
        const localTol = tolerance * (1 - edgeBias * 0.4 * Math.max(0, 1 - normDist * 1.45));

        if (dRef <= localTol && dPrev <= localTol * 0.72) {
          visited[next] = 1;
          maskAlpha[next] = 0;
          queue[tail++] = next;
        } else if (feather > 0 && dRef < localTol + feather && dPrev <= localTol + feather * 0.5) {
          const soft = Math.max(0, Math.min(1, (dRef - localTol) / feather));
          maskAlpha[next] = Math.min(maskAlpha[next], soft);
          visited[next] = 1;
        }
      }
      // Keep y referenced cleanly (avoid unused lint warning)
      if (y < 0) break;
    }
  }

  // Write computed alpha back to ImageData
  let removedPixels = 0;
  for (let i = 0; i < totalPixels; i++) {
    const o = i * 4;
    const a = maskAlpha[i];
    if (a <= 0.05) {
      data[o + 3] = 0;
      removedPixels++;
    } else if (a < 0.999) {
      data[o + 3] = Math.round(data[o + 3] * a);
    }
  }

  return {
    totalPixels,
    removedPixels,
    retainedPixels: totalPixels - removedPixels,
    removedRatio: totalPixels > 0 ? removedPixels / totalPixels : 0,
  };
}

/**
 * Applies a painted user mask buffer on top of auto-removed alpha:
 * - Red-dominant stroke (r > 60 && r > g + 20) -> Erase (alpha = 0, پاک‌کن)
 * - Green-dominant stroke (g > 60 && g > r + 20) -> Keep / Restore (alpha = origAlpha, دست نزن)
 */
export function applyManualMaskOverlay(
  data: Uint8ClampedArray,
  origRgba: Uint8ClampedArray,
  maskRgba: Uint8ClampedArray,
  pixelCount: number
): void {
  const n = Math.min(pixelCount, Math.floor(data.length / 4), Math.floor(origRgba.length / 4), Math.floor(maskRgba.length / 4));
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const ma = maskRgba[o + 3];
    if (ma < 24) continue;
    const mr = maskRgba[o];
    const mg = maskRgba[o + 1];
    if (mr > 60 && mr > mg + 20) {
      // User painted Erase (red)
      const strength = Math.min(1, ma / 200);
      data[o + 3] = Math.round(data[o + 3] * (1 - strength));
    } else if (mg > 60 && mg > mr + 20) {
      // User painted Keep (green) -> restore original subject pixels cleanly
      const strength = Math.min(1, ma / 200);
      data[o] = Math.round(data[o] * (1 - strength) + origRgba[o] * strength);
      data[o + 1] = Math.round(data[o + 1] * (1 - strength) + origRgba[o + 1] * strength);
      data[o + 2] = Math.round(data[o + 2] * (1 - strength) + origRgba[o + 2] * strength);
      data[o + 3] = Math.round(data[o + 3] * (1 - strength) + origRgba[o + 3] * strength);
    }
  }
}

