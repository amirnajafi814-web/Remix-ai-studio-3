import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SPECIALIST_AGENTS,
  buildOfflineSpecialistResult,
  sanitizeSpecialistResult,
} from "./aiSpecialists.ts";

describe("aiSpecialists", () => {
  it("defines 4 distinct specialized AI agents", () => {
    assert.equal(SPECIALIST_AGENTS.length, 4);
    const ids = new Set(SPECIALIST_AGENTS.map((a) => a.id));
    assert.equal(ids.size, 4);
  });

  it("clamps sound cue timestamps within video duration during sanitization", () => {
    const result = sanitizeSpecialistResult(
      {
        title: "میکس تست",
        summary: "خلاصه",
        items: [{ heading: "بالانس", body: "صدای گوینده جلوتر باشد", tag: "Mix" }],
        soundCues: [
          { time: -3, sfxId: "whoosh", label: "شروع" },
          { time: 999, sfxId: "boom", label: "پایان" },
        ],
      },
      "sound_pacing",
      30
    );

    assert.equal(result.soundCues?.length, 2);
    assert.equal(result.soundCues?.[0].time, 0);
    assert.equal(result.soundCues?.[1].time, 29.9);
  });

  it("builds valid offline results for all 4 specialist agents", () => {
    for (const agent of SPECIALIST_AGENTS) {
      const res = buildOfflineSpecialistResult({
        agent: agent.id,
        projectName: "ویدیوی تست",
        duration: 45,
        hasCastContext: true,
      });
      assert.equal(res.agent, agent.id);
      assert.ok(res.items.length >= 2);
      assert.equal(res.generatedOffline, true);
    }
  });
});
