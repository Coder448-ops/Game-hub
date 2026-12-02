# Anime Ball — The Physics Collection

A standalone anime-inspired physics laboratory: 2–8 original illustrated spheres, material-dependent motion, a square neon court, five modes, replay and physical statistics. No health, attacks, abilities, fighting AI or combat outcome systems.

## Play

1. **Collection**: select a ball slot, then one of six original skins/materials.
2. **The lab**: choose count, mode, duration, theme and preset. Drag spheres to place them (or enter X/Y). Switch to **Aim launch** to drag directions. Set speed per ball. Overlaps/out-of-bounds configurations block Start.
3. **Physics settings**: tune radius, density, restitution, surface friction, initial spin and global linear/angular drag/floor friction. Mass is derived from radius and density.
4. **Start simulation**: setup locks; physics controls all motion. Pause/resume, change playback speed, restart or end for results. Switching tabs pauses automatically.
5. **Results**: see duration, wall/ball collision counts, peak closing speed, distance and all final positions. Replay re-simulates the exact original setup. Save/load locally or import/export configuration JSON.

Space pauses/resumes and R restarts when the canvas/page is focused; Escape pauses. Standard input/button keyboard behavior is preserved. Motion effects respect reduced-motion preferences. Independent collision/event and interface volumes, mute, trails and shake settings persist locally when storage is available.

### Modes

- **Free simulation**: unlimited observation; drag/friction can eventually bring balls to rest. End manually.
- **Last ball standing**: an explicitly marked safe square shrinks. Crossing its line eliminates a sphere; simultaneous exits can draw. No contact damage.
- **Time challenge**: fixed duration, then physical statistics.
- **Tournament**: three independent timed trials; launch directions rotate +47° each trial. Longest travel distance earns a point; ties share points. Results show trial records and standings.
- **Sandbox**: open-ended observation with fully editable materials and motion settings. Material controls are also available for the other modes.

## Develop and test

Node 22:

```sh
npm ci --ignore-scripts
npm run dev
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
npm run format:check
# With the production preview running on 4190:
npm run measure:browser
```

Vite binds to `0.0.0.0` and accepts Arena preview hosts. There is no backend, external runtime API, account or matchmaking service. Art, fonts and sound synthesis are local. The production service worker supports offline reload after a complete first visit. `BROWSER_PATH` optionally specifies a preinstalled Chromium executable.

### Windows application

```powershell
npm ci
npm run package:windows
npm run test:windows
```

The unsigned portable application is emitted to `release/AnimeBall-win32-x64/AnimeBall.exe`. Keep its whole directory together; it is not a single-file installer. Packaging downloads the pinned Electron runtime. `npm run desktop` runs the app locally using Electron after its install script downloads the platform runtime. The Electron window is sandboxed, with Node integration disabled, external navigation/popups denied and no remote content.

CI validates the web build on Ubuntu and packages/launches the actual Windows EXE on a Windows runner. The Windows test captures gameplay/results screenshots and an environment report. GitHub Actions uploads launch evidence and the portable Windows directory. This is not certification on a particular GPU/laptop; see [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for actual results and limits.

## Architecture

- `src/config.ts`: schema, supported ranges, presets, layouts and validated configuration persistence.
- `src/physics.ts`: fixed 120Hz equal/unequal-mass circles, restitution, tangential impulses/spin, floor friction/drag, sleep/wake, velocity bounds, overlap repair, interpolated previous transforms and a 64-event ring.
- `src/session.ts`: mode lifecycle, safe-zone elimination, three independent trials, physical result snapshots and deterministic replay.
- `src/renderer.ts`: cached arena floors, illustrated rotating materials, interpolated transforms, fixed-capacity trails and 160 pooled particles; optional reduced-motion-safe shake.
- `src/main.ts`: six navigable screens, validation, pointer/keyboard transport and JSON import/export. Delegated listeners avoid accumulation across screen changes.
- `src/audio.ts`: original lightweight WebAudio event synthesis; nodes disconnect on completion and the audio context closes on page exit.
- `electron/main.cjs`: local packaged desktop shell.

Collision detection is all-pairs: at the supported maximum of eight balls, only 28 candidate pairs per step. The solver is discrete with bounded correction, not a general scientific engine. Catch-up is capped after long frames. Themes are rendering-only.

## Integration scope

The starting branch already contained only the earlier standalone two-ball rebuild. No other 14 games or shared hub systems were present. This change does not claim to preserve/test absent games and does not restore unrelated historical code. Existing optional browser preference data is not deleted; the preceding physics-only sound/trail preferences are migrated when no newer settings exist.

## Original assets and reference

Six hand-authored original anime-inspired SVGs: Violet Oracle, Ember Runner, Jade Ronin, Solar Wyrm, Coral Voyager and Midnight Echo. They are not official character art. No Roblox code/assets, branded character art or external gameplay images are shipped. Self-hosted font licenses are in `public/licenses`.

The square arena / set-and-watch format references Ball VS Ball. The implementation and art are original; see [docs/reference.md](docs/reference.md). Code is MIT licensed.
