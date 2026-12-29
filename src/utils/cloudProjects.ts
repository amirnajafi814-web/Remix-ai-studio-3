import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "../lib/firebase";
import { ensureUserProfile } from "../hooks/useAuth";
import type {
  AspectRatio,
  ChannelModeId,
  EditorState,
  FacecamConfig,
} from "../types/editor";

const MAX_FIRESTORE_PAYLOAD_BYTES = 850 * 1024; // Safety margin below Firestore 1MB doc limit
const MAX_LIST_PROJECTS = 50;

export interface CloudProjectSummary {
  projectId: string;
  ownerId: string;
  name: string;
  channelMode: ChannelModeId;
  aspectRatio: AspectRatio;
  targetMinutes: number;
  duration: number;
  segmentCount: number;
  version: number;
  isDemoMode: boolean;
  isDemoFacecam: boolean;
  facecamName?: string;
  updatedAtMs: number;
}

export interface CloudProjectDocument extends CloudProjectSummary {
  facecamConfig: FacecamConfig;
  editorState: EditorState;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return cleaned.length > 0 ? cleaned : `proj_${Date.now()}`;
}

/**
 * Strips ephemeral browser blob/object URLs and inline base64 data URLs before persisting
 * timeline edits to Firestore (large videos/images stay local in OPFS / IndexedDB).
 */
export function stripEphemeralMediaForCloud<T>(value: T): T {
  const seen = new WeakSet<object>();
  function walk(node: unknown): unknown {
    if (node === null || node === undefined) return node;
    if (typeof node === "string") {
      if (node.startsWith("blob:")) return undefined;
      if (node.startsWith("data:") && node.length > 2048) return undefined;
      return node;
    }
    if (typeof node !== "object") return node;
    if (seen.has(node as object)) return undefined;
    seen.add(node as object);
    if (Array.isArray(node)) {
      return node.map((item) => walk(item)).filter((item) => item !== undefined);
    }
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      if (val === undefined) continue;
      if (key === "objectUrl" || key === "customAudioUrl") continue;
      const cleaned = walk(val);
      if (cleaned !== undefined) {
        out[key] = cleaned;
      }
    }
    return out;
  }
  return walk(value) as T;
}

function tsToMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof (val as Timestamp).toMillis === "function") {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === "number") return val;
  return Date.now();
}

export async function listCloudProjects(uid: string): Promise<CloudProjectSummary[]> {
  const colPath = `users/${uid}/projects`;
  try {
    const q = query(
      collection(db, "users", uid, "projects"),
      where("ownerId", "==", uid),
      orderBy("updatedAt", "desc"),
      limit(MAX_LIST_PROJECTS)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        projectId: String(data.projectId || d.id),
        ownerId: String(data.ownerId || uid),
        name: String(data.name || "پروژه بدون نام"),
        channelMode: (data.channelMode || "football") as ChannelModeId,
        aspectRatio: (data.aspectRatio || "16:9") as AspectRatio,
        targetMinutes: Number(data.targetMinutes || 15),
        duration: Number(data.duration || 0),
        segmentCount: Number(data.segmentCount || 0),
        version: Number(data.version || 1),
        isDemoMode: Boolean(data.isDemoMode),
        isDemoFacecam: Boolean(data.isDemoFacecam),
        facecamName: typeof data.facecamName === "string" ? data.facecamName : undefined,
        updatedAtMs: tsToMs(data.updatedAt),
      };
    });
  } catch (err) {
    // Fallback without orderBy if composite index is still building
    try {
      const qFallback = query(
        collection(db, "users", uid, "projects"),
        where("ownerId", "==", uid),
        limit(MAX_LIST_PROJECTS)
      );
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => {
          const data = d.data();
          return {
            projectId: String(data.projectId || d.id),
            ownerId: String(data.ownerId || uid),
            name: String(data.name || "پروژه بدون نام"),
            channelMode: (data.channelMode || "football") as ChannelModeId,
            aspectRatio: (data.aspectRatio || "16:9") as AspectRatio,
            targetMinutes: Number(data.targetMinutes || 15),
            duration: Number(data.duration || 0),
            segmentCount: Number(data.segmentCount || 0),
            version: Number(data.version || 1),
            isDemoMode: Boolean(data.isDemoMode),
            isDemoFacecam: Boolean(data.isDemoFacecam),
            facecamName: typeof data.facecamName === "string" ? data.facecamName : undefined,
            updatedAtMs: tsToMs(data.updatedAt),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, colPath);
    }
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function saveCloudProject(
  uid: string,
  payload: {
    projectId: string;
    name: string;
    channelMode: ChannelModeId;
    aspectRatio: AspectRatio;
    targetMinutes: number;
    duration: number;
    version: number;
    isDemoMode: boolean;
    isDemoFacecam: boolean;
    facecamName: string | null;
    facecamConfig: FacecamConfig;
    editorState: EditorState;
  }
): Promise<void> {
  if (auth.currentUser && auth.currentUser.uid === uid) {
    await ensureUserProfile(auth.currentUser);
  }
  const safeProjectId = sanitizeId(payload.projectId);
  const path = `users/${uid}/projects/${safeProjectId}`;
  const cleanFacecam = stripEphemeralMediaForCloud(payload.facecamConfig);
  const cleanState = stripEphemeralMediaForCloud(payload.editorState);
  const approxBytes = new TextEncoder().encode(
    JSON.stringify({ cleanFacecam, cleanState })
  ).length;
  if (approxBytes > MAX_FIRESTORE_PAYLOAD_BYTES) {
    throw new Error(
      "حجم اطلاعات تایم‌لاین از سقف ذخیره ابری (۸۵۰ کیلوبایت) بیشتر است. می‌توانید از بکاپ فایل JSON استفاده کنید."
    );
  }
  const ref = doc(db, "users", uid, "projects", safeProjectId);
  const baseFields = {
    name: (payload.name || "پروژه بدون نام").trim().slice(0, 160),
    channelMode: payload.channelMode,
    aspectRatio: payload.aspectRatio,
    targetMinutes: Math.max(0.5, Math.min(180, Number(payload.targetMinutes) || 15)),
    duration: Math.max(0, Math.min(43200, Number(payload.duration) || 0)),
    segmentCount: Math.max(0, Math.min(5000, cleanState.segments?.length || 0)),
    version: Math.max(1, Math.min(100, Number(payload.version) || 1)),
    isDemoMode: Boolean(payload.isDemoMode),
    isDemoFacecam: Boolean(payload.isDemoFacecam),
    ...(payload.facecamName ? { facecamName: payload.facecamName.slice(0, 160) } : {}),
    facecamConfig: cleanFacecam,
    editorState: cleanState,
    updatedAt: serverTimestamp(),
  };
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        projectId: safeProjectId,
        ownerId: uid,
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, baseFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadCloudProject(
  uid: string,
  projectId: string
): Promise<CloudProjectDocument | null> {
  const safeProjectId = sanitizeId(projectId);
  const path = `users/${uid}/projects/${safeProjectId}`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "projects", safeProjectId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      projectId: String(data.projectId || snap.id),
      ownerId: String(data.ownerId || uid),
      name: String(data.name || "پروژه بدون نام"),
      channelMode: (data.channelMode || "football") as ChannelModeId,
      aspectRatio: (data.aspectRatio || "16:9") as AspectRatio,
      targetMinutes: Number(data.targetMinutes || 15),
      duration: Number(data.duration || 0),
      segmentCount: Number(data.segmentCount || 0),
      version: Number(data.version || 1),
      isDemoMode: Boolean(data.isDemoMode),
      isDemoFacecam: Boolean(data.isDemoFacecam),
      facecamName: typeof data.facecamName === "string" ? data.facecamName : undefined,
      updatedAtMs: tsToMs(data.updatedAt),
      facecamConfig: data.facecamConfig as FacecamConfig,
      editorState: data.editorState as EditorState,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function deleteCloudProject(uid: string, projectId: string): Promise<void> {
  const safeProjectId = sanitizeId(projectId);
  const path = `users/${uid}/projects/${safeProjectId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "projects", safeProjectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
