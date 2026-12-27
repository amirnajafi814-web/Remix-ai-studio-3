import test from "node:test";
import assert from "node:assert/strict";
import {
  createDefaultTracks,
  DEFAULT_TRACK_IDS,
  deleteClipFromEditorState,
  ensureTracks,
  estimateProxySizeBytes,
  getActiveAudioClips,
  getActiveFxClips,
  getAudioTrackGain,
  getProxyBitrate,
  getProxyDimensions,
  getVisualLayerOrder,
  isAudioTrackAudible,
  moveRange,
  reorderTracks,
  resizeRange,
  shouldRecommendProxy,
  splitAudioClipAt,
  splitRangeClipAt,
} from "./multitrackOps";
import type { EditorState } from "../types/editor";

test("createDefaultTracks includes all required multi-layer track kinds", () => {
  const tracks = createDefaultTracks();
  const kinds = new Set(tracks.map((t) => t.kind));
  for (const required of ["video", "broll", "facecam", "audio", "text", "image", "overlay", "fx", "transition", "sfx"]) {
    assert.ok(kinds.has(required as never), `missing track kind ${required}`);
  }
  const audioTracks = tracks.filter((t) => t.kind === "audio");
  assert.ok(audioTracks.length >= 2, "expected multiple independent audio tracks");
});

test("ensureTracks migrates legacy empty tracks without losing custom overrides", () => {
  const migrated = ensureTracks([
    {
      id: DEFAULT_TRACK_IDS.audioMusic,
      kind: "audio",
      label: "موسیقی متن",
      order: 105,
      visible: true,
      locked: true,
      muted: true,
      solo: false,
      volume: 0.4,
      opacity: 1,
    },
  ]);
  const music = migrated.find((t) => t.id === DEFAULT_TRACK_IDS.audioMusic)!;
  assert.equal(music.muted, true);
  assert.equal(music.locked, true);
  assert.equal(music.volume, 0.4);
  assert.ok(migrated.some((t) => t.id === DEFAULT_TRACK_IDS.video));
});

test("mute and solo audio routing enforces solo precedence accurately", () => {
  const tracks = createDefaultTracks();
  assert.equal(isAudioTrackAudible(tracks, DEFAULT_TRACK_IDS.audioMain), true);
  assert.equal(isAudioTrackAudible(tracks, DEFAULT_TRACK_IDS.audioMusic), true);

  // Mute music track
  const muted = tracks.map((t) =>
    t.id === DEFAULT_TRACK_IDS.audioMusic ? { ...t, muted: true } : t
  );
  assert.equal(getAudioTrackGain(muted, DEFAULT_TRACK_IDS.audioMusic), 0);
  assert.ok(getAudioTrackGain(muted, DEFAULT_TRACK_IDS.audioMain) > 0);

  // Solo music track (while unmuted) silences other tracks
  const soloed = tracks.map((t) =>
    t.id === DEFAULT_TRACK_IDS.audioMusic ? { ...t, solo: true, volume: 0.7 } : t
  );
  assert.equal(getAudioTrackGain(soloed, DEFAULT_TRACK_IDS.audioMusic), 0.7);
  assert.equal(getAudioTrackGain(soloed, DEFAULT_TRACK_IDS.audioMain), 0);
  assert.equal(getAudioTrackGain(soloed, DEFAULT_TRACK_IDS.sfx), 0);
});

test("reorderTracks swaps visual layer order cleanly", () => {
  const tracks = createDefaultTracks();
  const before = getVisualLayerOrder(tracks).map((t) => t.id);
  const imageIdx = before.indexOf(DEFAULT_TRACK_IDS.image);
  const textIdx = before.indexOf(DEFAULT_TRACK_IDS.text);
  assert.ok(imageIdx < textIdx, "text starts above image layer");

  const reordered = reorderTracks(tracks, DEFAULT_TRACK_IDS.image, "up");
  const after = getVisualLayerOrder(reordered).map((t) => t.id);
  assert.ok(after.indexOf(DEFAULT_TRACK_IDS.image) > after.indexOf(DEFAULT_TRACK_IDS.text));
});

test("moveRange, resizeRange, and split helpers maintain exact bounds", () => {
  const moved = moveRange(2, 5, 10, 12);
  assert.deepEqual(moved, { start: 9, end: 12 });

  const resizedStart = resizeRange(2, 6, "start", -1, 12);
  assert.deepEqual(resizedStart, { start: 1, end: 6 });

  const resizedMin = resizeRange(2, 2.5, "end", -5, 12, 0.3);
  assert.deepEqual(resizedMin, { start: 2, end: 2.3 });

  const splitAudio = splitAudioClipAt(
    [{ id: "a1", name: "Beat", start: 1, duration: 5, trimStart: 0.5, volume: 0.9 }],
    "a1",
    3
  );
  assert.equal(splitAudio.length, 2);
  assert.equal(splitAudio[0].duration, 2);
  assert.equal(splitAudio[1].start, 3);
  assert.equal(splitAudio[1].duration, 3);
  assert.equal(splitAudio[1].trimStart, 2.5);

  const splitBroll = splitRangeClipAt(
    [{ id: "b1", start: 2, end: 8, name: "Cutaway", trimStart: 1 }],
    "b1",
    5,
    "broll"
  );
  assert.equal(splitBroll.length, 2);
  assert.equal(splitBroll[0].end, 5);
  assert.equal(splitBroll[1].start, 5);
  assert.equal(splitBroll[1].trimStart, 4);
});

test("active layer queries honor visibility, fade envelopes, and deleteClipFromEditorState", () => {
  const tracks = createDefaultTracks().map((t) =>
    t.id === DEFAULT_TRACK_IDS.fx ? { ...t, visible: false } : t
  );
  const fx = getActiveFxClips(
    [{ id: "f1", trackId: DEFAULT_TRACK_IDS.fx, effect: "shake", label: "Shake", start: 0, end: 5, intensity: 1 }],
    2,
    tracks
  );
  assert.equal(fx.length, 0, "hidden FX track must not render");

  const aud = getActiveAudioClips(
    [{ id: "a1", trackId: DEFAULT_TRACK_IDS.audioMusic, name: "Music", start: 0, duration: 4, trimStart: 0, volume: 1, fadeIn: 1 }],
    0.5,
    tracks
  );
  assert.equal(aud.length, 1);
  assert.ok(aud[0].effectiveGain > 0.35 && aud[0].effectiveGain < 0.45);

  const baseState: EditorState = {
    segments: [],
    sfxEvents: [],
    memeEvents: [],
    textOverlays: [],
    animatedOverlays: [{ id: "ov1", trackId: DEFAULT_TRACK_IDS.overlay, kind: "confetti", label: "Party", start: 0, end: 2, opacity: 1, intensity: 1 }],
  };
  const removed = deleteClipFromEditorState(baseState, { type: "overlay", id: "ov1" });
  assert.equal(removed.animatedOverlays?.length, 0);
});

test("proxy sizing and recommendation scale accurately for 4K / 30 GB workflows", () => {
  const dim16 = getProxyDimensions("480p", 3840, 2160);
  assert.deepEqual(dim16, { width: 854, height: 480 });

  const dimVert = getProxyDimensions("360p", 1080, 1920);
  assert.equal(dimVert.width, 360);
  assert.equal(dimVert.height, 640);

  assert.ok(getProxyBitrate("360p", "fast") < getProxyBitrate("720p", "sharp"));
  const est = estimateProxySizeBytes(3600, "480p", "balanced");
  assert.ok(est > 300 * 1024 * 1024 && est < 800 * 1024 * 1024);

  // 30 GB source definitely recommends proxy
  assert.equal(shouldRecommendProxy(30 * 1024 ** 3, 3840, 2160, 10800), true);
  // Small short clip on desktop does not force proxy
  assert.equal(shouldRecommendProxy(20 * 1024 ** 2, 1280, 720, 30, 500, false), false);
  // Medium clip on Android recommends proxy
  assert.equal(shouldRecommendProxy(220 * 1024 ** 2, 1280, 720, 300, 500, true), true);
});
