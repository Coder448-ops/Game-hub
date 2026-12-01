# Vercel deployment

The user explicitly approved creating a separate `game-hub` Vercel project. Unrelated projects were not modified.

- Production site: https://game-hub-theta-six-97.vercel.app
- Dashboard: https://vercel.com/coder448-ops-projects/game-hub
- Repository: `Coder448-ops/Game-hub`
- Source branch: `arena/8f724923-game-hub` (deployed explicitly to production without merging or changing branches).
- Framework: Vite. Node: 22.x. Install: `npm ci --ignore-scripts`. Build: `npm run build`. Output: `dist`.
- `vercel.json` configures static hosting, service-worker revalidation, MIME protection and browser permission/referrer headers.
- No gameplay server, database service, account service or environment secrets are required. Gameplay and saves remain local after assets load/cache.
- Vercel HTTPS is needed to obtain/cache the browser app initially; this does not make a fresh uncached device offline-installable.

The first production deployment was confirmed READY/PROMOTED and the production home page was fetched successfully. A subsequent gameplay polish patch is deployed from the same session branch; verify the currently promoted deployment's commit in the dashboard. Detailed local validation is in TESTING.md. Hosting this development build is not a claim that all fifteen games, all character art/references or Windows acceptance are finished.

Future pushes do not necessarily publish automatically: this Vercel account returned Git-provider deployment creation as disabled. Use an explicit Vercel deployment from the intended source commit, wait for READY/PROMOTED, and check the production alias before sharing. No custom domain was purchased or added.
