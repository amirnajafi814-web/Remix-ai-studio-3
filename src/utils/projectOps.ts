import type { AspectRatio, ChannelModeId, ProjectRecord } from "../types/editor";

export const DEFAULT_DEMO_DURATION = 60;
export const ACTIVE_PROJECT_KEY = "tadvingar_active_project_id";
export const MULTI_MEDIA_ACCEPT =
  "image/*,video/*,audio/*,image/gif,.mp4,.mov,.webm,.mkv,.m4v,.mp3,.wav,.m4a,.ogg,.aac,.flac,.png,.jpg,.jpeg,.webp,.gif";

export type VaultMediaKind = "video" | "image" | "gif" | "audio";

export interface VaultMediaItem {
  id: string;
  name: string;
  kind: VaultMediaKind;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  opfsKey?: string;
  hasInlineBlob?: boolean;
  thumbnailDataUrl?: string | null;
  addedAt: number;
  usageCount?: number;
}

export function createNewProjectId(prefix = "proj"): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function classifyMediaFile(file: { name: string; type?: string }): VaultMediaKind | null {
  const mime = (file.type || "").toLowerCase();
  const ext = (file.name.split(".").pop() || "").toLowerCase();

  if (mime === "image/gif" || ext === "gif") return "gif";
  if (mime.startsWith("video/") || ["mp4", "mov", "webm", "mkv", "m4v", "avi", "3gp"].includes(ext)) {
    return "video";
  }
  if (mime.startsWith("audio/") || ["mp3", "wav", "m4a", "ogg", "aac", "flac", "opus"].includes(ext)) {
    return "audio";
  }
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "bmp", "avif"].includes(ext)) {
    return "image";
  }
  return null;
}

export function getVaultKindLabel(kind: VaultMediaKind): string {
  switch (kind) {
    case "video":
      return "ویدیو";
    case "image":
      return "عکس";
    case "gif":
      return "گیف";
    case "audio":
      return "صدا";
  }
}

export function filterVaultItems(
  items: VaultMediaItem[],
  kindFilter: "all" | VaultMediaKind,
  query: string
): VaultMediaItem[] {
  const q = query.trim().toLowerCase();
  return items
    .filter((item) => (kindFilter === "all" ? true : item.kind === kindFilter))
    .filter((item) => (!q ? true : item.name.toLowerCase().includes(q)))
    .sort((a, b) => b.addedAt - a.addedAt);
}

export function estimateProjectJsonBytes(record: ProjectRecord): number {
  try {
    const str = JSON.stringify({
      ...record,
      editorState: {
        ...record.editorState,
        audioClips: record.editorState.audioClips?.map(({ objectUrl: _ignored, ...rest }) => rest),
        videoOverlayClips: record.editorState.videoOverlayClips?.map(
          ({ objectUrl: _ignored, ...rest }) => rest
        ),
      },
    });
    return new TextEncoder().encode(str).length;
  } catch {
    return 0;
  }
}

export function estimateProjectTotalBytes(record: ProjectRecord): number {
  let mediaBytes = 0;
  const refs = record.mediaRefs || {};
  if (refs.mainVideo) mediaBytes += refs.mainVideo.sizeBytes || 0;
  if (refs.facecamVideo) mediaBytes += refs.facecamVideo.sizeBytes || 0;
  for (const a of refs.audioClips || []) mediaBytes += a.sizeBytes || 0;
  for (const b of refs.brollVideos || []) mediaBytes += b.sizeBytes || 0;
  for (const p of refs.proxies || []) mediaBytes += p.sizeBytes || 0;
  return mediaBytes + estimateProjectJsonBytes(record);
}

export function partitionProjectsByTrash(records: ProjectRecord[]): {
  active: ProjectRecord[];
  trashed: ProjectRecord[];
} {
  const active: ProjectRecord[] = [];
  const trashed: ProjectRecord[] = [];
  for (const rec of records) {
    if (rec.deletedAt) {
      trashed.push(rec);
    } else {
      active.push(rec);
    }
  }
  active.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  trashed.sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  return { active, trashed };
}

export function buildFreshProjectRecord(opts: {
  id?: string;
  name: string;
  channelMode?: ChannelModeId;
  aspectRatio?: AspectRatio;
  isDemoMode?: boolean;
}): ProjectRecord {
  const channelMode: ChannelModeId = opts.channelMode || "football";
  const aspectRatio: AspectRatio = opts.aspectRatio || "16:9";
  const isDemoMode = opts.isDemoMode ?? false;
  const now = Date.now();
  const baseState = {
    segments: isDemoMode
      ? [
          {
            id: `seg-${now}-1`,
            start: 0,
            end: 15,
            keep: true,
            label: "شروع هیجانی",
            category: "intro" as const,
            speed: 1,
            filter: "none" as const,
            effect: "none" as const,
            transition: "cut" as const,
            zoomLevel: 1,
            order: 0,
            protected: false,
          },
          {
            id: `seg-${now}-2`,
            start: 15,
            end: 35,
            keep: true,
            label: "بخش اصلی",
            category: "climax" as const,
            speed: 1,
            filter: "none" as const,
            effect: "none" as const,
            transition: "cut" as const,
            zoomLevel: 1,
            order: 1,
            protected: false,
          },
          {
            id: `seg-${now}-3`,
            start: 35,
            end: DEFAULT_DEMO_DURATION,
            keep: true,
            label: "جمع‌بندی",
            category: "other" as const,
            speed: 1,
            filter: "none" as const,
            effect: "none" as const,
            transition: "cut" as const,
            zoomLevel: 1,
            order: 2,
            protected: false,
          },
        ]
      : [
          {
            id: `seg-${now}-1`,
            start: 0,
            end: 30,
            keep: true,
            label: "بخش اول",
            category: "intro" as const,
            speed: 1,
            filter: "none" as const,
            effect: "none" as const,
            transition: "cut" as const,
            zoomLevel: 1,
            order: 0,
            protected: false,
          },
        ],
    sfxEvents: [],
    memeEvents: [],
    textOverlays: [],
    audioClips: [],
  };

  const record: ProjectRecord = {
    id: opts.id || createNewProjectId(),
    name: opts.name.trim() || "پروژه جدید",
    version: 1,
    updatedAt: now,
    deletedAt: null,
    thumbnailDataUrl: null,
    channelMode,
    aspectRatio,
    targetMinutes: aspectRatio === "9:16" ? 1 : 15,
    duration: isDemoMode ? DEFAULT_DEMO_DURATION : 30,
    isDemoMode,
    isDemoFacecam: true,
    facecamName: null,
    facecamConfig: {
      enabled: false,
      position: "bottom-right",
      shape: "rounded",
      size: 0.24,
      offsetSeconds: 0,
      mirror: false,
      border: true,
      volume: 1,
      gameplayVolume: 0.85,
      borderColor: "#00D4FF",
      borderWidth: 2,
      shadowStrength: 0.4,
      noiseReduction: 0,
      voiceBoost: false,
    },
    editorState: baseState,
    aiHistory: [],
    photoAssets: [],
    mediaRefs: {},
  };
  record.estimatedBytes = estimateProjectTotalBytes(record);
  return record;
}

export function formatRelativePersianDate(ts: number): string {
  try {
    const diffMs = Date.now() - ts;
    const min = Math.floor(diffMs / 60000);
    if (min < 1) return "همین الان";
    if (min < 60) return `${min} دقیقه پیش`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} ساعت پیش`;
    const day = Math.floor(hr / 24);
    if (day < 7) return `${day} روز پیش`;
    return new Date(ts).toLocaleDateString("fa-IR", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}
