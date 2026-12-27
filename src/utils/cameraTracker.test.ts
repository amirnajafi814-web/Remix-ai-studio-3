import assert from "node:assert/strict";
import test from "node:test";
import {
  computeTrackTransform,
  sampleCameraTrack,
  smoothTrackKeyframes,
  trackTemplateInGrayscale,
} from "./cameraTracker";

test("trackTemplateInGrayscale follows a moving bright subject patch", () => {
  const w = 64;
  const h = 48;
  const prev = new Uint8Array(w * h);
  const curr = new Uint8Array(w * h);

  const drawBox = (buf: Uint8Array, cx: number, cy: number) => {
    for (let y = cy - 4; y <= cy + 4; y++) {
      for (let x = cx - 4; x <= cx + 4; x++) {
        if (x >= 0 && x < w && y >= 0 && y < h) {
          buf[y * w + x] = 240;
        }
      }
    }
  };

  drawBox(prev, 24, 20);
  drawBox(curr, 32, 24); // moved +8 in x, +4 in y

  const res = trackTemplateInGrayscale(prev, curr, w, h, 24, 20, 6, 14);
  assert.ok(Math.abs(res.x - 32) <= 2, `expected x near 32, got ${res.x}`);
  assert.ok(Math.abs(res.y - 24) <= 2, `expected y near 24, got ${res.y}`);
  assert.ok(res.confidence > 0.7, `expected high confidence, got ${res.confidence}`);
});

test("smoothTrackKeyframes reduces jitter spikes while keeping endpoints valid", () => {
  const raw = [
    { time: 0, x: 0.2, y: 0.5, zoom: 1.3 },
    { time: 1, x: 0.9, y: 0.5, zoom: 1.3 }, // spike
    { time: 2, x: 0.3, y: 0.5, zoom: 1.3 },
    { time: 3, x: 0.4, y: 0.5, zoom: 1.3 },
  ];
  const smoothed = smoothTrackKeyframes(raw, 0.85);
  assert.equal(smoothed.length, raw.length);
  assert.ok(smoothed[1].x < raw[1].x - 0.15, "expected spike to be damped");
  assert.ok(smoothed.every((k) => k.x >= 0 && k.x <= 1));
});

test("computeTrackTransform clamps pan offsets so black bars never appear", () => {
  const track = {
    enabled: true,
    mode: "follow_subject" as const,
    targetX: 0.0, // extreme left edge
    targetY: 1.0, // extreme bottom edge
    zoom: 1.4,
    smoothing: 0.5,
    keyframes: [{ time: 5, x: 0.0, y: 1.0, zoom: 1.4 }],
  };
  const width = 1280;
  const height = 720;
  const tf = computeTrackTransform(track, 5, width, height, 1);
  const maxShiftX = ((tf.scale - 1) * width) / 2;
  const maxShiftY = ((tf.scale - 1) * height) / 2;
  assert.ok(Math.abs(tf.tx) <= maxShiftX + 0.01);
  assert.ok(Math.abs(tf.ty) <= maxShiftY + 0.01);
});

test("sampleCameraTrack interpolates smoothly between keyframes", () => {
  const track = {
    enabled: true,
    mode: "auto_reframe" as const,
    targetX: 0.5,
    targetY: 0.5,
    zoom: 1.2,
    smoothing: 0.5,
    keyframes: [
      { time: 0, x: 0.2, y: 0.4, zoom: 1.2 },
      { time: 10, x: 0.8, y: 0.6, zoom: 1.6 },
    ],
  };
  const mid = sampleCameraTrack(track, 5);
  assert.ok(mid);
  assert.ok(Math.abs(mid.x - 0.5) < 0.01);
  assert.ok(Math.abs(mid.y - 0.5) < 0.01);
  assert.ok(Math.abs(mid.zoom - 1.4) < 0.01);
});
