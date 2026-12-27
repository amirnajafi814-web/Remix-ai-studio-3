/**
 * Bounded LRU media decoder cache tailored for Android (~8 GB RAM) devices so the
 * editor never attempts to mount every timeline video/audio clip simultaneously.
 */
export class LazyVideoDecoderPool {
  private maxEntries: number;
  private entries = new Map<string, { video: HTMLVideoElement; lastUsed: number }>();

  constructor(maxEntries = 2) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  public setLimit(maxEntries: number) {
    this.maxEntries = Math.max(1, maxEntries);
    this.evictExcess();
  }

  public getActiveCount(): number {
    return this.entries.size;
  }

  public getOrLoad(key: string, objectUrl: string): HTMLVideoElement {
    const existing = this.entries.get(key);
    if (existing && existing.video.src === objectUrl) {
      existing.lastUsed = performance.now();
      return existing.video;
    }
    if (existing) {
      this.releaseElement(existing.video);
      this.entries.delete(key);
    }

    this.evictExcess(this.maxEntries - 1);
    const vid = document.createElement("video");
    vid.src = objectUrl;
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = "metadata";
    vid.crossOrigin = "anonymous";
    this.entries.set(key, { video: vid, lastUsed: performance.now() });
    return vid;
  }

  public seekIfNeeded(key: string, targetSec: number, tolerance = 0.25) {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.lastUsed = performance.now();
    const vid = entry.video;
    if (vid.readyState < 1) return;
    const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : targetSec + 1;
    const clamped = Math.max(0, Math.min(Math.max(0, dur - 0.04), targetSec));
    if (Math.abs(vid.currentTime - clamped) > tolerance) {
      vid.currentTime = clamped;
    }
  }

  public pruneUnused(activeKeys: Set<string>) {
    for (const [key, entry] of this.entries.entries()) {
      if (!activeKeys.has(key)) {
        this.releaseElement(entry.video);
        this.entries.delete(key);
      }
    }
  }

  public clear() {
    for (const entry of this.entries.values()) {
      this.releaseElement(entry.video);
    }
    this.entries.clear();
  }

  private evictExcess(limit = this.maxEntries) {
    while (this.entries.size > limit) {
      let oldestKey: string | null = null;
      let oldestTs = Infinity;
      for (const [k, v] of this.entries.entries()) {
        if (v.lastUsed < oldestTs) {
          oldestTs = v.lastUsed;
          oldestKey = k;
        }
      }
      if (!oldestKey) break;
      const entry = this.entries.get(oldestKey);
      if (entry) this.releaseElement(entry.video);
      this.entries.delete(oldestKey);
    }
  }

  private releaseElement(vid: HTMLVideoElement) {
    try {
      vid.pause();
      vid.src = "";
      vid.load();
    } catch {
      // ignore
    }
  }
}
