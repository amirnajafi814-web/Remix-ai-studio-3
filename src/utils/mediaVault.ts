import {
  deleteMediaFromOpfs,
  loadMediaFromOpfs,
  MEDIA_VAULT_STORE,
  openStudioDatabase,
  saveMediaToOpfs,
} from "./projectStorage";
import { classifyMediaFile, type VaultMediaItem } from "./projectOps";

interface StoredVaultRow extends VaultMediaItem {
  inlineBlob?: Blob;
}

const MAX_INLINE_BLOB_BYTES = 18 * 1024 * 1024; // 18 MB fallback when OPFS unavailable

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB media vault request failed."));
  });
}

function createVaultId(): string {
  return `vault-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function generateImageThumbnail(file: File): Promise<string | null> {
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("img load failed"));
      el.src = url;
    });
    const maxEdge = 240;
    const ratio = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 120) * ratio));
    const h = Math.max(1, Math.round((img.naturalHeight || 120) * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.72);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function probeVideoMetaAndThumb(
  file: File
): Promise<{ durationSec?: number; thumbnailDataUrl: string | null }> {
  if (typeof document === "undefined") return { thumbnailDataUrl: null };
  const url = URL.createObjectURL(file);
  try {
    const result = await new Promise<{ durationSec?: number; thumbnailDataUrl: string | null }>(
      (resolve) => {
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.preload = "metadata";
        const timer = window.setTimeout(() => {
          video.src = "";
          resolve({ thumbnailDataUrl: null });
        }, 4500);
        const finish = (durationSec?: number, thumbnailDataUrl: string | null = null) => {
          window.clearTimeout(timer);
          video.src = "";
          resolve({ durationSec, thumbnailDataUrl });
        };
        video.onloadedmetadata = () => {
          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
          const seekTarget = dur ? Math.min(0.6, dur * 0.15) : 0;
          video.currentTime = seekTarget;
          video.onseeked = () => {
            try {
              const maxEdge = 280;
              const ratio = Math.min(
                1,
                maxEdge / Math.max(video.videoWidth || 1, video.videoHeight || 1)
              );
              const w = Math.max(1, Math.round((video.videoWidth || 160) * ratio));
              const h = Math.max(1, Math.round((video.videoHeight || 90) * ratio));
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.drawImage(video, 0, 0, w, h);
                finish(dur, canvas.toDataURL("image/jpeg", 0.72));
                return;
              }
            } catch {
              // ignore frame capture errors
            }
            finish(dur, null);
          };
        };
        video.onerror = () => finish(undefined, null);
        video.src = url;
      }
    );
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function probeAudioDuration(file: File): Promise<number | undefined> {
  if (typeof document === "undefined") return undefined;
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<number | undefined>((resolve) => {
      const audio = new Audio();
      audio.preload = "metadata";
      const timer = window.setTimeout(() => {
        audio.src = "";
        resolve(undefined);
      }, 3500);
      audio.onloadedmetadata = () => {
        window.clearTimeout(timer);
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : undefined;
        audio.src = "";
        resolve(dur);
      };
      audio.onerror = () => {
        window.clearTimeout(timer);
        audio.src = "";
        resolve(undefined);
      };
      audio.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Persists a single uploaded phone file (video, image, gif, audio) into the shared
 * Global Media Vault so it can be reused across all future projects without re-uploading.
 */
export async function saveFileToVault(file: File): Promise<VaultMediaItem | null> {
  const kind = classifyMediaFile(file);
  if (!kind) return null;

  const id = createVaultId();
  let durationSec: number | undefined;
  let thumbnailDataUrl: string | null = null;

  if (kind === "image" || kind === "gif") {
    thumbnailDataUrl = await generateImageThumbnail(file);
  } else if (kind === "video") {
    const probed = await probeVideoMetaAndThumb(file);
    durationSec = probed.durationSec;
    thumbnailDataUrl = probed.thumbnailDataUrl;
  } else if (kind === "audio") {
    durationSec = await probeAudioDuration(file);
  }

  const refKind =
    kind === "video"
      ? "broll_video"
      : kind === "audio"
      ? "audio_clip"
      : kind === "gif"
      ? "vault_gif"
      : "vault_image";

  // Stream into OPFS first so mobile RAM stays flat even for long files
  let opfsKey: string | undefined;
  if (file.size <= 2 * 1024 * 1024 * 1024) {
    const opfsRef = await saveMediaToOpfs(file, {
      id,
      kind: refKind,
      name: file.name,
      mimeType: file.type || (kind === "gif" ? "image/gif" : "application/octet-stream"),
      sizeBytes: file.size,
      durationSec,
    });
    if (opfsRef?.opfsKey) {
      opfsKey = opfsRef.opfsKey;
    }
  }

  // Fallback to IndexedDB Blob storage for small media when OPFS is unavailable
  const inlineBlob = !opfsKey && file.size <= MAX_INLINE_BLOB_BYTES ? file : undefined;

  const row: StoredVaultRow = {
    id,
    name: file.name,
    kind,
    mimeType: file.type || (kind === "gif" ? "image/gif" : "application/octet-stream"),
    sizeBytes: file.size,
    durationSec,
    opfsKey,
    hasInlineBlob: Boolean(inlineBlob),
    inlineBlob,
    thumbnailDataUrl,
    addedAt: Date.now(),
    usageCount: 0,
  };

  const db = await openStudioDatabase();
  try {
    const tx = db.transaction(MEDIA_VAULT_STORE, "readwrite");
    await idbReq(tx.objectStore(MEDIA_VAULT_STORE).put(row));
  } finally {
    db.close();
  }

  const { inlineBlob: _drop, ...meta } = row;
  return meta;
}

export async function saveMultipleFilesToVault(files: File[]): Promise<VaultMediaItem[]> {
  const saved: VaultMediaItem[] = [];
  for (const file of files) {
    try {
      const item = await saveFileToVault(file);
      if (item) saved.push(item);
    } catch {
      // continue saving remaining files even if one fails
    }
  }
  return saved;
}

export async function listVaultItems(): Promise<VaultMediaItem[]> {
  const db = await openStudioDatabase();
  try {
    const tx = db.transaction(MEDIA_VAULT_STORE, "readonly");
    const rows = await idbReq<StoredVaultRow[]>(tx.objectStore(MEDIA_VAULT_STORE).getAll());
    return (rows || [])
      .map(({ inlineBlob: _drop, ...meta }) => meta)
      .sort((a, b) => b.addedAt - a.addedAt);
  } finally {
    db.close();
  }
}

export async function loadVaultFile(item: VaultMediaItem): Promise<File | null> {
  if (item.opfsKey) {
    const f = await loadMediaFromOpfs(item.opfsKey);
    if (f) return f;
  }
  const db = await openStudioDatabase();
  try {
    const tx = db.transaction(MEDIA_VAULT_STORE, "readonly");
    const row = await idbReq<StoredVaultRow | undefined>(
      tx.objectStore(MEDIA_VAULT_STORE).get(item.id)
    );
    if (row?.inlineBlob) {
      return new File([row.inlineBlob], row.name, {
        type: row.mimeType || row.inlineBlob.type,
      });
    }
    return null;
  } finally {
    db.close();
  }
}

export async function deleteVaultItem(id: string): Promise<void> {
  const db = await openStudioDatabase();
  let opfsKey: string | undefined;
  try {
    const tx = db.transaction(MEDIA_VAULT_STORE, "readwrite");
    const store = tx.objectStore(MEDIA_VAULT_STORE);
    const existing = await idbReq<StoredVaultRow | undefined>(store.get(id));
    opfsKey = existing?.opfsKey;
    await idbReq(store.delete(id));
  } finally {
    db.close();
  }
  if (opfsKey) {
    await deleteMediaFromOpfs(opfsKey).catch(() => {});
  }
}

export async function incrementVaultUsage(id: string): Promise<void> {
  const db = await openStudioDatabase();
  try {
    const tx = db.transaction(MEDIA_VAULT_STORE, "readwrite");
    const store = tx.objectStore(MEDIA_VAULT_STORE);
    const existing = await idbReq<StoredVaultRow | undefined>(store.get(id));
    if (existing) {
      await idbReq(
        store.put({
          ...existing,
          usageCount: (existing.usageCount || 0) + 1,
        })
      );
    }
  } finally {
    db.close();
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

export function computeVaultTotalBytes(items: VaultMediaItem[]): number {
  return items.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
}
