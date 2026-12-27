import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyBackgroundRemovalToImageData, DEFAULT_BG_REMOVAL } from "./backgroundRemoval.ts";

function makeTestImage(
  width: number,
  height: number,
  bg: [number, number, number],
  subject: [number, number, number]
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const inCenter = x >= width * 0.35 && x < width * 0.65 && y >= height * 0.3 && y < height * 0.7;
      const c = inCenter ? subject : bg;
      data[idx] = c[0];
      data[idx + 1] = c[1];
      data[idx + 2] = c[2];
      data[idx + 3] = 255;
    }
  }
  return data;
}

describe("backgroundRemoval", () => {
  it("leaves pixels untouched when disabled", () => {
    const data = makeTestImage(20, 20, [240, 240, 240], [200, 30, 30]);
    const stats = applyBackgroundRemovalToImageData(data, 20, 20, {
      ...DEFAULT_BG_REMOVAL,
      enabled: false,
    });
    assert.equal(stats.removedPixels, 0);
    assert.equal(data[3], 255);
  });

  it("removes uniform outer border via edge_matte while keeping contrasting center subject", () => {
    const data = makeTestImage(24, 24, [245, 245, 250], [220, 40, 35]);
    const stats = applyBackgroundRemovalToImageData(data, 24, 24, {
      ...DEFAULT_BG_REMOVAL,
      enabled: true,
      mode: "edge_matte",
      tolerance: 45,
      feather: 10,
      edgeBias: 0.3,
    });
    assert.ok(stats.removedRatio > 0.5, "should remove majority of background");
    // Top-left corner removed
    assert.equal(data[3], 0);
    // Center pixel retained
    const centerIdx = (12 * 24 + 12) * 4;
    assert.equal(data[centerIdx + 3], 255);
  });

  it("removes target color globally in chroma_plus mode", () => {
    const data = makeTestImage(20, 20, [0, 255, 0], [30, 60, 220]);
    const stats = applyBackgroundRemovalToImageData(data, 20, 20, {
      ...DEFAULT_BG_REMOVAL,
      enabled: true,
      mode: "chroma_plus",
      targetColorHex: "#00ff00",
      tolerance: 55,
      feather: 12,
    });
    assert.ok(stats.removedPixels > 200);
    assert.equal(data[3], 0);
    const centerIdx = (10 * 20 + 10) * 4;
    assert.equal(data[centerIdx + 3], 255);
  });
});
