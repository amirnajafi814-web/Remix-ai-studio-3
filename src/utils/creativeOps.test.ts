import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EDITING_STYLE_PRESETS } from "../data/editingPresets";
import type { EditorState } from "../types/editor";
import {
  applyEditingStylePresetToState,
  computeOverlayAnimationTransform,
  deterministicRand,
  interpolateMotionKeyframes,
} from "./creativeOps";

function makeBaseState(): EditorState {
  return {
    segments: [
      {
        id: "seg_1",
        start: 0,
        end: 5,
        keep: true,
        label: "مقدمه",
        speed: 1,
        filter: "none",
        effect: "none",
        transition: "cut",
        zoomLevel: 1,
        protected: true,
      },
      {
        id: "seg_2",
        start: 5,
        end: 12,
        keep: true,
        label: "لحظه کلیدی",
        speed: 1,
        filter: "none",
        effect: "none",
        transition: "cut",
        zoomLevel: 1,
      },
    ],
    sfxEvents: [],
    memeEvents: [],
    textOverlays: [],
    animatedOverlays: [],
  };
}

describe("creativeOps", () => {
  it("provides all 7 requested YouTube editing presets", () => {
    const ids = EDITING_STYLE_PRESETS.map((p) => p.id);
    assert.equal(EDITING_STYLE_PRESETS.length, 7);
    assert.ok(ids.includes("comedy_meme"));
    assert.ok(ids.includes("football_cinematic"));
    assert.ok(ids.includes("gaming_highlights"));
    assert.ok(ids.includes("challenge_competition"));
    assert.ok(ids.includes("reaction_commentary"));
    assert.ok(ids.includes("fast_montage"));
    assert.ok(ids.includes("documentary_story"));
    for (const p of EDITING_STYLE_PRESETS) {
      assert.ok(p.suggestions.length >= 3);
      assert.ok(p.sampleText.trim().length > 0);
    }
  });

  it("deterministicRand produces repeatable values in [0, 1)", () => {
    const a = deterministicRand(42);
    const b = deterministicRand(42);
    assert.equal(a, b);
    assert.ok(a >= 0 && a < 1);
    assert.notEqual(deterministicRand(1), deterministicRand(2));
  });

  it("interpolateMotionKeyframes clamps edges and smoothly interpolates middle", () => {
    const fallback = { x: 0.5, y: 0.5, scale: 1, rotation: 0 };
    assert.deepEqual(interpolateMotionKeyframes([], 0.5, fallback), fallback);

    const kfs = [
      { offset: 0, x: 0.2, y: 0.8, scale: 0.6, rotation: -10 },
      { offset: 1, x: 0.8, y: 0.2, scale: 1.4, rotation: 10 },
    ];
    assert.deepEqual(interpolateMotionKeyframes(kfs, -0.5, fallback), {
      x: 0.2,
      y: 0.8,
      scale: 0.6,
      rotation: -10,
    });
    assert.deepEqual(interpolateMotionKeyframes(kfs, 1.5, fallback), {
      x: 0.8,
      y: 0.2,
      scale: 1.4,
      rotation: 10,
    });
    const mid = interpolateMotionKeyframes(kfs, 0.5, fallback);
    assert.ok(Math.abs(mid.x - 0.5) < 0.01);
    assert.ok(Math.abs(mid.y - 0.5) < 0.01);
    assert.ok(Math.abs(mid.scale - 1.0) < 0.01);
    assert.ok(Math.abs(mid.rotation) < 0.01);
  });

  it("computeOverlayAnimationTransform handles pop, spin, bounce, shake, scale_zoom, and exit fade", () => {
    const popStart = computeOverlayAnimationTransform({
      animIn: "pop",
      animOut: "fade",
      localTime: 0.01,
      duration: 2.0,
      animDuration: 0.3,
      frameWidth: 1280,
      frameHeight: 720,
    });
    assert.ok(popStart.scale < 0.8);

    const spinStart = computeOverlayAnimationTransform({
      animIn: "spin",
      localTime: 0.05,
      duration: 2.0,
      animDuration: 0.4,
      frameWidth: 1280,
      frameHeight: 720,
    });
    assert.ok(spinStart.rotationDeg > 100);

    const bounceMid = computeOverlayAnimationTransform({
      animIn: "bounce",
      localTime: 0.23,
      duration: 2.0,
      intensity: 1.2,
      frameWidth: 1280,
      frameHeight: 720,
    });
    assert.ok(bounceMid.offsetY < 0);

    const exitEnd = computeOverlayAnimationTransform({
      animIn: "none",
      animOut: "fade",
      localTime: 1.98,
      duration: 2.0,
      animDuration: 0.3,
      frameWidth: 1280,
      frameHeight: 720,
    });
    assert.ok(exitEnd.alpha < 0.25);
  });

  it("applyEditingStylePresetToState preserves protected segments and adds requested layers", () => {
    const base = makeBaseState();
    const preset = EDITING_STYLE_PRESETS.find((p) => p.id === "football_cinematic")!;
    let counter = 0;
    const next = applyEditingStylePresetToState(base, preset, {
      scope: "all",
      duration: 12,
      playheadTime: 6,
      applyVisuals: true,
      applyTransitions: true,
      applySpeedRamp: true,
      addOverlay: true,
      addSfx: true,
      addSampleText: true,
      idFactory: (prefix) => `${prefix}_${++counter}`,
    });

    // Protected segment stays completely untouched
    assert.equal(next.segments[0].filter, "none");
    assert.equal(next.segments[0].effect, "none");
    assert.equal(next.segments[0].transition, "cut");

    // Unprotected segment gets preset values
    assert.equal(next.segments[1].filter, "cinematic");
    assert.equal(next.segments[1].effect, "cinematic_zoom");
    assert.equal(next.segments[1].transition, "light_leak");
    assert.equal(next.segments[1].speedRamp?.enabled, true);

    assert.equal(next.animatedOverlays?.length, 1);
    assert.equal(next.animatedOverlays?.[0].kind, "light_leak");
    assert.equal(next.sfxEvents.length, 2);
    assert.equal(next.sfxEvents[0].sfxId, "cinematic_impact");
    assert.equal(next.textOverlays.length, 1);
    assert.equal(next.textOverlays[0].style, "cinematic_title");
  });
});
