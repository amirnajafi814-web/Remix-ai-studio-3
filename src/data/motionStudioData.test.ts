import test from "node:test";
import assert from "node:assert/strict";
import {
  MOTION_PALETTE_PRESETS,
  PERSIAN_FONT_CHOICES,
  VIRAL_ANIMATION_STYLES,
  VIRAL_SCENARIO_TECHNIQUES,
  buildMotionPlanFromScenes,
  createDefaultMotionScenes,
  getSceneRanges,
  normalizeSceneDurations,
} from "./motionStudioData.ts";

test("VIRAL_ANIMATION_STYLES exposes all 10 numbered styles with swatches and EN/FA names", () => {
  assert.equal(VIRAL_ANIMATION_STYLES.length, 10);
  const ids = new Set(VIRAL_ANIMATION_STYLES.map((s) => s.id));
  assert.equal(ids.size, 10);
  assert.ok(VIRAL_ANIMATION_STYLES.every((s) => s.swatches.length === 3 && s.nameFa && s.nameEn));
});

test("normalizeSceneDurations scales scenes precisely to 30 seconds", () => {
  const scenes = createDefaultMotionScenes({ topic: "کالسکه مسافرتی" }).map((s, idx) => ({
    ...s,
    durationSec: idx === 0 ? 9 : 6,
  }));
  const normalized = normalizeSceneDurations(scenes, 30);
  const total = normalized.reduce((acc, s) => acc + s.durationSec, 0);
  assert.equal(Math.round(total * 10) / 10, 30);
  const ranges = getSceneRanges(normalized);
  assert.equal(ranges[0].start, 0);
  assert.equal(Math.round(ranges[ranges.length - 1].end * 10) / 10, 30);
});

test("buildMotionPlanFromScenes creates texts, transitions, FX, atmosphere, brand, and SFX", () => {
  const scenes = createDefaultMotionScenes({ topic: "آموزش ریلز", technique: "top5" });
  const style = VIRAL_ANIMATION_STYLES[9]; // Claymation
  const palette = MOTION_PALETTE_PRESETS[0];
  const font = PERSIAN_FONT_CHOICES[0];

  const plan = buildMotionPlanFromScenes({
    scenes,
    style,
    palette: palette.colors,
    useCustomPalette: true,
    fontChoice: font,
    brandName: "تدوینگر",
    includeTransitions: true,
    includeAtmosphere: true,
    includeSfx: true,
  });

  assert.ok(plan.textOverlays.length >= scenes.length * 2 + 1);
  assert.equal(plan.transitionClips.length, scenes.length - 1);
  assert.equal(plan.sfxEvents.length, scenes.length);
  assert.ok(plan.fxClips.length >= 1);
  assert.ok(plan.animatedOverlays.length >= 1);
  assert.ok(plan.textOverlays.some((t) => t.text === "تدوینگر"));
  assert.ok(VIRAL_SCENARIO_TECHNIQUES.some((t) => t.id === "top5"));
  assert.ok(VIRAL_SCENARIO_TECHNIQUES.some((t) => t.id === "sc_dialogue"));
  assert.ok(VIRAL_SCENARIO_TECHNIQUES.some((t) => t.id === "ex_price"));
  assert.ok(VIRAL_SCENARIO_TECHNIQUES.some((t) => t.id === "inco_retention"));
});
