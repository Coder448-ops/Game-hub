# Current test report — 2026-12-01

## Arcade-feel upgrade — latest working-branch validation

- **691 unit tests passed**, production build passed (50 modules, 28 precached files, `5fa0cb872364`), **38 production-browser tests passed** in Linux Chromium with CI settings and no retries.
- New Breakout behavior: constant-speed aimed serves with a visible trajectory guide, dedicated Serve/Space controls, and a five-primary-return rally reward that saves one otherwise-missed ball. Companions cannot charge or consume the reward; the reserve does not stack or waste itself while an existing barrier saves the ball. Returns/rescues appear in run results. Old checkpoints migrate with safe defaults; malformed reward/aim/counter state is rejected.
- New Anime Ball presentation: 0.5×/1×/2× spectator pacing through the existing bounded fixed-step scheduler, a six-event actual cast/damage log, motion trails, energy bars and active status timers. Manual combat remains disabled. Physics/AI source was not changed. A complete seeded observed/control match test compares full serialized outcomes to verify the journal has no simulation side effects.
- Four new production-browser cases verify actual leftward serves and guide pixels, Space serving with no technique expenditure, earned-rescue UI and real bounce/life effects, playback pacing and actual damage entries, and mobile controls/viewport placement. Test geometry for the near-earned rescue is supplied through the normal validated checkpoint/resume path, not by pre-applying the reward.
- Desktop and 390px mobile viewport screenshots were inspected. The open journal is now an anchored overlay instead of growing the page and pushing the header above the viewport. Mobile controls sit next to the arena rather than across large auto margins. This is a layout observation, not physical-device or FPS certification.
- Gameplay mutation checks now detect **11 selected defects** (417-test passing baseline), adding ignored serve aim, premature rescue, companion reward farming and missing rescue. The two existing real-pixel visual mutations also remain detected.
- An initial compile run caught a test fixture typed as an array instead of the required character tuple. It was fixed before the successful final production build; final browser validation was rerun against the rebuilt output.
- This is a concrete gameplay/presentation improvement, not a measurable “100×” claim, full roster/portrait completion, or Windows/physical-controller certification. Battle history and its damage totals are presentation-only for the current visit; they are not historical checkpoint statistics. Playback can slow below the requested rate when the scheduler bounds catch-up work on slow devices.

The earlier sections below describe previous passes and historical counts.

## Gameplay test-quality correction (working branch; not deployed)

No literal `expect(true).toBe(true)` or equivalent searched constant assertions were found in the owned test sources. That did **not** establish meaningful coverage: the generated combat/Breakout checks accepted unrelated state changes, and some browser casts mainly checked saved metadata. Those assertions have been replaced or strengthened rather than described as already adequate.

### Executed validation

| Command                          | Observed result                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm test`                       | **682 passed; 0 failed, skipped or todo**                                                              |
| `npm run build`                  | TypeScript + production build passed; 46 modules, 27 precache files, version `7341de39cd97`            |
| `npm run test:e2e`               | **31/31 passed** in Linux headless Chromium against the production build                               |
| `npm run test:mutations`         | Passing 410-test baseline; all **7 selected gameplay defects** detected                                |
| `npm run test:mutations:browser` | Passing Power/Cha browser baselines; **2 selected visual regressions** detected by local canvas pixels |
| `git diff --check`               | Passed                                                                                                 |

Sandbox Chromium commands require `LD_LIBRARY_PATH=/tmp/nexus-browser-libs/lib BROWSER_PATH=/tmp/chromium` before the browser commands. These are environment-specific runtime paths, not checked-in dependencies. Elsewhere install the Playwright Chromium runtime first.

### What the assertions now verify

- **Every one of the 177 currently registered Breakout adapters:** execute the real owned cast against known geometry; assert the intended damage/projectile/status/companion/field/shield/resource effect rather than an interchangeable OR of changes. Check exact energy cost and cooldown, an atomic rejected recast, timer advancement, energy regeneration, and eventual cooldown/status expiry through the real update loop. Between-serve parking isolates long timer checks from unrelated ball losses.
- **All 177 energy boundaries:** an attempt at `cost - 0.01` leaves the serialized game unchanged, while a fresh fixture at the exact cost succeeds, spends all energy and produces its expected effect. These use valid prerequisites; blood/charge/proximity failures also have dedicated franchise cases.
- **Legacy CombatWorld dispatch:** precise resource/refund and cooldown contracts, queued windup, immediate recast and insufficient-energy rejection. These tests are explicitly named as legacy infrastructure, **not** per-character canon or launchable-game certification. Existing targeted hit/miss/defense tests remain.
- **Foreign global drops:** every character can apply the two tested foreign beams, which actually damage on-path blocks while leaving off-path blocks alone and charging no owned-slot energy/cooldown.
- **Lifetime boundaries:** temporary companions, fields and effects survive just before their deadline and are removed after it. An expired field must not deal an extra damage tick; escaped drops/bullets are removed. These are near-expiry fixtures, not a claim of a complete 12-second rally.
- **Hellzone:** all six orbs remain stationary and harmless during their real hold, then converge, disappear and deliver the exact six-hit total. An initial mutation run demonstrated that the previous tests did not catch bypassing this windup; this new test does.
- **13 browser technique cases:** actual owned HUD clicks, visible energy expenditure, visible numerical cooldown and disabled state, technique-specific pixels in the relevant arena region, and checkpoint resume. For six traveling weapons, the observed region excludes both the paddle cast ring and target explosion: hiding the projectile renderer cannot pass as visible travel. Seven damaging techniques also empty the right edge of a real rendered block HP bar, with exact target HP and unchanged distant-target HP checked in the checkpoint. The fixture supplies starting geometry/resources through the normal validated checkpoint UI; it does not pre-apply a technique or expose an engine-only cast hook.
- **Two offline JJK browser casts:** keyboard input, visible energy/cooldown/disabled HUD, real saved cast state and the actual single companion where applicable. These two cases are not claimed as pixel-level verification of every JJK effect.
- **Full visible cooldown lifecycle:** repeated immediate UI clicks during Kishibe's cooldown do not add casts or charge energy again; the timer decreases, disappears after the real seven seconds, the control becomes available and another cast succeeds. Forced Playwright clicks are used only for the repeated-click rejection step because its normal actionability check waits for `aria-disabled` to clear.
- **Browser resource rejection:** Power with 11 blood shows the 12-blood prerequisite in the HUD, no cooldown timer, unchanged visible energy and no projectile/cast after a real keyboard attempt.

### CI wiring (hosted run not yet executed)

`.github/workflows/gameplay.yml` runs the production build, unit tests, seven gameplay mutations, real Chromium UI tests and two visual mutations on pushes/PRs. Playwright forbids focused tests in CI, uses no automatic retries, and retains failure screenshots/traces. The workflow has been added locally; no claim is made that a hosted GitHub Actions run has executed before these changes are pushed.

### Actual defect fixed

The stronger local-pixel assertion failed for Cha Hae-In's first Sword Dance strike. The flow starts at the selected block; its first line therefore had identical endpoints, which Canvas renders invisibly with a butt cap. The renderer now draws a short local diagonal for coincident chain/slash endpoints. A detached browser mutation reverting that correction fails the actual-pixel assertion while damage and cast history still work. This is a real visual fix, not a test-only relaxation.

### Mutation scope and safety

Both mutation commands copy source/tests into a temporary directory and never modify the working tree's game source or production build. The browser command builds a detached app on an available separate port. Baselines must pass first; compile/import/server errors are not accepted as a successful mutation check.

The selected gameplay mutations disable energy spending, cooldowns, block damage, status expiry, projectile movement, projectile windup, or activation requirements. The browser mutations hide projectiles or restore the invisible local slash. **Nine detected representative regressions are not an exhaustive mutation score**, full state-space coverage, visual art approval or balance certification.

### Remaining scope

The broader roster project is still incomplete: the current target is **5–10 unique identities in each of nine franchises (45–90 total)**. Global data has 67 identities, 63 playable Breakout adapters and 177 moves; Death Note has no playable adapter yet, and the separate Anime Ball admission remains Gojo/Goku only. Portrait clearance/full-kit canon review, Windows installation, physical-controller checks, performance/soak testing and complete human playthroughs have not been verified by this pass. No deployment was performed.

The following historical sections retain the results and targets in effect when those runs were made; they do not supersede the current scope or test-quality qualifications above.

## Historical JJK content/gameplay pass (not deployed)

See [JJK-CONTENT-PASS.md](JJK-CONTENT-PASS.md) for exact implemented corrections, per-character source/portrait candidates and permission limitations. **Zero new identities or completed profiles.** Seven existing JJK identities now have continuity/owned-concept evidence; full-kit review stays pending and no portrait is cleared.

- `npm test`: **396/396 passing**, including ten new content/mechanics regressions (two-impact timing and cleanup, a one-use physical-contact Black Flash window/miss, single Totality/Rika companion, no automatic Garden sure-hit, no Mahito life-steal, directed Body Repel miss and contact-path bullet dispel).
- `npm run build`: passing, **37 modules / 26 precached files**.
- `npm run audit:catalog -- --built --write`: **zero structural errors, 0/315 complete**. Strict `check:global-completion` still exits **1**, expected.
- Linux Chromium production-browser suite: **15/15 passing (21.0 seconds)**, including offline reload, Yuji/Megumi selection, stable owned ability IDs, real keyboard casts, cooldowns and single-companion state saved in a real checkpoint. These do not certify a full match or every ability visually.
- Initial new browser cases sent serve and ability edges before the fixed-step loop consumed the first edge; the test now waits for serve consumption and asserts the cooldown before reading the checkpoint. Production input rules were not weakened.
- Anime Ball's independent admission gate, rigid-body sphere simulation and autonomous input rules are unchanged. Existing 13 browser regressions pass.
- No new external image files, no production redeploy and no installed-Windows disconnected QA. Passing browser/structural tests are not rights or canon certification.

## Previous main-hub database expansion validation (deployed baseline)

The nine-franchise content expansion is **not complete**. Tests certify structural/regression behavior, not per-character canon, legal permission or the 315–405 target.

- `npm test`: **386/386 passing** (377 regression tests + 9 new global database tests).
- `npm run build`: TypeScript and Vite production build pass; **36 modules**, **26 precached files**.
- `npm run audit:catalog -- --built --write`: **zero structural errors**; actual per-franchise report regenerated. **0/315 complete**, zero cleared portraits. File/hash/dimension/evidence/precache checks are implemented, but no approved portrait exists to certify in this run.
- `npm run check:global-completion`: **exit 1, expected**. The strict content acceptance gate remains red, not bypassed.
- Linux Chromium browser suite: **13/13 passing**. Includes the previous sphere/Breakout/offline regressions plus all nine global rows, research-only franchise filtering, no research play/image slots, offline dossier reload and no external image requests.
- One repeat run exposed a browser-test readiness race: canvas markup can be visible before lazy world/input creation finishes. The setup helper now waits for the input-installed `tabindex` marker before sending keys. The affected Breakout test passed five consecutive repetitions, followed by a full 13/13 pass. No gameplay rules were changed to accommodate the test.
- Desktop screenshots of the global table and filtered research view inspected. Research-only records remain textual, not generic portraits.
- User-requested production redeploy completed: commit `e8c40b79c79291464a57d080b8679c587054af43`, deployment `dpl_2b9HhKF4bpaK7y7bV9WraSem4vpJ`, **READY / PROMOTED**, production alias assigned with no error. Public homepage fetched successfully and confirmed the new “Legacy game prototypes” heading. Fresh redeploy gate: 386 unit tests, build/catalog audit, 13 local production-browser tests (20.1 seconds). See [deployment details](DEPLOYMENT.md); this is not a full remote browser run.
- Still not a Windows disconnected install, full-cast research, visual/canon certification or licensing approval.

## Prior spherical milestone baseline

- `npm test`: **377 tests, 377 pass, 0 fail** (2412.310229 ms).
- `npm run build`: **pass**; strict TypeScript, Vite, 32 modules, production offline precache (26 files, version `145d5b522202`).
- `npm run test:e2e`: **12 tests, 12 pass** (18.8 seconds).
- `git diff --check`: pass.
- `npm audit --omit=dev`: zero reported production dependency vulnerabilities at the time checked. Installation still reported six moderate development-tool dependency advisories; this is not a claim of a clean full dependency audit.
- Browser: Linux headless Chromium from `@sparticuz/chromium`, `--disable-gpu`; **not** Windows, a physical GPU benchmark, or subjective human playtesting.

Sandbox browser command (ephemeral executable/libraries are not checked in):

```sh
LD_LIBRARY_PATH=/tmp/nexus-browser-libs/lib BROWSER_PATH=/tmp/chromium npm run test:e2e
```

Logs: `.arena/sphere-tests.log` and `.arena/sphere-browser.log` (scratch output, not distributed product files).

## New sphere-mode simulation coverage

- READY countdown leaves positions fixed; starts AI vs AI even when an obsolete caller supplies manual-mode configuration.
- Identical seeded runs with and without manual movement/dodge/ability frames produce identical serialized simulation states.
- Gravity, floor bounce, contact-generated rotation, free-motion friction, circular-body invariants, and sphere/sphere momentum exchange and damage.
- All four AI difficulties: both balls cast, resources remain bounded, no combat-stat boost, no escape, no large position jumps, no stationary stall over five seconds in those seeded matches, and eventual K.O./time-limit completion.
- Both admitted identities on either side, including additional seeded runs.
- All eight equipped techniques: attraction force; repulsion force/damage; charged line-hit and locked-aim evasion; traveling Spirit Bomb contact damage; barrier/instinct damage prevention while contacts still resolve; Void interruption while bodies remain spherical.
- Owned moves only, cooldown/energy/invalid-slot rejection, no equipped teleport technique.
- Local identity-specific circular SVG assets exist; reference ownership and admission rows resolve. **Asset structure does not prove subjective recognizability or finished animation quality.**
- Cycle-free checkpoint serialization, velocity/rotation restoration, legacy-rally rejection, atomic malformed-checkpoint rejection, and physics-body/listener cleanup.
- Invalid/duplicate/unadmitted identities and invalid seeds cannot launch.

Removed tests that asserted the expressly rejected manual-parry/rally mechanics; they were replaced rather than retained as proof of the corrected game.

## Preserved unrelated coverage

- Legacy catalog ownership, identity uniqueness, seven global drop rarities and odds validation.
- Manual-input edge/hold/release/rebinding and independent-player infrastructure for applicable other games. These tests do not imply Anime Ball has manual controls.
- Shared manual-combat tests remain infrastructure regressions, not certification of another launchable game.
- Breakout physics, lives, ordinary/piercing brick contacts, procedural stages, bosses, global technique adapters, chain scoring/expiry, bounded explosions, serve gating, pointer rails and speed limits.
- Settings/records malformed-storage recovery and storage-denial handling.
- Fixed scheduler equal tick counts at 30/60/144 Hz: a scheduling invariant, **not** a measured 60 FPS guarantee.

## Production-build browser coverage

1. Launcher/favorites, legacy global roster filters and codex technique ownership.
2. Sphere selection, READY/countdown, both AI actors moving/casting, read-only HUD, ignored manual movement/combat and paused time.
3. Sphere checkpoint resume, restart and exit.
4. Results, exactly one saved result, checkpoint removal and clean rematch. **Injects a terminal actor state into a real checkpoint; not an unassisted full browser match.**
5. Preserved Breakout launch, manual paddle, owned barrier and checkpoint resume.
6. Conflict/valid rebinding, persisted bindings and exact-default restoration.
7. Fresh-context production precache; browser networking disabled; reload; both local sphere SVGs fetched successfully from cache; both lazy game modules launch without previous visits.
8. Mobile setup/navigation at 390×844 without document horizontal overflow (layout only).
9. Rarity weights and effects preference persist.
10. Real mouse paddle movement and click-to-serve.
11. Breakout ability-button focus survives HUD timer updates (sphere HUD deliberately has no active ability buttons).
12. Selecting Goku as your ball swaps the rival to Gojo without duplicate identities; mode-specific kit excludes Instant Transmission.

Every case collects uncaught page errors and expects none. Offline means browser-offline mode **after initial production caching**, not disconnected installation or packaged Windows first launch.

## Visual inspection

Captured and inspected selection/countdown/gameplay screenshots in Linux Chromium. The spherical Gojo/Goku textures load and rotate with the circular bodies; no humanoid sprite is used in the match. Inspection found ceiling rendering covering the HP subtitle and beam effects extending beyond the arena; corrected by rendering boundary-edge strips and clipping combat drawing to arena bounds. Selection was also corrected to allow swapping either of the two admitted identities.

Screenshots are observations of this two-identity milestone, not all-roster art/animation acceptance.

## Not complete / not verified

- Current scope is **5–10 unique identities per franchise across nine franchises, 45–90 total**; only Gojo and Goku are independently admitted to Anime Ball. Older larger targets below and in historical milestone documents are superseded.
- Full identity/continuity/ownership review; Death Note combat suitability; bespoke recognizable art/animations and move-specific VFX for that roster.
- Further authored arenas and long human balance/playthrough sessions.
- Sustained 60 FPS, memory soak, minimum-spec GPU/CPU behavior, physical gamepads/keyboard rollover.
- Remaining thirteen distinct games, broader local competitive/co-op modes outside autonomous Anime Ball.
- Phaser 3/Tauri integration, Windows packaging, installed launch with Ethernet/Wi-Fi disconnected, signing or distribution.
- Full remote gameplay end-to-end testing is not performed. The new milestone was subsequently deployed READY/PROMOTED, and its public home page was fetched and confirmed; see [deployment evidence](DEPLOYMENT.md).

Do not call this the complete requested game, completed roster, Windows-certified release, or final 15-game collection.
