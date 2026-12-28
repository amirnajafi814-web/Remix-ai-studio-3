import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { VideoSegment } from "../types/editor";
import {
  buildLocalHeuristicReport,
  getHookCategoryLabel,
  getIntroStyleLabel,
  parseYouTubeRetentionInput,
} from "./retentionAnalyzer";

describe("retentionAnalyzer", () => {
  it("flags long unvaried segments as estimated retention drop points", () => {
    const segs: VideoSegment[] = [
      {
        id: "s1",
        label: "مقدمه طولانی",
        category: "intro",
        start: 0,
        end: 40,
        keep: true,
        speed: 1,
        filter: "none",
        effect: "none",
        transition: "cut",
        zoomLevel: 1,
      },
      {
        id: "s2",
        label: "گل اول",
        category: "goal",
        start: 40,
        end: 50,
        keep: true,
        speed: 1,
        filter: "vibrant",
        effect: "punch_in",
        transition: "zoom",
        zoomLevel: 1.15,
      },
    ];
    const report = buildLocalHeuristicReport(segs, 50);
    assert.equal(report.isEstimated, true);
    assert.equal(report.dropPoints.length, 1);
    assert.equal(report.dropPoints[0].severity, "high");
    assert.ok(report.curve.length >= 10);
  });

  it("parses CSV and JSON YouTube retention curves cleanly", () => {
    const csv = "pct,retention\n0,100\n10,82%\n50,56\n100,31";
    const parsedCsv = parseYouTubeRetentionInput(csv, { first30sRetentionPct: 71 });
    assert.ok(parsedCsv);
    assert.equal(parsedCsv.source, "csv");
    assert.equal(parsedCsv.curvePoints?.length, 4);
    assert.equal(parsedCsv.first30sRetentionPct, 71);

    const json = JSON.stringify([{ pctTime: 0, retentionPct: 100 }, { pctTime: 50, retentionPct: 48 }]);
    const parsedJson = parseYouTubeRetentionInput(json);
    assert.ok(parsedJson);
    assert.equal(parsedJson.source, "json");
    assert.equal(parsedJson.curvePoints?.length, 2);

    assert.equal(parseYouTubeRetentionInput("{bad json"), null);
    assert.equal(getHookCategoryLabel("curiosity"), "کنجکاوی واقعی");
    assert.equal(getIntroStyleLabel("gaming_football"), "فوتبالی و گیمینگ");
  });
});
