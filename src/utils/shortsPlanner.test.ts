import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildEditorStateFromShort,
  getShortsStyleLabel,
  normalizeShortsCandidate,
  trimShortsCandidate,
} from "./shortsPlanner";

describe("shortsPlanner", () => {
  it("normalizes candidate bounds cleanly within video duration", () => {
    const s = normalizeShortsCandidate(
      {
        title: "لحظه انفجاری",
        start: 10,
        end: 190,
        style: "exciting",
        captions: [{ timeOffset: 1, duration: 2, text: "باورنکردنی!" }],
      },
      120,
      0,
      15,
      60
    );
    assert.equal(s.start, 10);
    assert.equal(s.end, 70);
    assert.equal(s.targetDuration, 60);
    assert.equal(s.captions.length, 1);
    assert.equal(s.status, "pending");
  });

  it("trims candidate start/end safely and preserves minimum duration", () => {
    const base = normalizeShortsCandidate(
      { title: "تست", start: 5, end: 40, style: "funny" },
      100,
      0,
      15,
      60
    );
    const trimmed = trimShortsCandidate(base, 12, 13, 100);
    assert.equal(trimmed.start, 12);
    assert.ok(trimmed.end - trimmed.start >= 3);
  });

  it("builds an editable EditorState preserving hook, captions, memes, and SFX", () => {
    const short = normalizeShortsCandidate(
      {
        id: "sh_demo",
        title: "شوخی آخر بازی",
        hookLine: "این لحظه همه رو شوکه کرد",
        start: 10,
        end: 42,
        style: "reaction",
        captions: [{ timeOffset: 4, duration: 2.5, text: "وای اینجا رو ببین" }],
        memes: [{ timeOffset: 6, duration: 1.5, memeId: "shocked_cat", caption: "واقعاً؟" }],
        sfx: [{ timeOffset: 0.2, sfxId: "boom", label: "بوم" }],
      },
      120,
      0
    );
    const state = buildEditorStateFromShort(short);
    assert.equal(state.segments.length, 1);
    assert.equal(state.segments[0].keep, true);
    assert.equal(state.textOverlays.length, 2); // hook + caption
    assert.equal(state.memeEvents.length, 1);
    assert.equal(state.sfxEvents.length, 1);
    assert.equal(getShortsStyleLabel("reaction"), "بهترین واکنش");
  });
});
