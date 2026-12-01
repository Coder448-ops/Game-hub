# NEXUS — Crossover Arcade rebuild

**Work in progress, not the requested finished 15-game collection.** The rejected generic-fighter implementation has been retired. Its screenshots, test counts, and feature claims do not certify this rebuild.

## Run

Node.js 22.12+ and npm:

```sh
npm ci
npm run dev
```

The server binds to `0.0.0.0` and accepts sandbox preview hosts. Production/offline testing:

```sh
npm run build
npm run preview
```

Open the production site once, wait for service-worker activation, then disconnect and reload. Assets, lazy-loaded game modules, fonts, and databases are precached. Development mode does not install an offline cache. Do not double-click the source HTML file.

## Available now

- A rebuilt launcher, searchable 50-character roster, searchable 153-technique codex, character selection, pre-match controls, settings/rebinding, favorites, recents, and local records.
- **Anime Ball development slice:** character-owned techniques plus a homing-ball rally. A successful technique activation or direction double-tap dodge inside the target ring returns the ball and increases its speed. Unreturned balls damage their target. Bot, local 1v1, multiple enemy bots, and bot-v-bot modes.
- **Anime Breakout development slice:** paddle/brick physics, infinite procedural stages, guardian bosses every third stage, seven-rarity global technique drops independent of the chosen character, plus the character's owned active slots.
- Pause, restart, results, rematch, exit, synthesized audio, localStorage preferences/records, and IndexedDB checkpoints every five seconds and on pause/exit.
- Four AI decision profiles with shared player/bot health, energy, cooldown and ability ownership rules. Anime Ball bots now manage approaching-ball timing rather than treating the ball as a normal projectile.
- Fixed 60 Hz simulation, perfect-return rewards and recovery, rally statistics, richer trails/sparks, optional camera impacts and distinct synthesized sound cues.
- Breakout four-second destruction chains and up-to-5× score multipliers, explosive/armored bricks, boss-shot warnings, stage progress, mouse/touch paddle control and user-configurable global rarity weights in Settings.
- Two original fan-art sprite sets (Gojo/Goku); other characters currently use labeled stylized vector art. They are not finished bespoke character art.

The catalog contains **50 authored identities and 153 techniques**. Only seven selected profiles have undergone names/ownership reference review. Game-balance adaptations, generated source links, structural validation, and state-change tests are **not full canon verification**.

## Still required

- Remaining 13 distinct games; co-op and expanded local-multiplayer scope.
- Full source/ownership/mechanics review and recognizable bespoke art/animations for the full roster.
- Richer individual move behavior and VFX; manual balance and sustained playtesting.
- Requested Phaser 3 architecture integration (current simulations/rendering use TypeScript and Canvas 2D).
- Deeper authored stage variety and long-run balancing beyond the current arcade systems.
- Physical-controller, keyboard-rollover and performance testing.
- Windows installer creation, installed-app QA and **disconnected Windows first-launch acceptance**. Retained Electron packaging infrastructure is not a tested release; Tauri is not integrated.

Unfinished titles appear only in the rebuild ledger, not as fake launchable cards.

## Validation

```sh
npm test            # node/tsx unit and simulation tests
npm run build       # strict TypeScript, Vite, production offline precache
npm run test:e2e    # Playwright Chromium; install browser/dependencies first
```

Latest results and limitations: [docs/TESTING.md](docs/TESTING.md).

Architecture: `src/database`, `src/input`, `src/engine`, `src/games`, `src/platform`, `src/ui`. Game simulations and renderers load on demand; session teardown removes frame loops and input listeners. The launcher UI is currently in `src/main.ts` and needs further modularization.

[Controls](docs/CONTROLS.md) · [Acceptance ledger](docs/REBUILD.md) · [Asset provenance](docs/ASSETS.md) · [Windows checklist](docs/WINDOWS.md)

No accounts, online gameplay, cloud saves, remote fonts, or gameplay APIs. Optional editorial reference links open external pages only when explicitly clicked. This is an unofficial fan project, not an endorsed or licensed franchise crossover. Code licensing does not grant rights to third-party characters or trademarks.
