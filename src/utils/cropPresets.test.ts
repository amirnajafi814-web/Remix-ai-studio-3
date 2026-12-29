import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeCenteredCropForAspect,
  computeEyeContactAdjustment,
  CROP_RATIO_PRESETS,
} from "./cropPresets";

describe("cropPresets & AI Eye Contact helpers", () => {
  it("computes neutral crop for free aspect and centered vertical crop for 9:16 from 16:9", () => {
    assert.deepEqual(computeCenteredCropForAspect(1920, 1080, "free"), {
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    const v = computeCenteredCropForAspect(1920, 1080, "9:16");
    assert.equal(v.top, 0);
    assert.equal(v.bottom, 0);
    assert.ok(v.left > 0.3 && v.left <= 0.45);
    assert.equal(v.left, v.right);
  });

  it("computes centered horizontal crop for 16:9 from portrait 9:16 source", () => {
    const h = computeCenteredCropForAspect(1080, 1920, "16:9");
    assert.equal(h.left, 0);
    assert.equal(h.right, 0);
    assert.ok(h.top > 0.3 && h.top <= 0.45);
    assert.equal(h.top, h.bottom);
  });

  it("keeps all crop presets unique and clamped inside safe bounds", () => {
    const ids = new Set(CROP_RATIO_PRESETS.map((p) => p.id));
    assert.equal(ids.size, CROP_RATIO_PRESETS.length);
    for (const preset of CROP_RATIO_PRESETS) {
      const c = computeCenteredCropForAspect(1200, 1200, preset.id);
      for (const edge of [c.top, c.right, c.bottom, c.left]) {
        assert.ok(edge >= 0 && edge <= 0.45);
      }
    }
  });

  it("computes neutral adjustment when Eye Contact is off and subtle lift when enabled", () => {
    const off = computeEyeContactAdjustment({ eyeContact: false, eyeContactStrength: 0.9 });
    assert.equal(off.active, false);
    assert.equal(off.zoomBoost, 1);
    assert.equal(off.eyeLiftAlpha, 0);

    const on = computeEyeContactAdjustment({
      eyeContact: true,
      eyeContactStrength: 0.8,
      eyeContactOffsetX: 0.05,
      eyeContactOffsetY: -0.05,
    });
    assert.equal(on.active, true);
    assert.ok(on.zoomBoost > 1.05 && on.zoomBoost <= 1.1);
    assert.ok(on.eyeLiftAlpha > 0.1 && on.eyeLiftAlpha <= 0.25);
    assert.ok(on.brightnessBoost > 1 && on.contrastBoost > 1);
  });
});
