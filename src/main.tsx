import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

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
