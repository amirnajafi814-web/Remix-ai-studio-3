import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mergeMotionGraphicsIntoState,
  MOTION_GRAPHICS_STYLES,
  sanitizeMotionGraphicsPlan,
} from "./motionGraphicsPlanner";

const BASE_OPTS = {
  duration: 90,
  styleId: "viral_kinetic" as const,
  intensity: 1,
  includeAtmosphere: true,
  includeTransitions: true,
  includeSfx: true,
  allowedTextStyles: new Set(["bold_pop", "lower_third", "neon_glow", "glass_card"]),
  allowedEffects: new Set(["punch_in", "shake", "rgb_split", "cinematic_zoom"]),
  allowedFilters: new Set(["warm", "moody"]),
  allowedTransitions: new Set(["zoom_punch", "neon_sweep", "bokeh_fade"]),
  allowedOverlays: new Set(["speed_lines", "confetti", "rain_fall", "fireworks_spark"]),
  allowedSfx: new Set(["whoosh", "pop", "bass_drop", "boom"]),
  idPrefix: "test-mg",
};

describe("motionGraphicsPlanner", () => {
  it("defines 6 motion graphics style presets with Persian labels and default prompts", () => {
    assert.equal(MOTION_GRAPHICS_STYLES.length, 6);
    assert.equal(MOTION_GRAPHICS_STYLES[0].id, "random_auto");
    for (const s of MOTION_GRAPHICS_STYLES) {
      assert.ok(s.label.length > 0);
      assert.ok(s.defaultPrompt.length > 10);
    }
  });

  it("sanitizes valid items, clamps out-of-range timings, and strips invalid preset IDs", () => {
    const plan = sanitizeMotionGraphicsPlan(
      {
        summary: "موشن گرافیک تست",
        textOverlays: [
          {
            text: "لحظه طلایی!",
            start: -5,
            end: 2.5,
            style: "invalid_style",
            animIn: "elastic_pop",
            animOut: "fade",
            fontFamily: "Lalezar",
            customColor: "#FBBF24",
            x: 0.99,
            y: 0.2,
            scale: 1.2,
          },
          { text: "   ", start: 4, end: 6 },
        ],
        fxClips: [
          { effect: "punch_in", filter: "warm", start: 10, end: 13, intensity: 0.9 },
          { effect: "bad_fx", start: 1, end: 2 },
        ],
        transitionClips: [
          { transition: "zoom_punch", start: 89.5, end: 120, label: "زوم پانچ" },
          { transition: "cut", start: 4, end: 5 },
        ],
        animatedOverlays: [
          { kind: "confetti", start: 20, end: 25, intensity: 1.1, speed: 1.4 },
          { kind: "unknown_ov", start: 1, end: 3 },
        ],
        sfxEvents: [
          { time: 150, sfxId: "whoosh", volume: 0.8, label: "ووش" },
          { time: 5, sfxId: "not_a_sfx", volume: 0.5 },
        ],
      },
      BASE_OPTS
    );

    assert.equal(plan.textOverlays.length, 1);
    assert.equal(plan.textOverlays[0].start, 0);
    assert.equal(plan.textOverlays[0].style, "bold_pop");
    assert.equal(plan.textOverlays[0].x, 0.86);
    assert.equal(plan.textOverlays[0].fontFamily, '"Lalezar", "Vazirmatn", sans-serif');
    assert.equal(plan.fxClips.length, 1);
    assert.equal(plan.fxClips[0].filter, "warm");
    assert.equal(plan.transitionClips.length, 1);
    assert.equal(plan.transitionClips[0].end, 90);
    assert.equal(plan.animatedOverlays.length, 1);
    assert.equal(plan.sfxEvents.length, 1);
    assert.equal(plan.sfxEvents[0].time, 89.9);
  });

  it("respects toggle flags to omit atmosphere, transitions, or SFX", () => {
    const plan = sanitizeMotionGraphicsPlan(
      {
        textOverlays: [{ text: "سلام", start: 0, end: 2 }],
        transitionClips: [{ transition: "neon_sweep", start: 2, end: 3 }],
        animatedOverlays: [{ kind: "rain_fall", start: 0, end: 5 }],
        sfxEvents: [{ time: 1, sfxId: "pop" }],
      },
      {
        ...BASE_OPTS,
        includeAtmosphere: false,
        includeTransitions: false,
        includeSfx: false,
      }
    );

    assert.equal(plan.textOverlays.length, 1);
    assert.equal(plan.transitionClips.length, 0);
    assert.equal(plan.animatedOverlays.length, 0);
    assert.equal(plan.sfxEvents.length, 0);
  });

  it("merges plans cleanly in append and replace modes without dropping existing clips on append", () => {
    const prev = {
      textOverlays: [{ id: "old-t", start: 0, end: 1, text: "قبلی", style: "subtitle" as const, x: 0.5, y: 0.8, scale: 1 }],
      fxClips: [{ id: "old-f", trackId: "fx-1", effect: "shake" as const, label: "لرزش", start: 2, end: 4, intensity: 0.8 }],
      transitionClips: [],
      animatedOverlays: [],
      sfxEvents: [{ id: "old-s", time: 1, sfxId: "boom" as const, volume: 0.7, label: "بوم" }],
    };
    const plan = sanitizeMotionGraphicsPlan(
      {
        textOverlays: [{ text: "جدید", start: 5, end: 7, style: "neon_glow" }],
        fxClips: [{ effect: "rgb_split", start: 5, end: 7 }],
        sfxEvents: [{ time: 5, sfxId: "whoosh" }],
      },
      BASE_OPTS
    );

    const appended = mergeMotionGraphicsIntoState(prev, plan, "append");
    assert.equal(appended.textOverlays.length, 2);
    assert.equal(appended.fxClips?.length, 2);
    assert.equal(appended.sfxEvents.length, 2);

    const replaced = mergeMotionGraphicsIntoState(prev, plan, "replace");
    assert.equal(replaced.textOverlays.length, 1);
    assert.equal(replaced.textOverlays[0].text, "جدید");
    assert.equal(replaced.sfxEvents.length, 1);
  });
});
