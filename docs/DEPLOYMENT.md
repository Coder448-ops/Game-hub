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

The final gameplay deployment was confirmed **READY / PROMOTED**, with the production alias assigned successfully. Deployed application commit: `0907674be644523bbdd1d78f4397a86b30607d8c`. Deployment ID: `dpl_3myUx3f4JfEESoQFfzDBib4Tmboa`. The production home page was also fetched successfully (initial deployment). Final gameplay verification is local production-browser coverage, not a full remote end-to-end run. Detailed local validation is in TESTING.md. Hosting this development build is not a claim that all fifteen games, all character art/references or Windows acceptance are finished.

Future pushes do not necessarily publish automatically: this Vercel account returned Git-provider deployment creation as disabled. Use an explicit Vercel deployment from the intended source commit, wait for READY/PROMOTED, and check the production alias before sharing. No custom domain was purchased or added.
