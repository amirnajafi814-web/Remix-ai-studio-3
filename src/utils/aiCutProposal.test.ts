import assert from "node:assert/strict";
import test from "node:test";
import type { VideoSegment } from "../types/editor.ts";
import {
  applyApprovedAiCuts,
  extractProposedAiCuts,
  getTotalCutDuration,
} from "./aiCutProposal.ts";

function makeSeg(partial: Partial<VideoSegment> & { id: string; start: number; end: number; keep: boolean }): VideoSegment {
  return {
    label: "",
    speed: 1,
    filter: "none",
    effect: "none",
    transition: "cut",
    transitionDuration: 0.3,
    zoomLevel: 1,
    ...partial,
  };
}

test("extractProposedAiCuts finds only newly proposed non-protected removals", () => {
  const current = [
    makeSeg({ id: "c1", start: 0, end: 10, keep: true }),
    makeSeg({ id: "c2", start: 10, end: 14, keep: false, label: "قبلا حذف شده" }),
  ];
  const proposed = [
    makeSeg({ id: "p1", start: 0, end: 5, keep: true, label: "شروع" }),
    makeSeg({ id: "p2", start: 5, end: 8, keep: false, label: "سکوت طولانی" }),
    makeSeg({ id: "p3", start: 8, end: 10, keep: false, protected: true, label: "بخش قفل‌شده" }),
    makeSeg({ id: "p4", start: 10, end: 14, keep: false, label: "قبلا حذف شده" }),
  ];

  const cuts = extractProposedAiCuts(current, proposed);
  assert.equal(cuts.length, 1);
  assert.equal(cuts[0].id, "p2");
  assert.equal(cuts[0].durationSec, 3);
  assert.match(cuts[0].reason, /سکوت/);
});

test("applyApprovedAiCuts respects explicit per-cut approval and keeps unchecked segments", () => {
  const proposed = [
    makeSeg({ id: "a", start: 0, end: 4, keep: true }),
    makeSeg({ id: "b", start: 4, end: 8, keep: false }),
    makeSeg({ id: "c", start: 8, end: 12, keep: false }),
  ];
  const proposedCutIds = new Set(["b", "c"]);
  const approvedIds = new Set(["b"]);

  const result = applyApprovedAiCuts(proposed, approvedIds, proposedCutIds);
  assert.equal(result.find((s) => s.id === "a")?.keep, true);
  assert.equal(result.find((s) => s.id === "b")?.keep, false);
  assert.equal(result.find((s) => s.id === "c")?.keep, true);
});

test("getTotalCutDuration sums only approved cut durations", () => {
  const cuts = [
    { id: "1", start: 0, end: 3.5, durationSec: 3.5, label: "", reason: "" },
    { id: "2", start: 5, end: 9, durationSec: 4, label: "", reason: "" },
  ];
  assert.equal(getTotalCutDuration(cuts), 7.5);
  assert.equal(getTotalCutDuration(cuts, new Set(["2"])), 4);
});
