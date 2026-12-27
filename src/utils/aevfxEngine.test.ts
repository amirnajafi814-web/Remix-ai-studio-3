import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  AEVFX_CATALOG,
  AEVFX_CATEGORIES,
  createAevfxClip,
  resolveTrackedAnchor,
  sampleAevfxKeyframes,
} from "./aevfxEngine.ts";

describe("aevfxEngine", () => {
  it("contains all 28 unique After Effects-inspired VFX across 5 categories", () => {
    assert.equal(AEVFX_CATALOG.length, 28);
    const ids = new Set(AEVFX_CATALOG.map((e) => e.id));
    assert.equal(ids.size, 28);
    assert.equal(AEVFX_CATEGORIES.length, 6); // all + 5 categories
    const required = [
      "liquid_glass",
      "light_sweep",
      "ground_shadow_3d",
      "camera_perspective_3d",
      "motion_tracking_hud",
      "text_extrusion_3d",
      "hologram",
      "portal",
      "energy",
      "particles_pro",
      "liquid_distortion",
      "clone_echo",
      "parallax_3d",
      "object_attachment",
      "cinematic_reveal",
      "deep_glow",
      "long_shadow",
      "motion_blur_pro",
      "chromatic_aberration",
      "turbulent_displace",
      "displacement_map",
      "cc_light_sweep",
      "gaussian_blur",
      "roughen_edges",
      "echo_trail",
      "fractal_noise",
      "radial_blur",
      "eye_trace",
    ];
    for (const id of required) {
      assert.ok(ids.has(id as never), `missing VFX: ${id}`);
    }
  });

  it("clamps bounds safely when creating clips", () => {
    const clip = createAevfxClip("portal", -5, -2);
    assert.equal(clip.start, 0);
    assert.ok(clip.end >= 0.3);
    assert.equal(clip.enabled, true);
  });

  it("interpolates keyframes smoothly", () => {
    const clip = createAevfxClip("deep_glow", 0, 10, {
      keyframes: [
        { offset: 0, intensity: 0.4, x: 0.2, y: 0.3, scale: 0.8, angle: 0 },
        { offset: 1, intensity: 1.6, x: 0.8, y: 0.7, scale: 1.4, angle: 90 },
      ],
    });
    const mid = sampleAevfxKeyframes(clip, 0.5);
    assert.ok(Math.abs(mid.intensity - 1.0) < 0.01);
    assert.ok(Math.abs(mid.x - 0.5) < 0.01);
    assert.ok(Math.abs(mid.angle - 45) < 0.5);
  });

  it("anchors effects to camera motion tracking when enabled", () => {
    const track = {
      enabled: true,
      mode: "follow_subject" as const,
      targetX: 0.75,
      targetY: 0.35,
      zoom: 1.2,
      smoothing: 0.5,
      keyframes: [
        { time: 0, x: 0.2, y: 0.3, zoom: 1.1 },
        { time: 10, x: 0.8, y: 0.7, zoom: 1.4 },
      ],
    };
    const untracked = resolveTrackedAnchor(0.5, 0.5, false, track, 5);
    assert.equal(untracked.tracked, false);
    assert.equal(untracked.x, 0.5);

    const tracked = resolveTrackedAnchor(0.5, 0.5, true, track, 5);
    assert.equal(tracked.tracked, true);
    assert.ok(Math.abs(tracked.x - 0.5) < 0.05);
    const trackedEnd = resolveTrackedAnchor(0.5, 0.5, true, track, 10);
    assert.ok(Math.abs(trackedEnd.x - 0.8) < 0.02);
    assert.ok(Math.abs(trackedEnd.y - 0.7) < 0.02);
  });
});
