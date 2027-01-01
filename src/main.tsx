import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

// Automatically recover once if a cached index.html references an old deploy's JS chunk
if (typeof window !== 'undefined') {
  const recoverFromStaleChunk = () => {
    try {
      const key = 'tadvingar_chunk_reload';
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      return;
    }
    const clearAndReload = async () => {
      try {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {
        // ignore cleanup failures
      }
      window.location.reload();
    };
    void clearAndReload();
  };

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    recoverFromStaleChunk();
  });

  window.addEventListener('unhandledrejection', (event) => {
    const msg = String((event.reason && (event.reason.message || event.reason)) || '');
    if (/Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(msg)) {
      recoverFromStaleChunk();
    }
  });

  window.addEventListener(
    'error',
    (event) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'SCRIPT' || target.tagName === 'LINK')) {
        const src =
          (target as HTMLScriptElement).src || (target as HTMLLinkElement).href || '';
        if (src.includes('/assets/') && !src.includes('aistudio')) {
          recoverFromStaleChunk();
        }
      }
    },
    true
  );
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

// Load decorative subtitle fonts asynchronously without blocking initial paint or using inline HTML handlers
if (typeof document !== 'undefined') {
  const loadExtraFonts = () => {
    const id = 'tadvingar-extra-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Anton&family=Bebas+Neue&family=Lalezar&family=Noto+Nastaliq+Urdu:wght@400;700&family=Oswald:wght@500;700&family=Pacifico&family=Permanent+Marker&family=Readex+Pro:wght@400;600;700&display=swap';
    document.head.appendChild(link);
  };
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(loadExtraFonts, {timeout: 1500});
  } else {
    setTimeout(loadExtraFonts, 400);
  }
}

// Register the PWA service worker only in production builds so dev previews
// never get trapped behind stale cached HTML or reload loops from dev-sw.js.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    try {
      registerSW({
        immediate: true,
        onRegisterError() {
          // Non-fatal in sandboxed preview iframes or restricted browsers.
        },
      });
    } catch {
      // Never block the app UI if service worker registration is disallowed.
    }
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          if (reg.active?.scriptURL.includes('dev-sw.js') || reg.installing?.scriptURL.includes('dev-sw.js')) {
            void reg.unregister();
          }
        }
      })
      .catch(() => {
        // Ignore in restricted iframe contexts.
      });
  }
}
