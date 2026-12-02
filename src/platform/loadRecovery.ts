/** A stale open tab can reference a removed Vite chunk after a production deploy. */
export function installLoadRecovery() {
  window.addEventListener('vite:preloadError', (event) => {
    // Do not loop on real network failures or when storage is unavailable.
    if (!navigator.onLine) return;
    try {
      const key = 'nexus-chunk-reload';
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem(key, String(Date.now()));
      event.preventDefault();
      // Navigation is network-first in the service worker, so this obtains a
      // consistent new entry point without clearing saves or checkpoints.
      window.location.reload();
    } catch {
      // The launch error UI remains usable when session storage is denied.
    }
  });
}
