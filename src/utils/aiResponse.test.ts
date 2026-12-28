import test from "node:test";
import assert from "node:assert/strict";
import {
  clampNum,
  mapFriendlyAiError,
  safeParseJsonObject,
  sanitizeHookRetentionResponse,
  sanitizeShortsList,
} from "./aiResponse";

test("safeParseJsonObject parses direct JSON, fenced JSON, and prose-wrapped JSON", () => {
  assert.deepEqual(safeParseJsonObject('{"ok":true,"n":3}'), { ok: true, n: 3 });
  assert.deepEqual(safeParseJsonObject('```json\n{"a":"متن {تستی}"}\n```'), {
    a: "متن {تستی}",
  });
  assert.deepEqual(
    safeParseJsonObject('پاسخ آماده شد:\n{"summary":"عالی","count":2}\nموفق باشید'),
    { summary: "عالی", count: 2 }
  );
  assert.equal(safeParseJsonObject("<html>502 Bad Gateway</html>"), null);
  assert.equal(safeParseJsonObject("[1,2,3]"), null);
  assert.equal(safeParseJsonObject(""), null);
});

test("clampNum safely guards NaN and out-of-range values", () => {
  assert.equal(clampNum("not-a-number", 0, 10, 5), 5);
  assert.equal(clampNum(-20, 0, 10, 5), 0);
  assert.equal(clampNum(99, 0, 10, 5), 10);
  assert.equal(clampNum(4.5, 0, 10, 5), 4.5);
});

test("sanitizeShortsList clamps invalid ranges, filters bad IDs, and bounds scores", () => {
  const allowedMemes = new Set(["shocked_cat", "cool_dog"]);
  const allowedSfx = new Set(["whoosh", "boom"]);
  const out = sanitizeShortsList(
    [
      {
        title: "شورت خنده‌دار",
        start: -5,
        end: 999,
        style: "invalid_style",
        estimatedScore: 150,
        memes: [{ timeOffset: 99, duration: 20, memeId: "bad_meme", caption: "هی" }],
        sfx: [{ timeOffset: -2, sfxId: "bad_sfx", label: "صدا" }],
      },
      null,
    ],
    60,
    15,
    40,
    allowedMemes,
    allowedSfx
  );

  assert.equal(out.length, 1);
  assert.equal(out[0].start, 0);
  assert.ok(out[0].end <= 45);
  assert.equal(out[0].style, "exciting");
  assert.equal(out[0].estimatedScore, 96);
  assert.equal(out[0].memes[0].memeId, "shocked_cat");
  assert.equal(out[0].sfx[0].sfxId, "whoosh");
  assert.ok(out[0].cuts.length >= 1);
});

test("sanitizeHookRetentionResponse repairs malformed hooks, drops, and bridges", () => {
  const out = sanitizeHookRetentionResponse(
    {
      overallEstimatedScore: "NaN",
      hooks: [
        { category: "bad", text: "این صحنه باورکردنی نبود!", sourceTime: 999, teaserDuration: 100 },
        { text: "   " },
      ],
      dropPoints: [{ time: 50, endTime: 10, severity: "extreme", fixType: "magic" }],
      bridges: [{ time: 20, text: "تا آخر ببین چه اتفاقی افتاد", paysOffAt: 5 }],
      actionableFixes: ["یک تیتر قوی بزن", "", 123],
    },
    60
  );

  assert.equal(out.overallEstimatedScore, 72);
  assert.equal(out.hooks.length, 1);
  assert.equal(out.hooks[0].category, "curiosity");
  assert.ok(out.hooks[0].sourceTime <= 59.5);
  assert.ok(out.hooks[0].teaserDuration <= 12);
  assert.equal(out.dropPoints[0].severity, "medium");
  assert.equal(out.dropPoints[0].fixType, "zoom");
  assert.ok(out.dropPoints[0].endTime > out.dropPoints[0].time);
  assert.ok(out.bridges[0].paysOffAt > out.bridges[0].time);
  assert.deepEqual(out.actionableFixes, ["یک تیتر قوی بزن"]);
});

test("mapFriendlyAiError returns helpful Persian messages", () => {
  assert.match(mapFriendlyAiError(429, "RESOURCE_EXHAUSTED"), /سهمیه/);
  assert.match(mapFriendlyAiError(504, "timeout"), /زمان پاسخ‌گویی/);
  assert.match(mapFriendlyAiError(403, "PERMISSION_DENIED"), /دسترسی/);
});
