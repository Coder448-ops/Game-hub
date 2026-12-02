# Anime Ball vs Anime Ball

Two anime-styled balls in a square arena. Pick two skins, aim each launch direction, and watch wall rebounds and elastic ball collisions. **No attacks, health, skills, fighting AI, winner, or second game.** This replaces the previous hub entirely.

## Play

1. Select **Ball 01** or **Ball 02**, then choose Gojo, Goku, Naruto or Luffy. Skins are visual only; both balls have the same radius, mass and initial speed.
2. Set each direction with the angle slider or drag in the arena (0° right, 90° down).
3. **Launch both balls**. Physics takes over; there is no steering.
4. Pause/resume, choose 0.5×/1×/2× playback, or reset to change the pair and directions.

Space launches/pauses when the arena or page is focused; R resets; Escape pauses. Inputs and buttons keep their normal keyboard behavior. Switching away pauses the simulation; resume manually. Sounds are opt-in. Motion trails respect reduced-motion preferences.

## Develop

Node 22 and npm:

```sh
npm ci
npm run dev
```

Vite binds to `0.0.0.0` and supports the Arena preview host. There is no backend, external runtime API, account, or matchmaking service. Assets and fonts are local. Preferences are saved locally when browser storage is available; denial/corruption does not prevent play.

## Validate

```sh
npm test                  # 22 physics/preference tests
npm run build             # strict TypeScript, production bundle, offline worker
npx playwright install --with-deps chromium
npm run test:e2e           # real production-preview browser tests
```

Playwright starts a production preview on port 4177. `BROWSER_PATH` can specify a preinstalled Chromium executable. `TEST_URL` can point browser tests at an already deployed build (build locally first). CI runs unit tests, build and browser tests on every push and pull request. Browser traces/screenshots are retained on failure, not committed.

## Implementation

- `src/physics.ts`: fixed 120 Hz, equal-mass normal impulse exchange, wall reflections, bounded elapsed-time accumulator. Playback changes the number of fixed steps, not velocities or collision rules.
- `src/renderer.ts`: Canvas court, local skin graphics, initial-aim guides, physical contact effects, optional short trails.
- `src/main.ts`: single-game UI, launch/setup locking, telemetry, pointer and keyboard input, pause on focus loss, accessible dialogs.
- `src/roster.ts`: four equal-physics skins and validated optional preferences.
- `src/audio.ts`: optional synthesized contact sounds, no downloaded audio.
- `scripts/build-sw.mjs`: content-versioned offline precache. Online navigations prefer fresh HTML; cached static files allow offline reload after the first complete visit. Older caches remain to avoid breaking existing tabs; browser site-data controls clear them.

The model is a 2D physics toy, not a continuous-time scientific simulator: contacts are resolved at fixed discrete intervals with penetration correction. Energy and momentum conservation, wall bounds, separating contacts and multi-minute runs are covered by executable tests. Cosmetic texture rotation is not angular-momentum simulation. Catch-up is bounded after long frames rather than attempting an unbounded backlog.

## Reference and artwork

The internet/gameplay reference was researched before implementation using “ball vs ball roblox.” See [docs/reference.md](docs/reference.md). Only the square arena, single aim and spectator-style bouncing are retained; combat mechanics are deliberately omitted.

All four supplied ball SVGs are original fan-style drawings, not official game assets. This unofficial fan project is not affiliated with Roblox, ATYS3, or the anime rights holders. Code is MIT licensed; no ownership of the depicted characters or franchise names is claimed.
