import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHANNEL_MODES,
  getCategoriesForMode,
  getCategoryLabel,
  getChannelModeConfig,
} from "./channelModes";

describe("channelModes metadata", () => {
  it("defines all 14 channel modes including general/random and comedy with required Persian content", () => {
    const ids = CHANNEL_MODES.map((m) => m.id);
    assert.deepEqual(ids, [
      "general",
      "football",
      "boardgame",
      "eating",
      "jokes",
      "shopping",
      "dubbing",
      "vlog",
      "reaction",
      "podcast",
      "tech",
      "horror",
      "cooking",
      "comedy",
    ]);

    for (const mode of CHANNEL_MODES) {
      assert.ok(mode.name.length > 0);
      assert.ok(mode.shortName.length > 0);
      assert.ok(mode.defaultCategories.length >= 4);
      assert.ok(mode.priorities.length >= 3);
      assert.ok(mode.defaultSelectedPriorities.length >= 2);
      assert.ok(mode.quickCommands.length >= 2);
    }
  });

  it("falls back to general mode for unknown mode ids", () => {
    const fallback = getChannelModeConfig("unknown-mode");
    assert.equal(fallback.id, "general");
  });

  it("returns localized category labels and mode-specific categories", () => {
    assert.equal(getCategoryLabel("goal"), "گل بازی");
    assert.equal(getCategoryLabel("chance"), "فرصت حساس / سیو");
    assert.equal(getCategoryLabel("rules"), "قوانین و شروع");
    assert.equal(getCategoryLabel("buy"), "خرید و قیمت");
    assert.equal(getCategoryLabel("dialogue"), "دیالوگ و دوبله");
    assert.equal(getCategoryLabel("nonexistent"), "بخش عمومی");

    assert.ok(getCategoriesForMode("football").includes("chance"));
    assert.ok(getCategoriesForMode("eating").includes("countdown"));
    assert.ok(getCategoriesForMode("shopping").includes("buy"));
  });
});
