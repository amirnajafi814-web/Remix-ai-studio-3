import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ANIMATED_OVERLAY_PRESETS,
  FONT_FAMILY_PRESETS,
  MEME_PRESETS,
  SFX_PRESETS,
  TEXT_COLOR_SWATCHES,
  TEXT_STYLE_PRESETS,
  TEXT_TEMPLATES,
  TRANSITION_PRESETS,
  VIRTUAL_BACKGROUNDS,
} from "./presets";

describe("memes, stickers, SFX, transitions, overlays, and text presets", () => {
  it("contains unique meme IDs across all expanded categories", () => {
    const ids = new Set<string>();
    const counts: Record<string, number> = {
      image: 0,
      fa: 0,
      en: 0,
      sticker: 0,
      football: 0,
      gaming: 0,
      reaction: 0,
      challenge: 0,
      animated: 0,
    };

    for (const preset of MEME_PRESETS) {
      assert.ok(!ids.has(preset.id), `Duplicate meme id: ${preset.id}`);
      ids.add(preset.id);
      counts[preset.group] = (counts[preset.group] || 0) + 1;

      if (preset.kind === "image") {
        assert.ok(preset.imageUrl && preset.imageUrl.startsWith("/src/assets/images/"));
        const diskPath = path.resolve(process.cwd(), preset.imageUrl.replace(/^\/+/, ""));
        assert.ok(fs.existsSync(diskPath), `Missing meme image asset: ${diskPath}`);
      } else if (preset.kind === "sticker") {
        assert.ok(Boolean(preset.emoji), `Sticker missing emoji: ${preset.id}`);
        assert.ok(Boolean(preset.badgeText), `Sticker missing badgeText: ${preset.id}`);
      } else {
        assert.ok(Boolean(preset.badgeText), `Card missing badgeText: ${preset.id}`);
      }
    }

    assert.ok(counts.image >= 8);
    assert.ok(counts.fa >= 10);
    assert.ok(counts.en >= 8);
    assert.ok(counts.sticker >= 8);
    assert.ok(counts.football >= 5);
    assert.ok(counts.gaming >= 6);
    assert.ok(counts.reaction >= 4);
    assert.ok(counts.challenge >= 4);
    assert.ok(counts.animated >= 10);
  });

  it("defines 17 unique text styles, 11 fonts, and valid colors/templates", () => {
    assert.equal(TEXT_STYLE_PRESETS.length, 17);
    const styleIds = new Set(TEXT_STYLE_PRESETS.map((s) => s.id));
    assert.equal(styleIds.size, 17);
    assert.ok(FONT_FAMILY_PRESETS.length >= 11);

    for (const swatch of TEXT_COLOR_SWATCHES) {
      assert.match(swatch.hex, /^#[0-9A-Fa-f]{6}$/);
    }

    for (const tpl of TEXT_TEMPLATES) {
      assert.ok(styleIds.has(tpl.style), `Template references unknown style: ${tpl.style}`);
      assert.ok(tpl.text.trim().length > 0);
    }
  });

  it("has unique SFX, transition, and animated overlay IDs including Goal FX and natural foley", () => {
    const sfxIds = new Set(SFX_PRESETS.map((s) => s.id));
    assert.equal(sfxIds.size, SFX_PRESETS.length);
    assert.ok(sfxIds.has("mario_lose_retro"));
    assert.ok(sfxIds.has("goal_horn"));
    for (const naturalId of [
      "natural_applause",
      "footsteps_gravel",
      "door_knock",
      "page_flip",
      "camera_shutter_pro",
      "wind_gust",
    ] as const) {
      assert.ok(sfxIds.has(naturalId), `Missing natural SFX: ${naturalId}`);
    }

    const trIds = new Set(TRANSITION_PRESETS.map((t) => t.id));
    assert.equal(trIds.size, TRANSITION_PRESETS.length);
    assert.ok(trIds.has("page_curl"));
    assert.ok(trIds.has("liquid"));
    assert.ok(trIds.has("perspective"));

    const ovIds = new Set(ANIMATED_OVERLAY_PRESETS.map((o) => o.id));
    assert.equal(ovIds.size, ANIMATED_OVERLAY_PRESETS.length);
    assert.ok(ovIds.has("goal_our_team"));
    assert.ok(ovIds.has("goal_opponent"));
  });

  it("includes 5 virtual background studio scenes backed by real files", () => {
    assert.equal(VIRTUAL_BACKGROUNDS.length, 5);
    const ids = new Set<string>();
    for (const bg of VIRTUAL_BACKGROUNDS) {
      assert.ok(!ids.has(bg.id), `Duplicate virtual background id: ${bg.id}`);
      ids.add(bg.id);
      const diskPath = path.resolve(process.cwd(), bg.imageUrl.replace(/^\/+/, ""));
      assert.ok(fs.existsSync(diskPath), `Missing virtual background asset: ${diskPath}`);
    }
  });
});
