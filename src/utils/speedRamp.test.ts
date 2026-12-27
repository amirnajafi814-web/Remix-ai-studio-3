import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampSpeed,
  createLinearRamp,
  createSpeedRampFromPreset,
  evaluateRampPoints,
  getSegmentEffectiveDuration,
  getSegmentSpeedSummary,
  getSpeedAtProgress,
  getSpeedAtTime,
  MAX_RAMP_SPEED,
  MIN_RAMP_SPEED,
  normalizeRampPoints,
  normalizeSpeedRampInput,
  SPEED_RAMP_PRESETS,
} from "./speedRamp";

describe("speedRamp utilities", () => {
  it("clamps speed strictly inside [MIN_RAMP_SPEED, MAX_RAMP_SPEED]", () => {
    assert.equal(clampSpeed(0.01), MIN_RAMP_SPEED);
    assert.equal(clampSpeed(9.9), MAX_RAMP_SPEED);
    assert.equal(clampSpeed(Number.NaN), 1);
    assert.equal(clampSpeed(1.75), 1.75);
  });

  it("normalizes ramp points sorted with 0 and 1 endpoints", () => {
    const pts = normalizeRampPoints([
      { position: 0.7, speed: 2.0 },
      { position: 0.3, speed: 0.5 },
    ]);
    assert.equal(pts[0].position, 0);
    assert.equal(pts[pts.length - 1].position, 1);
    for (let i = 1; i < pts.length; i++) {
      assert.ok(pts[i].position > pts[i - 1].position);
    }
  });

  it("keeps all presets monotonic and within speed bounds", () => {
    for (const preset of SPEED_RAMP_PRESETS) {
      const cfg = createSpeedRampFromPreset(preset.id);
      assert.equal(cfg.enabled, preset.id !== "none");
      assert.equal(cfg.points[0].position, 0);
      assert.equal(cfg.points[cfg.points.length - 1].position, 1);
      for (const pt of cfg.points) {
        assert.ok(pt.speed >= MIN_RAMP_SPEED && pt.speed <= MAX_RAMP_SPEED);
      }
      for (let i = 1; i < cfg.points.length; i++) {
        assert.ok(cfg.points[i].position > cfg.points[i - 1].position);
      }
    }
  });

  it("interpolates linear and smooth cosine curves accurately", () => {
    const pts = [
      { position: 0, speed: 1.0 },
      { position: 1, speed: 3.0 },
    ];
    assert.equal(evaluateRampPoints(pts, 0, "linear"), 1.0);
    assert.equal(evaluateRampPoints(pts, 0.5, "linear"), 2.0);
    assert.equal(evaluateRampPoints(pts, 1, "linear"), 3.0);

    // Smooth cosine curve matches at endpoints & midpoint, and eases near start
    assert.equal(evaluateRampPoints(pts, 0, "smooth"), 1.0);
    assert.equal(evaluateRampPoints(pts, 0.5, "smooth"), 2.0);
    assert.equal(evaluateRampPoints(pts, 1, "smooth"), 3.0);
    const linearQuarter = evaluateRampPoints(pts, 0.25, "linear");
    const smoothQuarter = evaluateRampPoints(pts, 0.25, "smooth");
    assert.ok(smoothQuarter < linearQuarter);
  });

  it("computes effective duration matching analytical speed when constant", () => {
    const seg = { start: 10, end: 20, speed: 2 };
    assert.equal(getSegmentEffectiveDuration(seg), 5);
    assert.equal(getSpeedAtTime(seg, 15), 2);
  });

  it("integrates ramped effective duration strictly between min/max bounds", () => {
    const hero = createSpeedRampFromPreset("hero_slow", "smooth");
    const seg = { start: 0, end: 10, speed: 1, speedRamp: hero };
    const dur = getSegmentEffectiveDuration(seg);
    // hero_slow goes from 2.0x down to 0.45x then 1.0x -> longer than 10/2=5s, shorter than 10/0.45=22.2s
    assert.ok(dur > 5 && dur < 22.2);
    assert.equal(getSpeedAtProgress(seg, 0), 2.0);
    assert.equal(getSpeedAtProgress(seg, 1), 1.0);
  });

  it("formats speed summaries cleanly for constant and ramped segments", () => {
    assert.equal(getSegmentSpeedSummary({ speed: 1 }), "1x");
    assert.equal(getSegmentSpeedSummary({ speed: 1.5 }), "1.50x");
    const ramp = createLinearRamp(0.5, 2.5);
    assert.equal(getSegmentSpeedSummary({ speed: 1, speedRamp: ramp }), "0.5–2.5x");
  });

  it("sanitizes unknown or disabled speedRamp payloads safely", () => {
    assert.equal(normalizeSpeedRampInput(null), undefined);
    const disabled = normalizeSpeedRampInput({ enabled: false, preset: "hero_slow" });
    assert.equal(disabled?.enabled, false);
    const fallback = normalizeSpeedRampInput({ enabled: true, preset: "bogus" });
    assert.equal(fallback?.enabled, false);
    const valid = normalizeSpeedRampInput({
      enabled: true,
      preset: "montage",
      curve: "linear",
    });
    assert.equal(valid?.enabled, true);
    assert.equal(valid?.curve, "linear");
    assert.ok((valid?.points.length ?? 0) >= 2);
  });
});
