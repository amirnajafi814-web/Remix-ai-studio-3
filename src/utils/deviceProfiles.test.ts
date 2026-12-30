import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ALL_PERFORMANCE_PROFILES,
  detectSuggestedDeviceProfile,
  estimateRecommendedStorageNote,
  getDeviceFamily,
  getPreviewCanvasScale,
  getProfilesForFamily,
  getRecommended8kWorkflowTip,
  is8kSource,
  isS24Profile,
  isValidPerformanceProfile,
} from "./deviceProfiles.ts";

describe("deviceProfiles", () => {
  it("exposes exactly 3 tiers for Redmi Note 14 and 3 tiers for Galaxy S24 Ultra", () => {
    const note14 = getProfilesForFamily("note14");
    const s24 = getProfilesForFamily("s24_ultra");

    assert.equal(note14.length, 3);
    assert.equal(s24.length, 3);
    assert.equal(ALL_PERFORMANCE_PROFILES.length, 6);

    assert.deepEqual(
      note14.map((p) => p.id),
      ["lite", "balanced", "high"]
    );
    assert.deepEqual(
      s24.map((p) => p.id),
      ["s24_eco", "s24_balanced", "s24_ultra_8k"]
    );
  });

  it("preserves backward compatibility and classifies device families accurately", () => {
    assert.equal(isValidPerformanceProfile("balanced"), true);
    assert.equal(isValidPerformanceProfile("s24_ultra_8k"), true);
    assert.equal(isValidPerformanceProfile("unknown_device"), false);

    assert.equal(getDeviceFamily("balanced"), "note14");
    assert.equal(getDeviceFamily("s24_balanced"), "s24_ultra");
    assert.equal(isS24Profile("s24_eco"), true);
    assert.equal(isS24Profile("high"), false);

    assert.ok(getPreviewCanvasScale("lite") < getPreviewCanvasScale("balanced"));
    assert.ok(getPreviewCanvasScale("s24_eco") < getPreviewCanvasScale("s24_balanced"));
    assert.equal(getPreviewCanvasScale("s24_ultra_8k"), 1);
  });

  it("detects S24 Ultra user agents and generates smart 8K proxy / storage tips", () => {
    assert.equal(
      detectSuggestedDeviceProfile("Mozilla/5.0 (Linux; Android 16; SM-S928B) Chrome/135.0"),
      "s24_balanced"
    );
    assert.equal(
      detectSuggestedDeviceProfile("Mozilla/5.0 (Linux; Android 14; Redmi Note 14)"),
      "balanced"
    );
    assert.equal(detectSuggestedDeviceProfile("Macintosh; Intel Mac OS X"), "high");

    assert.equal(is8kSource(7680, 4320), true);
    assert.equal(is8kSource(4320, 7680), true);
    assert.equal(is8kSource(3840, 2160), false);

    const tip = getRecommended8kWorkflowTip({
      sourceWidth: 7680,
      sourceHeight: 4320,
      profile: "s24_balanced",
      freeBytes: 60 * 1024 * 1024 * 1024,
    });
    assert.ok(tip && tip.includes("8K") && tip.includes("1080p"));

    const warn = estimateRecommendedStorageNote(12 * 1024 * 1024 * 1024, "s24_ultra_8k");
    assert.equal(warn.status, "warn");
  });
});
