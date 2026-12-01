# Rebuild test report — 2026-12-01

The former 32-simulation / 19-browser-test report applied to the retired implementation. It is not evidence for this rebuild.

## Executed on the rebuilt source

- `npm test`: **365 tests, 365 pass, 0 fail** (latest run: 1838.07142 ms).
- `npm run build`: **pass**, including strict `tsc --noEmit`, Vite and production precache generation.
- `npm run test:e2e`: **11 tests, 11 pass** (16.1 seconds on the final source build).
- Local browser environment: Linux headless Chromium from `@sparticuz/chromium`, software rendering with `--disable-gpu`; not Windows or a physical GPU benchmark.

Sandbox command used (browser executable and shared libraries are ephemeral, not checked-in dependencies):

```sh
LD_LIBRARY_PATH=/tmp/nexus-browser-libs/lib BROWSER_PATH=/tmp/chromium npm run test:e2e
```

On a normal machine, install Playwright Chromium and its OS dependencies before `npm run test:e2e`. The config starts a production preview on port 4177; build first. `TEST_URL` can override the test target, but test a current production build, not a stale server.

## Unit/simulation coverage

- 50-character database shape, ownership, slots, seven rarity weights and global drop reachability.
- 153 authored techniques exercised in combat and Breakout adapters for actual simulation state changes.
- Exact P1/P2 defaults, independent input chords, edge/held-key behavior, aliases, rebinding validation, direction double-tap.
- Damage/cooldown/resource/hit detection basics, defensive behavior, AI match completion.
- Anime Ball rally: timed technique/dodge returns, speed increase, invalid return rejection, ball damage/reset, K.O./results, defensive returns and four bot difficulty completions.
- Breakout: brick contact, ordinary bounce versus piercing, stage/boss progression, failure and bounded effects.
- Malformed save recovery, persisted valid settings/records and storage-denial tolerance.

**State-change coverage does not establish that all 153 effects are faithful, individually distinct, balanced or visually correct.** Only seven profiles have selected-name/ownership reference review.

## Browser coverage

1. Two launchable games, favorites, 50-character roster filter, profile techniques and codex owner search. Kamehameha correctly appears for Goku and Cell.
2. Simultaneous P1/P2 movement and casting, cooldown/resource enforcement and paused time.
3. Pause/restart, checkpoint restoration, preserved rally and exit.
4. Result screen, one saved record, cleared checkpoint and clean rematch. **This test injects a valid terminal fighter state into a previously captured checkpoint to reach results deterministically; it is not an unassisted full browser match.**
5. Breakout serve, paddle movement, owned barrier and checkpoint resume.
6. Conflicting/valid rebinding, persistence and exact-default restoration.
7. Fresh-context production precache, browser network disabled, reload, launch both games without previously opening their game chunks.
8. Mobile navigation/setup at 390×844 with no document horizontal overflow. Mobile is a layout check, not touch-gameplay acceptance.

Every browser test collects uncaught page errors and expects none. Offline acceptance here means Playwright's browser-offline mode after initial production caching, **not disconnected first installation or Windows packaged execution**.

## Visual inspection

Inspected rebuilt desktop launcher and Gojo/Goku combat screenshots. Portraits and transparent sprites load; the initial combat inspection identified the missing ball loop, subsequently implemented. Other 48 characters remain labeled stylized vector art, not finished bespoke recognizable art. Full roster/technique animation visual acceptance is pending.

## Defects found and corrected during this gate

- Missing defining ball-rally mechanic in the combat integration.
- Breakout tested `undefined <= 0` for inactive piercing status, preventing ordinary brick reflection; fixed with a positive-status guard and regression test.
- Start/restart loading could leave stale match UI visible; replaced with a loading state before async imports.
- Malformed saves and incomplete movement bindings could survive shallow validation; hardened and tested.
- Initial browser harness ambiguities (multiple play/settings buttons and two legitimate Kamehameha owners) corrected without removing owners or functionality.
- Browser harness now waits for game input initialization and a frame-consumed cooldown before issuing pause; immediate input followed by pause intentionally clears pending input.

## Not verified / not complete

- Remaining 13 distinct games and associated co-op / expanded multiplayer modes.
- Full canon references, ownership audit, bespoke recognizable art and move-specific animation acceptance for all characters.
- Phaser 3 integration and Tauri packaging.
- Physical controllers, real keyboard rollover and OS shortcut handling.
- Sustained 60 FPS, memory soak, minimum-spec GPU/CPU behavior and long human playthroughs.
- Electron runtime launch, built Windows installer, installed first launch with Ethernet/Wi-Fi disconnected, signing or distribution.

Do not call the collection finished, all-character verified, Windows-certified, or production-ready based on these results.

## Gameplay and publishing pass

- Added fixed 60 Hz scheduling, tested for equal tick counts at 30/60/144 Hz render rates, bounded background catch-up and resets. This is a scheduling invariant, not an FPS benchmark.
- Added perfect-return timing/energy rewards, per-fighter return statistics, overlap-return lock and successful-return dodge recovery. Ball-aware bots still use the public reaction/accuracy profiles and owned moves, not hidden stat increases.
- Ball-specific direct character damage is 40% of the shared combat base for both sides, keeping the rally central.
- Breakout now tests combo multipliers/expiry, bounded explosive chain reactions, stage-specific brick kinds, pointer rails and validated custom global rarity weights.
- Added production font license notices, Vercel static-site settings, Node 22 engine constraint and service-worker revalidation headers.
- Added three browser cases: weight/effects preference persistence, real mouse paddle/serve input, and focused ability-button survival through timer updates. **11 browser tests pass.**
- Impact visuals and synthesized cue changes require subjective human playtesting; these changes do not establish any numerical “100×” quality claim.

Final visual review caught a too-broad repulsion adapter, overlapping drop labels and stage progress/subtitle overlap. Repulsion is now bounded locally, drop names appear only on the two nearest descending crystals, and shatter particles no longer draw a ring per fragment. Added guardian-safe-before-serve and stacked-speed bounds regressions. Final local gate: **365/365 unit/simulation tests, 11/11 browser tests**.
