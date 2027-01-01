import test from "node:test";
import assert from "node:assert/strict";
import {
  CONTENT_STUDIO_CATEGORIES,
  CONTENT_STUDIO_TECHNIQUES,
  buildOfflineContentScenario,
  parseScriptToMotionScenes,
} from "./contentStudio.ts";

test("CONTENT_STUDIO_TECHNIQUES includes all screenshot categories and techniques", () => {
  assert.ok(CONTENT_STUDIO_CATEGORIES.length >= 6);
  const ids = new Set(CONTENT_STUDIO_TECHNIQUES.map((t) => t.id));
  assert.ok(ids.has("reels_sc"));
  assert.ok(ids.has("reels_top5"));
  assert.ok(ids.has("reels_ex"));
  assert.ok(ids.has("reels_inco"));
  assert.ok(ids.has("reels_fear"));
  assert.ok(ids.has("warmup_d1"));
  assert.ok(ids.has("warmup_d6"));
  assert.ok(ids.has("story_interactive"));
  assert.ok(ids.has("story_product"));
  assert.ok(ids.has("story_blog"));
  assert.ok(ids.has("story_today_topic"));
});

test("buildOfflineContentScenario produces rich Persian bulk scripts and 6 scenes", () => {
  const res = buildOfflineContentScenario({
    techniqueId: "reels_top5",
    topic: "کالسکه مسافرتی",
    productName: "کالسکه سبک تدوین",
    brandName: "آرامش سفر",
    description: "وزن کم، تاشو با یک دست",
    language: "fa",
    creativity: 0.7,
    bulkCount: 2,
    durationSec: 30,
  });

  assert.equal(res.source, "local");
  assert.equal(res.items.length, 2);
  assert.equal(res.scenes.length, 6);
  assert.ok(res.formattedScript.includes("TOP5"));
  assert.ok(res.formattedScript.includes("کالسکه"));
  const sum = res.scenes.reduce((a, s) => a + s.durationSec, 0);
  assert.equal(Math.round(sum), 30);
});

test("parseScriptToMotionScenes converts arbitrary edited scripts into 6 balanced scenes", () => {
  const script = `
    1) قلاب اول: هیچ‌کس این راز را نمی‌گوید
    2) نکته دوم: نور خوب نصف تدوین است
    3) نکته سوم: صداگذاری حرفه‌ای
    4) نکته چهارم: ریتم تند و برش دقیق
    5) نکته پنجم: زیرنویس خوانا
    6) پایان: ذخیره و ارسال کن
  `;
  const scenes = parseScriptToMotionScenes(script, {
    topic: "تدوین ریلز",
    durationSec: 30,
  });
  assert.equal(scenes.length, 6);
  assert.ok(scenes.every((s) => s.headline.length > 0 && s.durationSec > 0));
  assert.equal(Math.round(scenes.reduce((a, s) => a + s.durationSec, 0)), 30);
});
