import type {
  ProjectBackupFile,
  ProjectRecord,
  ProjectSnapshot,
  StoredMediaRef,
} from "../types/editor";

const DB_NAME = "tadvingar_studio_db";
const DB_VERSION = 2;
const PROJECTS_STORE = "projects";
const SNAPSHOTS_STORE = "snapshots";
export const MEDIA_VAULT_STORE = "media_vault";
const OPFS_MEDIA_DIR = "tadvingar_media";
const OPFS_PROXY_DIR = "tadvingar_proxies";
const MAX_SNAPSHOTS = 24;
/** Target studio storage ceiling requested from the browser (30 GiB). Actual capacity depends on device free disk & browser policy. */
export const STUDIO_TARGET_QUOTA_BYTES = 30 * 1024 * 1024 * 1024;
/** Safe per-file streaming auto-copy cap inside OPFS (8 GiB); larger files stay directly referenced without duplicating. */
export const RECOMMENDED_MAX_OPFS_FILE_BYTES = 8 * 1024 * 1024 * 1024;

export interface StorageEstimateInfo {
  supported: boolean;
  opfsAvailable: boolean;
  opfsWritable: boolean;
  quotaBytes: number | null;
  usageBytes: number | null;
  freeBytes: number | null;
  isPersisted: boolean;
  targetQuotaBytes: number;
}

/**
 * Requests persistent browser storage so Chromium/Safari grant higher quota (up to ~60-80% of free disk)
 * and do not evict large OPFS projects automatically.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return false;
  }
  try {
    const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function openStudioDatabase(): Promise<IDBDatabase> {
  return openDatabase();
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        db.createObjectStore(PROJECTS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
        const snapStore = db.createObjectStore(SNAPSHOTS_STORE, { keyPath: "id" });
        snapStore.createIndex("by_project", "projectId", { unique: false });
        snapStore.createIndex("by_createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(MEDIA_VAULT_STORE)) {
        const vaultStore = db.createObjectStore(MEDIA_VAULT_STORE, { keyPath: "id" });
        vaultStore.createIndex("by_kind", "kind", { unique: false });
        vaultStore.createIndex("by_addedAt", "addedAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB."));
  });
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB operation failed."));
  });
}

export async function estimateDeviceStorage(): Promise<StorageEstimateInfo> {
  const opfsAvailable = Boolean(
    typeof navigator !== "undefined" &&
      navigator.storage &&
      typeof navigator.storage.getDirectory === "function"
  );
  let opfsWritable = false;
  if (opfsAvailable) {
    try {
      const root = await navigator.storage.getDirectory();
      const testHandle = await root.getFileHandle("__rw_probe__", { create: true });
      opfsWritable = typeof testHandle.createWritable === "function";
      await root.removeEntry("__rw_probe__").catch(() => {});
    } catch {
      opfsWritable = false;
    }
  }

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  let freeBytes: number | null = null;
  let supported = false;
  let isPersisted = false;

  if (typeof navigator !== "undefined" && navigator.storage?.persisted) {
    try {
      isPersisted = await navigator.storage.persisted();
    } catch {
      isPersisted = false;
    }
  }

  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      supported = true;
      quotaBytes = typeof est.quota === "number" ? est.quota : null;
      usageBytes = typeof est.usage === "number" ? est.usage : null;
      if (quotaBytes !== null && usageBytes !== null) {
        freeBytes = Math.max(0, quotaBytes - usageBytes);
      }
    } catch {
      // ignore
    }
  }

  return {
    supported,
    opfsAvailable,
    opfsWritable,
    quotaBytes,
    usageBytes,
    freeBytes,
    isPersisted,
    targetQuotaBytes: STUDIO_TARGET_QUOTA_BYTES,
  };
}

async function getOpfsMediaDir(create = true): Promise<FileSystemDirectoryHandle | null> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.getDirectory !== "function"
  ) {
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(OPFS_MEDIA_DIR, { create });
  } catch {
    return null;
  }
}

/**
 * Streams a local uploaded media File into OPFS once without duplicating it in JS RAM or localStorage.
 */
export async function saveMediaToOpfs(
  file: File | Blob,
  refMeta: Omit<StoredMediaRef, "opfsKey" | "createdAt">
): Promise<StoredMediaRef | null> {
  const dir = await getOpfsMediaDir(true);
  if (!dir) return null;

  const safeKey = `${refMeta.kind}_${refMeta.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  try {
    const handle = await dir.getFileHandle(safeKey, { create: true });
    if (typeof handle.createWritable !== "function") return null;
    const writable = await handle.createWritable();
    // Stream large files directly so Android browsers don't spike RAM
    if (typeof file.stream === "function") {
      const reader = file.stream().getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) await writable.write(value);
        }
      } finally {
        reader.releaseLock();
      }
    } else {
      await writable.write(file);
    }
    await writable.close();

    return {
      ...refMeta,
      opfsKey: safeKey,
      createdAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function loadMediaFromOpfs(opfsKey: string): Promise<File | null> {
  const dir = await getOpfsMediaDir(false);
  if (!dir || !opfsKey) return null;
  try {
    const handle = await dir.getFileHandle(opfsKey, { create: false });
    return await handle.getFile();
  } catch {
    return null;
  }
}

export async function deleteMediaFromOpfs(opfsKey: string): Promise<void> {
  const dir = await getOpfsMediaDir(false);
  if (!dir || !opfsKey) return;
  await dir.removeEntry(opfsKey).catch(() => {});
}

export async function listOpfsMediaFiles(): Promise<Array<{ key: string; sizeBytes: number }>> {
  const dir = await getOpfsMediaDir(false);
  if (!dir) return [];
  const results: Array<{ key: string; sizeBytes: number }> = [];
  try {
    const iter = (dir as unknown as {
      entries?: () => AsyncIterable<[string, FileSystemHandle]>;
    }).entries?.();
    if (!iter) return [];
    for await (const [name, handle] of iter) {
      if (handle.kind === "file") {
        const f = await (handle as FileSystemFileHandle).getFile();
        results.push({ key: name, sizeBytes: f.size });
      }
    }
  } catch {
    // ignore
  }
  return results;
}

/**
 * Creates a writable temporary OPFS file handle for streaming large MP4 exports.
 */
export async function createTempExportFile(tempKey: string): Promise<{
  writable: FileSystemWritableFileStream;
  getFile: () => Promise<File>;
  cleanup: () => Promise<void>;
} | null> {
  try {
    const root = await navigator.storage.getDirectory();
    const tmpDir = await root.getDirectoryHandle("tadvingar_tmp_exports", { create: true });
    const safeName = tempKey.replace(/[^a-zA-Z0-9._-]/g, "");
    const handle = await tmpDir.getFileHandle(safeName, { create: true });
    if (typeof handle.createWritable !== "function") return null;
    const writable = await handle.createWritable();
    return {
      writable,
      getFile: () => handle.getFile(),
      cleanup: async () => {
        await tmpDir.removeEntry(safeName).catch(() => {});
      },
    };
  } catch {
    return null;
  }
}

/**
 * Dedicated OPFS proxy directory helpers so proxy caches stay completely separate
 * from original source files and can be purged safely at any time.
 */
async function getOpfsProxyDir(create = true): Promise<FileSystemDirectoryHandle | null> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.getDirectory !== "function"
  ) {
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(OPFS_PROXY_DIR, { create });
  } catch {
    return null;
  }
}

export async function createProxyOpfsWriter(proxyKey: string): Promise<{
  key: string;
  writable: FileSystemWritableFileStream;
  getFile: () => Promise<File>;
  finalize: () => Promise<void>;
  abortAndRemove: () => Promise<void>;
} | null> {
  const dir = await getOpfsProxyDir(true);
  if (!dir) return null;
  const safeBase = proxyKey.replace(/[^a-zA-Z0-9._-]/g, "");
  const partName = `${safeBase}.part`;
  try {
    const handle = await dir.getFileHandle(partName, { create: true });
    if (typeof handle.createWritable !== "function") return null;
    const writable = await handle.createWritable();
    return {
      key: safeBase,
      writable,
      getFile: async () => {
        try {
          const finalH = await dir.getFileHandle(safeBase, { create: false });
          return await finalH.getFile();
        } catch {
          return await handle.getFile();
        }
      },
      finalize: async () => {
        await writable.close();
        // Copy-free move where available; otherwise stream into final key
        const partFile = await handle.getFile();
        const finalHandle = await dir.getFileHandle(safeBase, { create: true });
        const finalWritable = await finalHandle.createWritable();
        if (typeof partFile.stream === "function") {
          const reader = partFile.stream().getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) await finalWritable.write(value);
            }
          } finally {
            reader.releaseLock();
          }
        } else {
          await finalWritable.write(partFile);
        }
        await finalWritable.close();
        await dir.removeEntry(partName).catch(() => {});
      },
      abortAndRemove: async () => {
        await writable.abort().catch(() => {});
        await dir.removeEntry(partName).catch(() => {});
        await dir.removeEntry(safeBase).catch(() => {});
      },
    };
  } catch {
    return null;
  }
}

export async function loadProxyFromOpfs(proxyKey: string): Promise<File | null> {
  const dir = await getOpfsProxyDir(false);
  if (!dir || !proxyKey) return null;
  try {
    const handle = await dir.getFileHandle(proxyKey, { create: false });
    return await handle.getFile();
  } catch {
    return null;
  }
}

export async function deleteProxyFromOpfs(proxyKey: string): Promise<void> {
  const dir = await getOpfsProxyDir(false);
  if (!dir || !proxyKey) return;
  await dir.removeEntry(proxyKey).catch(() => {});
  await dir.removeEntry(`${proxyKey}.part`).catch(() => {});
}

export async function listProxyOpfsFiles(): Promise<Array<{ key: string; sizeBytes: number; partial: boolean }>> {
  const dir = await getOpfsProxyDir(false);
  if (!dir) return [];
  const results: Array<{ key: string; sizeBytes: number; partial: boolean }> = [];
  try {
    const iter = (dir as unknown as {
      entries?: () => AsyncIterable<[string, FileSystemHandle]>;
    }).entries?.();
    if (!iter) return [];
    for await (const [name, handle] of iter) {
      if (handle.kind === "file") {
        const f = await (handle as FileSystemFileHandle).getFile();
        results.push({ key: name, sizeBytes: f.size, partial: name.endsWith(".part") });
      }
    }
  } catch {
    // ignore
  }
  return results;
}

export async function cleanupInterruptedProxies(): Promise<number> {
  const dir = await getOpfsProxyDir(false);
  if (!dir) return 0;
  let removed = 0;
  const files = await listProxyOpfsFiles();
  for (const f of files) {
    if (f.partial) {
      await dir.removeEntry(f.key).catch(() => {});
      removed++;
    }
  }
  return removed;
}

export async function clearAllOpfsProxies(): Promise<void> {
  const dir = await getOpfsProxyDir(false);
  if (!dir) return;
  const files = await listProxyOpfsFiles();
  for (const f of files) {
    await dir.removeEntry(f.key).catch(() => {});
  }
}

function sanitizeEditorState(state: ProjectRecord["editorState"]): ProjectRecord["editorState"] {
  return {
    ...state,
    audioClips: state.audioClips?.map(({ objectUrl: _ignored, ...rest }) => rest),
    videoOverlayClips: state.videoOverlayClips?.map(({ objectUrl: _ignored, ...rest }) => rest),
  };
}

export async function saveProjectRecord(record: ProjectRecord): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(PROJECTS_STORE, "readwrite");
    const store = tx.objectStore(PROJECTS_STORE);
    const sanitized: ProjectRecord = {
      ...record,
      updatedAt: Date.now(),
      editorState: sanitizeEditorState(record.editorState),
    };
    await idbRequest(store.put(sanitized));
  } finally {
    db.close();
  }
}

export async function loadProjectRecord(projectId: string): Promise<ProjectRecord | null> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(PROJECTS_STORE, "readonly");
    const result = await idbRequest<ProjectRecord | undefined>(
      tx.objectStore(PROJECTS_STORE).get(projectId)
    );
    return result || null;
  } finally {
    db.close();
  }
}

export async function listAllProjects(): Promise<ProjectRecord[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(PROJECTS_STORE, "readonly");
    const all = await idbRequest<ProjectRecord[]>(tx.objectStore(PROJECTS_STORE).getAll());
    return (all || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } finally {
    db.close();
  }
}

export async function moveProjectToTrash(projectId: string): Promise<void> {
  const existing = await loadProjectRecord(projectId);
  if (!existing) return;
  await saveProjectRecord({ ...existing, deletedAt: Date.now() });
}

export async function restoreProjectFromTrash(projectId: string): Promise<void> {
  const existing = await loadProjectRecord(projectId);
  if (!existing) return;
  const db = await openDatabase();
  try {
    const tx = db.transaction(PROJECTS_STORE, "readwrite");
    await idbRequest(
      tx.objectStore(PROJECTS_STORE).put({
        ...existing,
        deletedAt: null,
        updatedAt: Date.now(),
        editorState: sanitizeEditorState(existing.editorState),
      })
    );
  } finally {
    db.close();
  }
}

export async function renameProjectRecord(projectId: string, newName: string): Promise<void> {
  const trimmed = newName.trim();
  if (!trimmed) return;
  const existing = await loadProjectRecord(projectId);
  if (!existing) return;
  await saveProjectRecord({ ...existing, name: trimmed });
}

export async function deleteProjectPermanently(projectId: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([PROJECTS_STORE, SNAPSHOTS_STORE], "readwrite");
    await idbRequest(tx.objectStore(PROJECTS_STORE).delete(projectId));
    const snapStore = tx.objectStore(SNAPSHOTS_STORE);
    const allSnaps = await idbRequest<ProjectSnapshot[]>(snapStore.getAll());
    for (const s of allSnaps || []) {
      if (s.projectId === projectId) {
        await idbRequest(snapStore.delete(s.id));
      }
    }
  } finally {
    db.close();
  }
}

export async function emptyTrash(): Promise<number> {
  const all = await listAllProjects();
  const trashed = all.filter((p) => Boolean(p.deletedAt));
  for (const p of trashed) {
    await deleteProjectPermanently(p.id);
  }
  return trashed.length;
}

export async function saveProjectSnapshot(snapshot: ProjectSnapshot): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(SNAPSHOTS_STORE, "readwrite");
    const store = tx.objectStore(SNAPSHOTS_STORE);
    const sanitized: ProjectSnapshot = {
      ...snapshot,
      editorState: sanitizeEditorState(snapshot.editorState),
    };
    await idbRequest(store.put(sanitized));

    // Enforce snapshot cap per project so IndexedDB stays nimble
    const all = await idbRequest<ProjectSnapshot[]>(store.getAll());
    const forProject = all
      .filter((s) => s.projectId === snapshot.projectId)
      .sort((a, b) => b.createdAt - a.createdAt);
    if (forProject.length > MAX_SNAPSHOTS) {
      for (const stale of forProject.slice(MAX_SNAPSHOTS)) {
        await idbRequest(store.delete(stale.id));
      }
    }
  } finally {
    db.close();
  }
}

export async function listProjectSnapshots(projectId: string): Promise<ProjectSnapshot[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(SNAPSHOTS_STORE, "readonly");
    const all = await idbRequest<ProjectSnapshot[]>(tx.objectStore(SNAPSHOTS_STORE).getAll());
    return all
      .filter((s) => s.projectId === projectId)
      .sort((a, b) => b.createdAt - a.createdAt);
  } finally {
    db.close();
  }
}

export async function deleteProjectSnapshot(snapshotId: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(SNAPSHOTS_STORE, "readwrite");
    await idbRequest(tx.objectStore(SNAPSHOTS_STORE).delete(snapshotId));
  } finally {
    db.close();
  }
}

export function serializeProjectBackup(
  project: ProjectRecord,
  snapshots: ProjectSnapshot[]
): string {
  const payload: ProjectBackupFile = {
    schema: "tadvingar_project_backup_v1",
    exportedAt: Date.now(),
    project: {
      ...project,
      editorState: sanitizeEditorState(project.editorState),
    },
    snapshots: snapshots.slice(0, 12),
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadProjectBackup(project: ProjectRecord, snapshots: ProjectSnapshot[]) {
  const json = serializeProjectBackup(project, snapshots);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = (project.name || "tadvingar-project")
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "-");
  a.href = url;
  a.download = `${safeName}-backup.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseProjectBackup(rawJson: string): ProjectBackupFile {
  const parsed = JSON.parse(rawJson) as Partial<ProjectBackupFile>;
  if (
    !parsed ||
    parsed.schema !== "tadvingar_project_backup_v1" ||
    !parsed.project ||
    !parsed.project.editorState ||
    !Array.isArray(parsed.project.editorState.segments)
  ) {
    throw new Error("فایل پشتیبان نامعتبر است یا با نسخه فعلی سازگار نیست.");
  }
  return parsed as ProjectBackupFile;
}
