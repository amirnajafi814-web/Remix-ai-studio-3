import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SCENE_SECTION_META,
  bridgeFromBlueprint,
  bridgeFromReferenceLink,
  buildStyleHintFromBridge,
  detectReferencePlatform,
  inferSceneSectionType,
  isPrivateOrUnsafeHostname,
  normalizeReferenceUrl,
  resolveBlueprintMode,
  type ProductionBlueprint,
  type ReferenceLinkRecord,
} from "./referenceLinks";

describe("referenceLinks utilities", () => {
  it("classifies video links across all supported platforms accurately", () => {
    assert.equal(detectReferencePlatform("https://www.youtube.com/watch?v=abc123def45"), "youtube");
    assert.equal(detectReferencePlatform("https://youtu.be/abc123def45"), "youtube");
    assert.equal(detectReferencePlatform("https://www.instagram.com/reel/C9xYz123/"), "instagram");
    assert.equal(detectReferencePlatform("https://www.tiktok.com/@creator/video/712345"), "tiktok");
    assert.equal(detectReferencePlatform("https://www.aparat.com/v/AbCdE"), "aparat");
    assert.equal(detectReferencePlatform("https://vimeo.com/123456789"), "vimeo");
    assert.equal(detectReferencePlatform("https://www.twitch.tv/videos/987654"), "twitch");
    assert.equal(detectReferencePlatform("https://x.com/user/status/123456"), "x");
    assert.equal(detectReferencePlatform("https://t.me/channel/123"), "telegram");
    assert.equal(detectReferencePlatform("https://drive.google.com/file/d/abc/view"), "gdrive");
    assert.equal(detectReferencePlatform("https://cdn.example.com/clips/intro.mp4?v=1"), "direct_video");
    assert.equal(detectReferencePlatform("https://example.org/watch/movie"), "web");
  });

  it("blocks unsafe schemes and private/SSRF hostnames", () => {
    assert.equal(isPrivateOrUnsafeHostname("localhost"), true);
    assert.equal(isPrivateOrUnsafeHostname("127.0.0.1"), true);
    assert.equal(isPrivateOrUnsafeHostname("10.0.0.5"), true);
    assert.equal(isPrivateOrUnsafeHostname("192.168.1.10"), true);
    assert.equal(isPrivateOrUnsafeHostname("172.20.0.1"), true);
    assert.equal(isPrivateOrUnsafeHostname("169.254.169.254"), true);
    assert.equal(isPrivateOrUnsafeHostname("youtube.com"), false);

    assert.equal(normalizeReferenceUrl("javascript:alert(1)"), null);
    assert.equal(normalizeReferenceUrl("file:///etc/passwd"), null);
    assert.equal(normalizeReferenceUrl("http://127.0.0.1:3000/api/ai-health"), null);
    assert.equal(normalizeReferenceUrl("http://localhost:8080/video.mp4"), null);
    assert.equal(normalizeReferenceUrl("https://www.aparat.com/v/test"), "https://www.aparat.com/v/test");
    assert.equal(normalizeReferenceUrl("aparat.com/v/test"), "https://aparat.com/v/test");
  });

  it("builds a rich styleHint bridge from ReferenceLinkRecord and ProductionBlueprint", () => {
    const ref: ReferenceLinkRecord = {
      id: "r1",
      url: "https://www.instagram.com/reel/abc/",
      platform: "instagram",
      userNotes: "کات سریع و زیرنویس درشت",
      tags: ["ریلز"],
      createdAt: "2026-12-30T00:00:00Z",
      profile: {
        title: "ریلز آموزشی سریع",
        platformLabel: "اینستاگرام",
        summary: "ریتم تند با قلاب سوالی",
        hookStyle: "سوال مستقیم در ۲ ثانیه اول",
        pacing: "هر ۲ ثانیه یک کات یا زوم",
        visualTone: "پرانرژی و شفاف",
        audioAndSfx: "ووش کوتاه + موزیک لو-فای",
        textAndSubtitleStyle: "کلمه به کلمه درشت زرد",
        colorMood: "گرم و سینمایی",
        keyTechniques: ["زوم ناگهانی", "تایپ زنده"],
        replicationPrompt: "ویدیو را با کات هر ۲ ثانیه و زیرنویس درشت زرد تدوین کن.",
        analysisBasis: "metadata_and_notes",
      },
    };
    const bridge = bridgeFromReferenceLink(ref);
    const hint = buildStyleHintFromBridge(bridge);
    assert.match(hint, /ریلز آموزشی سریع/);
    assert.match(hint, /اینستاگرام/);
    assert.match(hint, /زوم ناگهانی/);
    assert.equal(bridge.promptTemplate, ref.profile.replicationPrompt);

    const bp: ProductionBlueprint = {
      id: "bp1",
      createdAt: "2026-12-30T00:00:00Z",
      mode: "with_reference_link",
      referencePlatform: "youtube",
      sourceTitle: "مرجع",
      goalTopic: "آنباکس گوشی",
      title: "آنباکس هیجانی",
      conceptSummary: "شروع سریع با قیمت",
      targetAudience: "علاقه‌مندان تکنولوژی",
      estimatedDuration: "01:00",
      estimatedShootTime: "۴۵ دقیقه",
      hookOptions: ["این گوشی ارزشش رو داره؟"],
      equipmentAndSetup: ["گوشی + سه‌پایه"],
      scenes: [],
      filmingChecklist: ["تست نور"],
      aiEditPrepTips: ["مکث ۱.۵ ثانیه بین جملات برای کات خودکار"],
      audienceRetentionTips: ["شروع مستقیم بدون سلام طولانی"],
      editingPlan: {
        pacing: "تند",
        transitions: "زوم",
        audioMusic: "بیت مدرن",
        colorMood: "گرم",
        subtitlesFont: "وزیرمتن درشت",
      },
      creativeUpgrades: ["مقایسه هم‌زمان"],
      editorAiPrompt: "ویدیوی آنباکس را با شروع هیجانی بساز.",
      qaHistory: [],
    };
    const bpBridge = bridgeFromBlueprint(bp);
    assert.equal(bpBridge.sourceKind, "blueprint");
    assert.equal(bpBridge.promptTemplate, bp.editorAiPrompt);
    assert.match(bpBridge.platformLabel || "", /یوتیوب/);
    assert.ok(bpBridge.keyTechniques?.includes("شروع مستقیم بدون سلام طولانی"));
    assert.ok(bpBridge.keyTechniques?.includes("مکث ۱.۵ ثانیه بین جملات برای کات خودکار"));
  });

  it("resolves dual planner mode and infers scene section types accurately", () => {
    assert.equal(resolveBlueprintMode(false, false), "topic_only");
    assert.equal(resolveBlueprintMode(true, false), "with_reference_link");
    assert.equal(resolveBlueprintMode(false, true), "with_reference_link");

    assert.equal(inferSceneSectionType("hook", "شروع", 2, 6), "hook");
    assert.equal(inferSceneSectionType(undefined, "قلاب ۳ ثانیه اول", 1, 5), "hook");
    assert.equal(inferSceneSectionType(undefined, "معرفی موضوع", 1, 5), "intro");
    assert.equal(inferSceneSectionType(undefined, "نقطه اوج مسابقه", 3, 6), "climax");
    assert.equal(inferSceneSectionType(undefined, "دعوت به سابسکرایب", 5, 6), "cta");
    assert.equal(inferSceneSectionType(undefined, "نمای مکمل B-roll", 2, 6), "broll");
    assert.equal(inferSceneSectionType(undefined, "بخش اول", 0, 5), "hook");
    assert.equal(inferSceneSectionType(undefined, "بخش آخر", 4, 5), "cta");
    assert.equal(inferSceneSectionType(undefined, "توضیح جزئیات", 2, 5), "body");

    assert.equal(SCENE_SECTION_META.hook.label, "قلاب (Hook)");
    assert.equal(SCENE_SECTION_META.cta.label, "جمع‌بندی و CTA");
  });
});
