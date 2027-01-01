import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCastPromptContext,
  buildOfflineCastProfile,
  enrichPromptWithCast,
  getSelectedPeople,
  sanitizeCastProfileGroup,
} from "./castProfiles.ts";

describe("castProfiles", () => {
  it("preserves multiple people and falls back activePersonIds to all people", () => {
    const group = sanitizeCastProfileGroup({
      title: "کانال یوتیوب ما",
      sourceUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      groupDynamics: "کل‌کل دوستانه و ریتم تند",
      people: [
        {
          id: "p1",
          name: "امیر",
          role: "میزبان اصلی",
          personalityTraits: ["پرانرژی", "شوخ"],
          editingNotes: "زوم سریع روی خنده‌ها",
        },
        {
          id: "p2",
          name: "رضا",
          role: "هم‌بازی",
          personalityTraits: ["آرام", "منطقی"],
          recordingTips: "مکث کوتاه بعد از هر نکته",
        },
      ],
    });

    assert.equal(group.people.length, 2);
    assert.deepEqual(group.activePersonIds, ["p1", "p2"]);
    assert.equal(group.platform, "youtube");
  });

  it("filters selected people accurately and builds context for prompts", () => {
    const group = sanitizeCastProfileGroup({
      title: "گروه تست",
      groupDynamics: "تعامل دوگانه",
      people: [
        { id: "a", name: "سارا", role: "مجری", personalityTraits: ["صمیمی"], editingNotes: "زیرنویس نرم" },
        { id: "b", name: "علی", role: "مهمان", personalityTraits: ["رقابت‌جو"], recordingTips: "کادر نیم‌رخ" },
      ],
    });

    const onlyB = getSelectedPeople(group, ["b"]);
    assert.equal(onlyB.length, 1);
    assert.equal(onlyB[0].name, "علی");

    const ctx = buildCastPromptContext(group, ["a", "b"]);
    assert.match(ctx, /سارا/);
    assert.match(ctx, /علی/);
    assert.match(ctx, /تعامل دوگانه/);
  });

  it("enriches user prompts differently for filming vs editing purpose", () => {
    const group = buildOfflineCastProfile({
      sourceUrl: "https://www.instagram.com/reel/abc123/",
      notes: "نام: امیر و نام: مهدی - بسیار شوخ و پرانرژی",
    });

    const filmingPrompt = enrichPromptWithCast("یه چالش ۱۰ دقیقه‌ای", group, { purpose: "filming" });
    assert.match(filmingPrompt, /ساخت و ضبط ویدیو/);
    assert.match(filmingPrompt, /قلاب شروع/);

    const editingPrompt = enrichPromptWithCast("تدوین سریع", group, { purpose: "editing" });
    assert.match(editingPrompt, /تدوین ویدیو/);
    assert.match(editingPrompt, /کات‌ها/);
  });
});
