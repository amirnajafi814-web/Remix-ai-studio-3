import assert from "node:assert/strict";
import test from "node:test";
import type { VideoSegment } from "../types/editor";
import {
  applyChromaKeyToImageData,
  applySharpenToImageData,
  applyToneRecoveryToImageData,
  buildColorFilterCss,
  computeClipCropRect,
  computeDuckingMultiplier,
  computeStabilizationTransform,
  duplicateSegment,
  hexToRgb,
  revealTextByMode,
  rippleDeleteSegment,
  toggleFreezeFrameSegment,
  toggleReverseSegment,
} from "./proEffects";

function makeSegment(id: string, start: number, end: number, order: number, keep = true): VideoSegment {
  return {
    id,
    start,
    end,
    keep,
    label: id,
    speed: 1,
    filter: "none",
    effect: "none",
    transition: "cut",
    zoomLevel: 1,
    order,
  };
}

test("buildColorFilterCss returns empty string when neutral and valid CSS when adjusted", () => {
  assert.equal(buildColorFilterCss(undefined), "");
  assert.equal(buildColorFilterCss({ brightness: 0, contrast: 0, saturation: 0 }), "");
  const css = buildColorFilterCss({
    brightness: 25,
    contrast: 15,
    saturation: 30,
    exposure: 20,
    temperature: 40,
    blur: 3,
  });
  assert.ok(css.includes("brightness("));
  assert.ok(css.includes("contrast("));
  assert.ok(css.includes("saturate("));
  assert.ok(css.includes("blur(3.0px)"));
  assert.ok(css.includes("sepia("));
});

test("hexToRgb parses 3-digit and 6-digit hex strings safely", () => {
  assert.deepEqual(hexToRgb("#00ff00"), { r: 0, g: 255, b: 0 });
  assert.deepEqual(hexToRgb("#0f0"), { r: 0, g: 255, b: 0 });
  assert.deepEqual(hexToRgb("#ff3366"), { r: 255, g: 51, b: 102 });
});

test("applyChromaKeyToImageData removes pure green pixels while preserving red pixels", () => {
  // 2 pixels: pure green, pure red
  const data = new Uint8ClampedArray([
    0, 255, 0, 255,
    255, 0, 0, 255,
  ]);
  applyChromaKeyToImageData(data, {
    enabled: true,
    colorHex: "#00ff00",
    similarity: 0.2,
    smoothness: 0.1,
    spillSuppress: true,
  });
  assert.equal(data[3], 0);
  assert.equal(data[7], 255);
});

test("applySharpenToImageData increases edge contrast safely within 0..255", () => {
  // 3x3 image with bright center pixel
  const data = new Uint8ClampedArray(3 * 3 * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 100;
    data[i + 1] = 100;
    data[i + 2] = 100;
    data[i + 3] = 255;
  }
  const c = 4 * 4;
  data[c] = 150;
  data[c + 1] = 150;
  data[c + 2] = 150;
  applySharpenToImageData(data, 3, 3, 0.5);
  assert.ok(data[c] > 150);
  assert.ok(data[c] <= 255);
});

test("applyToneRecoveryToImageData lifts shadows without clipping", () => {
  const data = new Uint8ClampedArray([20, 20, 20, 255, 240, 240, 240, 255]);
  applyToneRecoveryToImageData(data, -50, 50);
  assert.ok(data[0] > 20);
  assert.ok(data[4] < 240);
});

test("computeClipCropRect clamps crop values and keeps positive size", () => {
  const rect = computeClipCropRect(1920, 1080, {
    top: 0.1,
    right: 0.1,
    bottom: 0.2,
    left: 0.05,
  });
  assert.equal(rect.sx, 96);
  assert.equal(rect.sy, 108);
  assert.equal(rect.sw, 1632);
  assert.equal(rect.sh, 756);
});

test("computeStabilizationTransform enforces crop safety margin when enabled", () => {
  const off = computeStabilizationTransform(2, 0, 1.1);
  assert.equal(off.scale, 1);
  const on = computeStabilizationTransform(2, 0.7, 1.08);
  assert.ok(on.scale >= 1.02);
  assert.ok(Math.abs(on.dx) > 0 || Math.abs(on.dy) > 0);
});

test("computeDuckingMultiplier reduces volume during active voice ranges", () => {
  const ranges = [{ start: 5, end: 10 }];
  assert.equal(computeDuckingMultiplier(ranges, 2, 0.6), 1);
  assert.ok(Math.abs(computeDuckingMultiplier(ranges, 7, 0.6) - 0.4) < 0.001);
  assert.equal(computeDuckingMultiplier(ranges, 12, 0.6), 1);
});

test("duplicateSegment clones right after source and reindexes order", () => {
  const segs = [makeSegment("a", 0, 5, 0), makeSegment("b", 5, 10, 1)];
  const { segments, newId } = duplicateSegment(segs, "a");
  assert.ok(newId);
  assert.equal(segments.length, 3);
  assert.equal(segments[0].id, "a");
  assert.equal(segments[1].id, newId);
  assert.equal(segments[2].id, "b");
  assert.deepEqual(
    segments.map((s) => s.order),
    [0, 1, 2]
  );
});

test("rippleDeleteSegment removes segment and prevents deleting last kept segment", () => {
  const segs = [makeSegment("a", 0, 5, 0), makeSegment("b", 5, 10, 1)];
  const res1 = rippleDeleteSegment(segs, "a");
  assert.equal(res1.removed, true);
  assert.equal(res1.segments.length, 1);
  assert.equal(res1.segments[0].order, 0);

  const res2 = rippleDeleteSegment(res1.segments, "b");
  assert.equal(res2.removed, false);
  assert.equal(res2.segments.length, 1);
});

test("toggleFreezeFrameSegment and toggleReverseSegment flip flags cleanly", () => {
  const segs = [makeSegment("a", 2, 10, 0)];
  const frozen = toggleFreezeFrameSegment(segs, "a", 5.25);
  assert.equal(frozen[0].freezeFrame, true);
  assert.equal(frozen[0].freezeAt, 5.25);

  const rev = toggleReverseSegment(frozen, "a");
  assert.equal(rev[0].reversed, true);
});

test("revealTextByMode supports typewriter and word-by-word reveal", () => {
  assert.equal(revealTextByMode("سلام دنیا عزیز", 0.5, "typewriter").length > 0, true);
  assert.equal(revealTextByMode("سلام دنیا عزیز", 0.34, "word_by_word"), "سلام دنیا");
  assert.equal(revealTextByMode("سلام دنیا عزیز", 1, "word_by_word"), "سلام دنیا عزیز");
});
