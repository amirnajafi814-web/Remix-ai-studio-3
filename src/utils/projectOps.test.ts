import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildFreshProjectRecord,
  classifyMediaFile,
  estimateProjectTotalBytes,
  filterVaultItems,
  partitionProjectsByTrash,
  type VaultMediaItem,
} from "./projectOps.ts";

describe("projectOps & media vault helpers", () => {
  it("classifies phone videos, photos, GIFs, and audio files accurately", () => {
    assert.equal(classifyMediaFile({ name: "funny_cat.gif", type: "image/gif" }), "gif");
    assert.equal(classifyMediaFile({ name: "reaction.GIF", type: "" }), "gif");
    assert.equal(classifyMediaFile({ name: "match.mp4", type: "video/mp4" }), "video");
    assert.equal(classifyMediaFile({ name: "clip.MOV", type: "" }), "video");
    assert.equal(classifyMediaFile({ name: "boom.mp3", type: "audio/mpeg" }), "audio");
    assert.equal(classifyMediaFile({ name: "voice.m4a", type: "" }), "audio");
    assert.equal(classifyMediaFile({ name: "cover.png", type: "image/png" }), "image");
    assert.equal(classifyMediaFile({ name: "photo.webp", type: "" }), "image");
    assert.equal(classifyMediaFile({ name: "notes.pdf", type: "application/pdf" }), null);
  });

  it("filters vault items by kind and search query sorted newest first", () => {
    const items: VaultMediaItem[] = [
      { id: "1", name: "Intro Whoosh.mp3", kind: "audio", mimeType: "audio/mpeg", sizeBytes: 12000, addedAt: 100 },
      { id: "2", name: "Funny Laugh.gif", kind: "gif", mimeType: "image/gif", sizeBytes: 90000, addedAt: 300 },
      { id: "3", name: "Goal Clip.mp4", kind: "video", mimeType: "video/mp4", sizeBytes: 5000000, addedAt: 200 },
      { id: "4", name: "Funny Meme.png", kind: "image", mimeType: "image/png", sizeBytes: 45000, addedAt: 400 },
    ];
    assert.deepEqual(
      filterVaultItems(items, "all", "").map((i) => i.id),
      ["4", "2", "3", "1"]
    );
    assert.deepEqual(
      filterVaultItems(items, "gif", "").map((i) => i.id),
      ["2"]
    );
    assert.deepEqual(
      filterVaultItems(items, "all", "funny").map((i) => i.id),
      ["4", "2"]
    );
  });

  it("partitions active and trashed projects sorted by latest activity", () => {
    const p1 = { ...buildFreshProjectRecord({ id: "p1", name: "قدیمی" }), updatedAt: 100 };
    const p2 = { ...buildFreshProjectRecord({ id: "p2", name: "جدید" }), updatedAt: 500 };
    const p3 = { ...buildFreshProjectRecord({ id: "p3", name: "حذف‌شده ۱" }), deletedAt: 200 };
    const p4 = { ...buildFreshProjectRecord({ id: "p4", name: "حذف‌شده ۲" }), deletedAt: 800 };

    const res = partitionProjectsByTrash([p1, p3, p2, p4]);
    assert.deepEqual(
      res.active.map((p) => p.id),
      ["p2", "p1"]
    );
    assert.deepEqual(
      res.trashed.map((p) => p.id),
      ["p4", "p3"]
    );
  });

  it("creates fresh vertical/horizontal projects and estimates total bytes including linked media", () => {
    const shorts = buildFreshProjectRecord({
      name: "شورتز گل",
      aspectRatio: "9:16",
      isDemoMode: false,
    });
    assert.equal(shorts.aspectRatio, "9:16");
    assert.equal(shorts.targetMinutes, 1);
    assert.equal(shorts.deletedAt, null);
    assert.ok((shorts.estimatedBytes || 0) > 100);

    shorts.mediaRefs.mainVideo = {
      id: "m1",
      kind: "main_video",
      name: "goal.mp4",
      mimeType: "video/mp4",
      sizeBytes: 10_000_000,
      opfsKey: "main_m1",
      createdAt: Date.now(),
    };
    const total = estimateProjectTotalBytes(shorts);
    assert.ok(total > 10_000_100);
  });
});
