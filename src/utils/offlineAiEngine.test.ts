import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseOfflineCommandIntent,
  runOfflineAiEdit,
} from "./offlineAiEngine.ts";
import type { VideoSegment } from "../types/editor.ts";

describe("offlineAiEngine Phase 6 upgrades", () => {
  it("detects comedy, hook, speed ramp, and clear overlay intents in Persian", () => {
    const intent = parseOfflineCommandIntent(
      "مثل یک تدوینگر کمدی و میم ادیت بزن، قلاب قوی بساز، رمپ سرعت بزن و سوتی‌ها را کات تند بزن"
    );
    assert.equal(intent.wantComedy, true);
    assert.equal(intent.wantMeme, true);
    assert.equal(intent.wantHook, true);
    assert.equal(intent.wantSpeedRamp, true);
    assert.equal(intent.wantTrimShort, true);
    assert.equal(intent.wantSfx, true);

    const clearIntent = parseOfflineCommandIntent("این ویدیو را بدون میم و تمیز ادیت کن");
    assert.equal(clearIntent.wantClearOverlays, true);
  });

  it("performs real multi-beat cuts even when timeline already has 4 segments", () => {
    const baseSegments: VideoSegment[] = [
      { id: "s1", start: 0, end: 20, keep: true, label: "شروع", category: "intro", speed: 1, filter: "none", effect: "none", transition: "cut", zoomLevel: 1, order: 0 },
      { id: "s2", start: 20, end: 40, keep: true, label: "وسط", category: "climax", speed: 1, filter: "none", effect: "none", transition: "cut", zoomLevel: 1, order: 1 },
      { id: "s3", start: 40, end: 60, keep: true, label: "ادامه", category: "fail", speed: 1, filter: "none", effect: "none", transition: "cut", zoomLevel: 1, order: 2 },
      { id: "s4", start: 60, end: 80, keep: true, label: "پایان", category: "laugh", speed: 1, filter: "none", effect: "none", transition: "cut", zoomLevel: 1, order: 3 },
    ];

    const res = runOfflineAiEdit({
      prompt: "این ویدیو را کمدی و میم ادیت بزن، جاهای اضافه را کات بزن، زیرنویس و افکت صوتی بذار",
      duration: 80,
      channelMode: "jokes",
      segments: baseSegments,
      existingSfx: [],
      existingMemes: [],
      existingTexts: [],
    });

    assert.ok(res.segments.length > baseSegments.length, "Expected long segments to be split into more beats");
    assert.ok(res.segments.some((s) => !s.keep), "Expected non-destructive keep:false cuts");
    assert.ok(res.sfxEvents.length >= 2, "Expected synced SFX events");
    assert.ok(res.memeEvents.length >= 1, "Expected comedy meme events");
    assert.ok(res.textOverlays.length >= 2, "Expected Persian text overlays");
    assert.match(res.summary, /برش جدید/);
  });

  it("respects protected segments without splitting or deleting them", () => {
    const baseSegments: VideoSegment[] = [
      { id: "p1", start: 0, end: 30, keep: true, label: "قفل‌شده", category: "goal", speed: 1, filter: "none", effect: "none", transition: "cut", zoomLevel: 1, order: 0, protected: true },
      { id: "u1", start: 30, end: 60, keep: true, label: "آزاد", category: "other", speed: 1, filter: "none", effect: "none", transition: "cut", zoomLevel: 1, order: 1, protected: false },
    ];
    const res = runOfflineAiEdit({
      prompt: "کات تند و وایرال بزن",
      duration: 60,
      channelMode: "general",
      segments: baseSegments,
    });
    const locked = res.segments.find((s) => s.id === "p1");
    assert.ok(locked);
    assert.equal(locked.start, 0);
    assert.equal(locked.end, 30);
    assert.equal(locked.keep, true);
  });
});
