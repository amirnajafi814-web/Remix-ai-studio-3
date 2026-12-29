import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExportFilename,
  buildOutputTimelineMap,
  computeOutputDimensions,
  estimateExportSizeBytes,
  formatEta,
  getCodecBitrateLimits,
  getOrderedKeptSegments,
  mapSourceTimeToOutputTime,
  mergeAiSegmentsRespectingProtected,
  reorderSegment,
  resolveEffectiveExportBitrates,
  resolveOutputTime,
  scanTopLevelMp4Boxes,
  validateExportOutput,
  validateStorageForExport,
  verifyExportContainerHeader,
} from "./exportPlanner";
import { createSpeedRampFromPreset } from "./speedRamp";
import type { VideoSegment } from "../types/editor";

const makeSeg = (overrides: Partial<VideoSegment>): VideoSegment => ({
  id: overrides.id || "s",
  start: overrides.start ?? 0,
  end: overrides.end ?? 10,
  keep: overrides.keep ?? true,
  label: overrides.label || "clip",
  speed: overrides.speed ?? 1,
  filter: "none",
  effect: "none",
  transition: "cut",
  zoomLevel: 1,
  ...overrides,
});

test("computeOutputDimensions always returns even dimensions for H.264", () => {
  for (const ratio of ["16:9", "9:16", "1:1"] as const) {
    for (const res of ["720p", "1080p", "4k", "8k"] as const) {
      const { width, height } = computeOutputDimensions(ratio, res);
      assert.equal(width % 2, 0, `${ratio} ${res} width must be even`);
      assert.equal(height % 2, 0, `${ratio} ${res} height must be even`);
      assert.ok(width >= 720 && height >= 720);
    }
  }
  assert.deepEqual(computeOutputDimensions("16:9", "1080p"), { width: 1920, height: 1080 });
  assert.deepEqual(computeOutputDimensions("16:9", "4k"), { width: 3840, height: 2160 });
  assert.deepEqual(computeOutputDimensions("16:9", "8k"), { width: 7680, height: 4320 });
  assert.deepEqual(computeOutputDimensions("9:16", "8k"), { width: 4320, height: 7680 });
  assert.deepEqual(computeOutputDimensions("1:1", "8k"), { width: 4320, height: 4320 });
  assert.deepEqual(computeOutputDimensions("9:16", "720p"), { width: 720, height: 1280 });
  assert.deepEqual(
    computeOutputDimensions("16:9", "source", { width: 7680, height: 4320 }),
    { width: 7680, height: 4320 }
  );
  const lim8k120 = getCodecBitrateLimits(7680, 4320, 120, "hevc");
  const lim4k60 = getCodecBitrateLimits(3840, 2160, 60, "hevc");
  assert.ok(lim8k120.recommendedBps > lim4k60.recommendedBps);
  assert.ok(lim8k120.maxUsefulBps <= 240_000_000);
  const tooLow8k = resolveEffectiveExportBitrates({
    durationSec: 1800,
    width: 7680,
    height: 4320,
    resolution: "8k",
    fps: 60,
    quality: "high",
    codec: "h264",
    mode: "target_size",
    targetSizeGb: 4,
    audioBitrateKbps: 160,
    includeAudio: true,
  });
  assert.equal(tooLow8k.feasibility, "too_low");
  assert.equal(tooLow8k.recommendedResolution, "4k");
});

test("reorderSegment and getOrderedKeptSegments honor explicit order and skip deleted clips", () => {
  const segs = [
    makeSeg({ id: "a", start: 0, end: 5, keep: true }),
    makeSeg({ id: "b", start: 5, end: 10, keep: false }),
    makeSeg({ id: "c", start: 10, end: 15, keep: true }),
  ];
  const moved = reorderSegment(segs, "c", "up");
  const movedAgain = reorderSegment(moved, "c", "up");
  const kept = getOrderedKeptSegments(movedAgain);
  assert.deepEqual(
    kept.map((s) => s.id),
    ["c", "a"]
  );
});

test("buildOutputTimelineMap and resolveOutputTime handle reordered & speed-ramped segments", () => {
  const segs = [
    makeSeg({ id: "first", start: 10, end: 20, speed: 2, order: 0 }),
    makeSeg({
      id: "second",
      start: 0,
      end: 10,
      speed: 1,
      order: 1,
      speedRamp: createSpeedRampFromPreset("hero_slow", "smooth"),
    }),
  ];
  const map = buildOutputTimelineMap(segs);
  assert.equal(map.entries.length, 2);
  // First segment is 10s at 2x => 5s output
  assert.ok(Math.abs(map.entries[0].outDuration - 5) < 0.05);
  const atMidFirst = resolveOutputTime(map.entries, 2.5);
  assert.equal(atMidFirst?.segment.id, "first");
  assert.ok(Math.abs((atMidFirst?.sourceTime ?? 0) - 15) < 0.15);

  const atStartSecond = resolveOutputTime(map.entries, 5.1);
  assert.equal(atStartSecond?.segment.id, "second");
  assert.ok((atStartSecond?.sourceTime ?? 0) < 1);

  const mappedSrc = mapSourceTimeToOutputTime(map.entries, 15);
  assert.ok(mappedSrc !== null && Math.abs(mappedSrc - 2.5) < 0.15);
  assert.equal(mapSourceTimeToOutputTime(map.entries, 99), null);
});

test("mergeAiSegmentsRespectingProtected prevents AI from deleting locked segments", () => {
  const prev = [
    makeSeg({ id: "s1", start: 0, end: 10, keep: true }),
    makeSeg({ id: "lock1", start: 10, end: 20, keep: true, protected: true, label: "گل طلایی" }),
    makeSeg({ id: "s3", start: 20, end: 30, keep: true }),
  ];
  // AI tries to mark the entire 0..30 span as keep: false
  const ai = [makeSeg({ id: "ai-all", start: 0, end: 30, keep: false, label: "حذف‌شده" })];
  const merged = mergeAiSegmentsRespectingProtected(prev, ai);
  const locked = merged.find((s) => s.id === "lock1");
  assert.ok(locked, "Protected segment must survive AI edit");
  assert.equal(locked?.keep, true);
  assert.equal(locked?.protected, true);
  assert.equal(locked?.label, "گل طلایی");
  assert.equal(merged.length, 3);
});

test("verifyExportContainerHeader validates MP4 ftyp and WebM EBML signatures", () => {
  const mp4Header = new Uint8Array([
    0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, // size=32, 'ftyp'
    0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32,
  ]);
  assert.equal(verifyExportContainerHeader(mp4Header, "mp4").valid, true);
  assert.equal(verifyExportContainerHeader(new Uint8Array(4), "mp4").valid, false);
  assert.equal(verifyExportContainerHeader(new Uint8Array(24), "mp4").valid, false);

  const webmHeader = new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81,
    0x01, 0x42, 0xf7, 0x81, 0x01, 0x42, 0xf2, 0x81,
  ]);
  assert.equal(verifyExportContainerHeader(webmHeader, "webm").valid, true);
  assert.equal(verifyExportContainerHeader(mp4Header, "webm").valid, false);
});

test("estimateExportSizeBytes and validateStorageForExport report accurate warnings", () => {
  const size = estimateExportSizeBytes(60, 8_000_000, 160_000, true);
  assert.ok(size > 58_000_000 && size < 68_000_000);
  assert.equal(validateStorageForExport(size, size * 3).ok, true);
  assert.equal(validateStorageForExport(size, size * 0.5).ok, false);
  assert.match(buildExportFilename("نجات منچستر / تست", "mp4", "1080p"), /-1080p\.mp4$/);
  assert.match(buildExportFilename("تست", "mp4", "4k", "hevc"), /-4k-hevc\.mp4$/);
});

test("computeOutputDimensions supports match-source native dimensions without downscaling", () => {
  assert.deepEqual(
    computeOutputDimensions("16:9", "source", { width: 2560, height: 1440 }),
    { width: 2560, height: 1440 }
  );
  assert.deepEqual(
    computeOutputDimensions("9:16", "source", { width: 1920, height: 1080 }),
    { width: 1080, height: 1920 }
  );
  assert.match(buildExportFilename("کلپ", "mp4", "source"), /-source\.mp4$/);
});

test("resolveEffectiveExportBitrates solves 30-min target sizes honestly and warns when unachievable", () => {
  // Optimal: 30 min 1080p30 H.264 @ 4 GB => ~18 Mbps (great quality!)
  const optimal = resolveEffectiveExportBitrates({
    durationSec: 1800,
    width: 1920,
    height: 1080,
    resolution: "1080p",
    fps: 30,
    quality: "high",
    codec: "h264",
    mode: "target_size",
    targetSizeGb: 4,
    audioBitrateKbps: 160,
    includeAudio: true,
  });
  assert.equal(optimal.targetAchievable, true);
  assert.equal(optimal.feasibility, "optimal");
  assert.ok(optimal.videoBitrateBps > 15_000_000 && optimal.videoBitrateBps < 22_000_000);

  // Too low: 30 min 4K60 H.264 @ 2 GB => severely starved bitrate, must warn & recommend
  const tooLow = resolveEffectiveExportBitrates({
    durationSec: 1800,
    width: 3840,
    height: 2160,
    resolution: "4k",
    fps: 60,
    quality: "high",
    codec: "h264",
    mode: "target_size",
    targetSizeGb: 2,
    audioBitrateKbps: 160,
    includeAudio: true,
  });
  assert.equal(tooLow.targetAchievable, false);
  assert.equal(tooLow.feasibility, "too_low");
  assert.ok(tooLow.warning && tooLow.recommendedResolution === "1080p");
  assert.equal(tooLow.recommendedCodec, "hevc");

  // Too high: 5 sec 720p30 @ 8 GB => capped safely to maxUsefulBps, must warn honestly
  const tooHigh = resolveEffectiveExportBitrates({
    durationSec: 5,
    width: 1280,
    height: 720,
    resolution: "720p",
    fps: 30,
    quality: "high",
    codec: "h264",
    mode: "target_size",
    targetSizeGb: 8,
    audioBitrateKbps: 160,
    includeAudio: true,
  });
  assert.equal(tooHigh.targetAchievable, false);
  assert.equal(tooHigh.feasibility, "too_high");
  assert.ok(tooHigh.videoBitrateBps <= tooHigh.limits.maxUsefulBps);

  // HEVC needs less bitrate than H.264 for comparable limits
  const h264Lim = getCodecBitrateLimits(1920, 1080, 30, "h264");
  const hevcLim = getCodecBitrateLimits(1920, 1080, 30, "hevc");
  assert.ok(hevcLim.recommendedBps < h264Lim.recommendedBps);

  // Custom bitrate honored in quality mode
  const custom = resolveEffectiveExportBitrates({
    durationSec: 60,
    width: 1920,
    height: 1080,
    resolution: "1080p",
    fps: 30,
    quality: "custom",
    customVideoBitrateMbps: 12.5,
    audioBitrateKbps: 256,
    includeAudio: true,
    mode: "quality",
  });
  assert.equal(custom.videoBitrateBps, 12_500_000);
  assert.equal(custom.audioBitrateBps, 256_000);

  // ETA formatting
  assert.equal(formatEta(null), "--");
  assert.equal(formatEta(42), "42s");
  assert.equal(formatEta(125), "2m 05s");
  assert.equal(formatEta(3720), "1h 02m");
});

test("scanTopLevelMp4Boxes and validateExportOutput verify container boxes and duration", () => {
  // Construct minimal synthetic MP4: ftyp(20) + moov(16) + mdat(16)
  const buf = new Uint8Array(52);
  const writeBox = (offset: number, size: number, name: string) => {
    buf[offset] = (size >>> 24) & 0xff;
    buf[offset + 1] = (size >>> 16) & 0xff;
    buf[offset + 2] = (size >>> 8) & 0xff;
    buf[offset + 3] = size & 0xff;
    for (let i = 0; i < 4; i++) buf[offset + 4 + i] = name.charCodeAt(i);
  };
  writeBox(0, 20, "ftyp");
  writeBox(20, 16, "moov");
  writeBox(36, 16, "mdat");

  assert.deepEqual(scanTopLevelMp4Boxes(buf), ["ftyp", "moov", "mdat"]);

  const okReport = validateExportOutput({
    format: "mp4",
    headBytes: buf,
    sizeBytes: 2_000_000,
    estimatedBytes: 2_100_000,
    expectedDurationSec: 3.0,
    probedDurationSec: 3.02,
    hasVideoTrack: true,
    hasAudioTrack: true,
    expectAudio: true,
  });
  assert.equal(okReport.valid, true);
  assert.equal(okReport.hasMoovOrMoof, true);
  assert.equal(okReport.hasMdat, true);
  assert.equal(okReport.checks.length, 5);

  // Duration mismatch fails validation honestly
  const badDur = validateExportOutput({
    format: "mp4",
    headBytes: buf,
    sizeBytes: 2_000_000,
    estimatedBytes: 2_100_000,
    expectedDurationSec: 10.0,
    probedDurationSec: 3.0,
    hasVideoTrack: true,
    hasAudioTrack: true,
    expectAudio: true,
  });
  assert.equal(badDur.valid, false);
});

