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

## Current production deployment — global database research update

- Source commit: `e8c40b79c79291464a57d080b8679c587054af43` on the existing working branch.
- Deployment ID: `dpl_2b9HhKF4bpaK7y7bV9WraSem4vpJ`.
- Deployment URL: https://game-rauxdp7dh-coder448-ops-projects.vercel.app
- Existing project/team reused; explicitly requested production target. No unrelated project or domain changes.
- Fresh local checks: **386/386 unit tests**, TypeScript/build and catalog audit pass, **13/13 production-browser tests (20.1 seconds)**. Offline precache: 26 files, version `3fa269dc0df7`.
- Scope: nine-franchise shared database schema and progress UI, 70 central records including 20 nonplayable research dossiers. **Zero fully complete profiles; zero cleared portraits.** The 315–405 expansion remains unfinished. Anime Ball's separate admission/gameplay rules remain unchanged.
- Confirmed **READY / PROMOTED**, `aliasAssigned: true`, `aliasError: null`; production alias https://game-hub-theta-six-97.vercel.app is assigned to this deployment.
- Production homepage fetched successfully and confirmed the update's “Legacy game prototypes” heading. Vercel build logs confirm 36 modules, 26 precached files and matching cache version `3fa269dc0df7`.
- This local test evidence and remote homepage check are not a full remote end-to-end or Windows certification.

## Previous production deployment — autonomous sphere milestone

- Confirmed **READY / PROMOTED**, with production alias assigned and no alias error.
- Application commit: `c23fae40221394f3437afbe4a19cf59789724b2f`.
- Deployment ID: `dpl_DCbgEcLFVJF1ckttKiZpvD3ajDGi`.
- Deployment URL: https://game-3klhc524g-coder448-ops-projects.vercel.app
- Public alias: https://game-hub-theta-six-97.vercel.app
- Production home page fetched successfully and confirmed the new “AUTONOMOUS PHYSICS LAB” description and two-admitted-identity limitation.
- Redeploy checks: **377/377 local unit tests**, strict TypeScript/build/precache success, **12/12 local production-browser tests (18.8 seconds)**. This is not a full remote end-to-end or Windows run.
- Scope remains the two-identity autonomous Anime Ball physics milestone plus preserved Breakout. The 210–270 spherical roster, remaining thirteen games and Windows acceptance are incomplete.

Previous production: `0907674be644523bbdd1d78f4397a86b30607d8c`, deployment `dpl_3myUx3f4JfEESoQFfzDBib4Tmboa` (retired rally mode).


Future pushes do not necessarily publish automatically: this Vercel account returned Git-provider deployment creation as disabled. Use an explicit Vercel deployment from the intended source commit, wait for READY/PROMOTED, and check the production alias before sharing. No custom domain was purchased or added.
