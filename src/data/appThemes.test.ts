import assert from "node:assert/strict";
import test from "node:test";
import {
  APP_THEMES,
  DEFAULT_APP_THEME_ID,
  getAppThemeById,
  isValidAppThemeId,
} from "./appThemes.ts";

test("APP_THEMES provides at least 6 curated light and dark themes with unique ids", () => {
  assert.ok(APP_THEMES.length >= 6);
  const ids = new Set(APP_THEMES.map((t) => t.id));
  assert.equal(ids.size, APP_THEMES.length);
  assert.ok(APP_THEMES.some((t) => t.tone === "dark"));
  assert.ok(APP_THEMES.some((t) => t.tone === "light"));
});

test("isValidAppThemeId and getAppThemeById fall back cleanly to default theme", () => {
  assert.equal(isValidAppThemeId("warm_cream"), true);
  assert.equal(isValidAppThemeId("arctic_mist"), true);
  assert.equal(isValidAppThemeId("non_existent_theme"), false);
  assert.equal(getAppThemeById("midnight_ocean").id, "midnight_ocean");
  assert.equal(getAppThemeById("unknown").id, DEFAULT_APP_THEME_ID);
});
