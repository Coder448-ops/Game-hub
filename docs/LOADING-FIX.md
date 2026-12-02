# Post-deploy game loading fix — 2026-12-01

User report: starting a game displayed “The game could not load.” The exact failing browser/device was not available, so this does not claim to reproduce their particular session.

Found and reproduced an update-path defect: the offline worker used `skipWaiting`, claimed existing tabs, and immediately deleted every previous `nexus-*` cache. An already-open tab still references its old content-hashed lazy game modules. After the old cache is removed, a redeploy can make those modules unavailable. The generic launch catch previously closed the game with only a toast.

Changes:

- Preserve previous game asset caches when a new worker takes over. Current-cache responses take precedence; only `/assets/` requests can fall back to older Nexus caches.
- Online document navigation is network-first, with the current build's cached entry point used offline. Old cached HTML cannot keep winning reloads.
- A Vite lazy-module preload failure attempts one automatic reload per minute, only when online and session storage is usable. Saves/checkpoints are not cleared. Continued failures show explicit reload/back controls rather than a silent close or reload loop.
- Destroy a partially-created session on launch failure.

Validation:

- Production build: passed, 47 modules / 27 precached files, version `1306dad5a577`.
- Unit suite: 682 passed.
- Production-build Linux Chromium suite: 34 passed, including three new real-browser loading tests.
- Loading tests abort the actual lazy GameSession request, verify recovery into a working canvas with input attached, and check saved local state survives. Persistent failure verifies visible error/reload/back UI, then successful launch after network recovery.
- Worker regression seeds an old lazy chunk plus poisoned old HTML/art, checks old chunk availability and current-art precedence, reloads to a working homepage, then starts a game.
- Restoring the old cache-deletion behavior in the generated local worker caused that worker regression to fail; restoring the fix passed. The test did not modify source or remote production.

Limitations: old caches are intentionally retained to protect long-open tabs, trading storage for update safety. Browser-managed storage eviction can still remove old assets; bounded reload recovery covers missing chunks once the new entry point is loaded. No exact remote-device reproduction or full remote browser certification is claimed. The previous worker may require closing old tabs and refreshing online once to receive this fix.
