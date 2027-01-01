import type { AspectRatio } from "../types/editor";

export const WORKSPACE_DRAFT_KEY = "tadvingar_workspace_draft_v1";
export const WORKSPACE_HISTORY_KEY = "tadvingar_workspace_history_v1";
const MAX_HISTORY_ENTRIES = 40;

export interface TadvinBinDraftState {
  activeTab?: string;
  source?: "youtube" | "upload";
  urlInput?: string;
  focusPrompt?: string;
  startTime?: string;
  endTime?: string;
  dissectUrlInput?: string;
  guideGoalTopic?: string;
  guidePlannerMode?: string;
  guideFormatCategory?: string;
  guideDurationMinutes?: number;
  guideInspoLink?: string;
}

export interface ShortsDraftState {
  customPrompt?: string;
  topic?: string;
  description?: string;
  scenarioTechnique?: string;
  aiAutoStyle?: boolean;
  count?: number;
  minDur?: number;
  maxDur?: number;
  platform?: string;
  captionStyle?: string;
  cropFocusPreset?: string;
  autoLoop?: boolean;
  includeCta?: boolean;
}

export interface MotionDraftState {
  prompt?: string;
  topic?: string;
  description?: string;
  brandName?: string;
  scenarioTechnique?: string;
  viralStyleId?: string;
  paletteId?: string;
  fontChoiceId?: string;
  styleId?: string;
  intensity?: number;
  density?: string;
  targetScope?: string;
  headline?: string;
  includeTransitions?: boolean;
  includeAtmosphere?: boolean;
  includeSfx?: boolean;
}

export interface WorkspaceDraftState {
  version: 1;
  updatedAt: number;
  projectId?: string;
  projectName?: string;
  aspectRatio?: AspectRatio;
  timelineZoom?: number;
  currentTime?: number;
  aiPromptDraft?: string;
  selectedPriorities?: string[];
  desktopWorkspaceMode?: "editor" | "tadvinbin";
  mobileMode?: "edit" | "ai" | "tadvinbin";
  tadvinBin?: TadvinBinDraftState;
  shorts?: ShortsDraftState;
  motion?: MotionDraftState;
}

export type WorkspaceHistoryReason =
  | "auto_close"
  | "manual"
  | "ai_run"
  | "tadvinbin_update"
  | "project_switch";

export interface WorkspaceHistoryEntry {
  id: string;
  label: string;
  reason: WorkspaceHistoryReason;
  savedAt: number;
  projectId?: string;
  projectName?: string;
  aspectRatio?: AspectRatio;
  durationSec?: number;
  segmentCount?: number;
  textCount?: number;
  shortsCount?: number;
  aiPromptPreview?: string;
  tadvinBinPreview?: string;
  draft: WorkspaceDraftState;
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

export function createEmptyDraft(): WorkspaceDraftState {
  return {
    version: 1,
    updatedAt: Date.now(),
    tadvinBin: {},
    shorts: {},
    motion: {},
  };
}

export function loadWorkspaceDraft(storage: StorageLike | null = getDefaultStorage()): WorkspaceDraftState {
  if (!storage) return createEmptyDraft();
  try {
    const raw = storage.getItem(WORKSPACE_DRAFT_KEY);
    if (!raw) return createEmptyDraft();
    const parsed = JSON.parse(raw) as Partial<WorkspaceDraftState>;
    if (!parsed || typeof parsed !== "object") return createEmptyDraft();
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
      projectId: typeof parsed.projectId === "string" ? parsed.projectId : undefined,
      projectName: typeof parsed.projectName === "string" ? parsed.projectName : undefined,
      aspectRatio:
        parsed.aspectRatio === "16:9" || parsed.aspectRatio === "9:16" || parsed.aspectRatio === "1:1"
          ? parsed.aspectRatio
          : undefined,
      timelineZoom: typeof parsed.timelineZoom === "number" ? parsed.timelineZoom : undefined,
      currentTime: typeof parsed.currentTime === "number" ? parsed.currentTime : undefined,
      aiPromptDraft: typeof parsed.aiPromptDraft === "string" ? parsed.aiPromptDraft : undefined,
      selectedPriorities: Array.isArray(parsed.selectedPriorities)
        ? parsed.selectedPriorities.filter((x): x is string => typeof x === "string").slice(0, 20)
        : undefined,
      desktopWorkspaceMode:
        parsed.desktopWorkspaceMode === "editor" || parsed.desktopWorkspaceMode === "tadvinbin"
          ? parsed.desktopWorkspaceMode
          : undefined,
      mobileMode:
        parsed.mobileMode === "edit" || parsed.mobileMode === "ai" || parsed.mobileMode === "tadvinbin"
          ? parsed.mobileMode
          : undefined,
      tadvinBin: parsed.tadvinBin && typeof parsed.tadvinBin === "object" ? { ...parsed.tadvinBin } : {},
      shorts: parsed.shorts && typeof parsed.shorts === "object" ? { ...parsed.shorts } : {},
      motion: parsed.motion && typeof parsed.motion === "object" ? { ...parsed.motion } : {},
    };
  } catch {
    return createEmptyDraft();
  }
}

export function saveWorkspaceDraft(
  draft: WorkspaceDraftState,
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceDraftState {
  const next: WorkspaceDraftState = {
    ...draft,
    version: 1,
    updatedAt: Date.now(),
  };
  if (storage) {
    try {
      storage.setItem(WORKSPACE_DRAFT_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function patchWorkspaceDraft(
  patch: Partial<Omit<WorkspaceDraftState, "tadvinBin" | "shorts" | "motion">> & {
    tadvinBin?: Partial<TadvinBinDraftState>;
    shorts?: Partial<ShortsDraftState>;
    motion?: Partial<MotionDraftState>;
  },
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceDraftState {
  const current = loadWorkspaceDraft(storage);
  const merged: WorkspaceDraftState = {
    ...current,
    ...patch,
    version: 1,
    updatedAt: Date.now(),
    tadvinBin: patch.tadvinBin
      ? { ...(current.tadvinBin || {}), ...patch.tadvinBin }
      : current.tadvinBin || {},
    shorts: patch.shorts
      ? { ...(current.shorts || {}), ...patch.shorts }
      : current.shorts || {},
    motion: patch.motion
      ? { ...(current.motion || {}), ...patch.motion }
      : current.motion || {},
  };
  return saveWorkspaceDraft(merged, storage);
}

export function listWorkspaceHistory(
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceHistoryEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(WORKSPACE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is WorkspaceHistoryEntry =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.label === "string" &&
          typeof item.savedAt === "number" &&
          item.draft &&
          typeof item.draft === "object"
      )
      .sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

function saveHistoryList(
  items: WorkspaceHistoryEntry[],
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(WORKSPACE_HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ENTRIES)));
  } catch {
    // if quota hit, shrink list gently and retry once
    try {
      storage.setItem(WORKSPACE_HISTORY_KEY, JSON.stringify(items.slice(0, 12)));
    } catch {
      // ignore
    }
  }
}

export function buildHistoryPreview(draft: WorkspaceDraftState): {
  aiPromptPreview?: string;
  tadvinBinPreview?: string;
} {
  const ai = (draft.aiPromptDraft || "").trim();
  const tb =
    (draft.tadvinBin?.guideGoalTopic || "").trim() ||
    (draft.tadvinBin?.focusPrompt || "").trim() ||
    (draft.tadvinBin?.urlInput || "").trim();
  return {
    aiPromptPreview: ai ? ai.slice(0, 90) : undefined,
    tadvinBinPreview: tb ? tb.slice(0, 90) : undefined,
  };
}

export function recordWorkspaceHistoryEntry(
  input: {
    label?: string;
    reason: WorkspaceHistoryReason;
    projectId?: string;
    projectName?: string;
    aspectRatio?: AspectRatio;
    durationSec?: number;
    segmentCount?: number;
    textCount?: number;
    shortsCount?: number;
    draft?: WorkspaceDraftState;
  },
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceHistoryEntry {
  const draft = input.draft ?? loadWorkspaceDraft(storage);
  const existing = listWorkspaceHistory(storage);
  const previews = buildHistoryPreview(draft);

  // Deduplicate rapid auto-close entries with identical core text/project within 15 seconds
  const last = existing[0];
  if (
    input.reason === "auto_close" &&
    last &&
    last.reason === "auto_close" &&
    Date.now() - last.savedAt < 15_000 &&
    last.projectId === (input.projectId ?? draft.projectId) &&
    last.aiPromptPreview === previews.aiPromptPreview &&
    last.tadvinBinPreview === previews.tadvinBinPreview &&
    last.segmentCount === input.segmentCount
  ) {
    const updated: WorkspaceHistoryEntry = {
      ...last,
      savedAt: Date.now(),
      draft,
    };
    saveHistoryList([updated, ...existing.slice(1)], storage);
    return updated;
  }

  const defaultLabels: Record<WorkspaceHistoryReason, string> = {
    auto_close: "ذخیره خودکار قبل از بستن",
    manual: "نقطه ذخیره دستی",
    ai_run: "بعد از اجرای هوش مصنوعی",
    tadvinbin_update: "ذخیره پیش‌نویس تدوین‌بین",
    project_switch: "قبل از تعویض پروژه",
  };

  const entry: WorkspaceHistoryEntry = {
    id: `wsh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: (input.label || defaultLabels[input.reason]).trim().slice(0, 80),
    reason: input.reason,
    savedAt: Date.now(),
    projectId: input.projectId ?? draft.projectId,
    projectName: input.projectName ?? draft.projectName,
    aspectRatio: input.aspectRatio ?? draft.aspectRatio,
    durationSec: input.durationSec,
    segmentCount: input.segmentCount,
    textCount: input.textCount,
    shortsCount: input.shortsCount,
    aiPromptPreview: previews.aiPromptPreview,
    tadvinBinPreview: previews.tadvinBinPreview,
    draft,
  };

  saveHistoryList([entry, ...existing], storage);
  return entry;
}

export function deleteWorkspaceHistoryEntry(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceHistoryEntry[] {
  const next = listWorkspaceHistory(storage).filter((item) => item.id !== id);
  saveHistoryList(next, storage);
  return next;
}

export function renameWorkspaceHistoryEntry(
  id: string,
  newLabel: string,
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceHistoryEntry[] {
  const trimmed = newLabel.trim().slice(0, 80);
  if (!trimmed) return listWorkspaceHistory(storage);
  const next = listWorkspaceHistory(storage).map((item) =>
    item.id === id ? { ...item, label: trimmed } : item
  );
  saveHistoryList(next, storage);
  return next;
}

export function clearWorkspaceHistory(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(WORKSPACE_HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function getHistoryReasonLabel(reason: WorkspaceHistoryReason): string {
  switch (reason) {
    case "auto_close":
      return "ذخیره خودکار";
    case "manual":
      return "دستی";
    case "ai_run":
      return "هوش مصنوعی";
    case "tadvinbin_update":
      return "تدوین‌بین";
    case "project_switch":
      return "تعویض پروژه";
  }
}
