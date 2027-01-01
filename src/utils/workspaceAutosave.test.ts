import test from "node:test";
import assert from "node:assert/strict";
import {
  clearWorkspaceHistory,
  deleteWorkspaceHistoryEntry,
  listWorkspaceHistory,
  loadWorkspaceDraft,
  patchWorkspaceDraft,
  recordWorkspaceHistoryEntry,
  renameWorkspaceHistoryEntry,
} from "./workspaceAutosave";

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test("patchWorkspaceDraft deep-merges AI, Tadvin-bin, Shorts and Motion drafts", () => {
  const mem = createMemoryStorage();
  patchWorkspaceDraft(
    {
      projectName: "ویدیوی آموزشی",
      aspectRatio: "9:16",
      aiPromptDraft: "برش سریع بزن و تیتر بگذار",
      tadvinBin: { activeTab: "guide", guideGoalTopic: "آموزش تدوین با موبایل" },
    },
    mem
  );
  patchWorkspaceDraft(
    {
      tadvinBin: { focusPrompt: "بررسی قلاب ۳ ثانیه اول" },
      shorts: { platform: "reels", captionStyle: "bold_pop" },
      motion: { styleId: "viral_kinetic", headline: "شروع طوفانی" },
    },
    mem
  );

  const loaded = loadWorkspaceDraft(mem);
  assert.equal(loaded.projectName, "ویدیوی آموزشی");
  assert.equal(loaded.aspectRatio, "9:16");
  assert.equal(loaded.aiPromptDraft, "برش سریع بزن و تیتر بگذار");
  assert.equal(loaded.tadvinBin?.guideGoalTopic, "آموزش تدوین با موبایل");
  assert.equal(loaded.tadvinBin?.focusPrompt, "بررسی قلاب ۳ ثانیه اول");
  assert.equal(loaded.shorts?.platform, "reels");
  assert.equal(loaded.motion?.headline, "شروع طوفانی");
});

test("workspace history records, deduplicates quick auto-close saves, renames, deletes and clears", () => {
  const mem = createMemoryStorage();
  patchWorkspaceDraft(
    {
      projectId: "p1",
      projectName: "پروژه تست",
      aiPromptDraft: "کمدی و ریتم تند",
      tadvinBin: { guideGoalTopic: "ایده وایرال" },
    },
    mem
  );

  const e1 = recordWorkspaceHistoryEntry({ reason: "auto_close", projectId: "p1", segmentCount: 3 }, mem);
  const e2 = recordWorkspaceHistoryEntry({ reason: "auto_close", projectId: "p1", segmentCount: 3 }, mem);
  assert.equal(listWorkspaceHistory(mem).length, 1);
  assert.equal(e2.id, e1.id);

  const eManual = recordWorkspaceHistoryEntry(
    { reason: "manual", label: "نسخه طلایی قبل از خروجی", projectId: "p1", segmentCount: 5 },
    mem
  );
  assert.equal(listWorkspaceHistory(mem).length, 2);
  assert.equal(eManual.aiPromptPreview, "کمدی و ریتم تند");
  assert.equal(eManual.tadvinBinPreview, "ایده وایرال");

  const renamed = renameWorkspaceHistoryEntry(eManual.id, "نسخه نهایی", mem);
  assert.equal(renamed.find((x) => x.id === eManual.id)?.label, "نسخه نهایی");

  const afterDel = deleteWorkspaceHistoryEntry(e1.id, mem);
  assert.equal(afterDel.length, 1);

  clearWorkspaceHistory(mem);
  assert.equal(listWorkspaceHistory(mem).length, 0);
});
