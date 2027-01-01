/**
 * Safe cache and Service Worker recovery utility.
 * Clears stale HTML/JS/CSS workbox caches and unregisters outdated SWs
 * while preserving user IndexedDB projects, media vault, localStorage drafts,
 * and heavy cached fonts/SFX.
 */
export async function clearAppCachesAndReload(options?: {
  preserveFontsAndSfx?: boolean;
  skipReload?: boolean;
}): Promise<{ clearedCaches: number; unregisteredWorkers: number }> {
  const preserveFontsAndSfx = options?.preserveFontsAndSfx ?? true;
  let clearedCaches = 0;
  let unregisteredWorkers = 0;

  try {
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem("tadvingar_chunk_reload");
        window.sessionStorage.removeItem("tadvingar_chunk_reload_at");
      } catch {
        // ignore storage restrictions
      }
    }

    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            const ok = await reg.unregister();
            if (ok) unregisteredWorkers += 1;
          } catch {
            // ignore individual unregister error
          }
        })
      );
    }

    if (typeof window !== "undefined" && "caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys.map(async (key) => {
          if (
            preserveFontsAndSfx &&
            (key.includes("studio-local-fonts") || key.includes("studio-local-sfx"))
          ) {
            return;
          }
          try {
            const deleted = await window.caches.delete(key);
            if (deleted) clearedCaches += 1;
          } catch {
            // ignore individual delete error
          }
        })
      );
    }
  } catch {
    // Non-fatal in sandboxed contexts
  }

  if (!options?.skipReload && typeof window !== "undefined") {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("_cb", String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  }

  return { clearedCaches, unregisteredWorkers };
}
