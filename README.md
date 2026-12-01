# NEXUS — Crossover Arcade rebuild

**Work in progress, not the requested finished 15-game collection.** The rejected generic-fighter implementation has been retired. Its screenshots, test counts, and feature claims do not certify this rebuild.

## Main hub global database expansion

The required shared roster is now specified as **nine franchises × 35–45 unique verified characters (315–405 total)**, including Death Note, Chainsaw Man, Re:Zero and Solo Leveling. [Full scope and image/ability gates](docs/GLOBAL-DATABASE.md) · [Actual per-franchise completion report](docs/GLOBAL-ROSTER-REPORT.md).

**Not complete:** 70 central records (50 legacy game adapters + 20 research-only dossiers), zero portraits cleared under the new requirements, zero fully complete profiles. Official image discovery is not redistribution permission; no uncleared official candidates were downloaded. Existing vectors/fan art do not count. New dossiers are text-only research, not selectable fighters or placeholder portraits. The independent Anime Ball gameplay/roster requirements are unchanged.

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
- **Anime Ball physics milestone:** choose Gojo or Goku as a spherical character, press READY, and watch both balls act autonomously after a three-second countdown. Matter.js gravity, friction, momentum, rotation, bounce, collisions, bounded walls/ramps/platforms and eight owned techniques. No manual movement/combat after READY. **Only two identities admitted; the requested 210–270 roster is not complete.**
- **Anime Breakout development slice:** paddle/brick physics, infinite procedural stages, guardian bosses every third stage, seven-rarity global technique drops independent of the chosen character, plus the character's owned active slots.
- Pause, restart, results, rematch, exit, synthesized audio, localStorage preferences/records, and IndexedDB checkpoints every five seconds and on pause/exit.
- Four fair AI decision profiles; both sides use the same health/resource/cooldown rules. AI difficulty does not add hidden combat-stat advantages.
- Fixed 60 Hz simulation, a dedicated sphere-only renderer, local circular Gojo/Goku artwork, and locked-aim charge telegraphs. The old humanoid/rally system has been replaced, not tuned.
- Breakout four-second destruction chains and up-to-5× score multipliers, explosive/armored bricks, boss-shot warnings, stage progress, mouse/touch paddle control and user-configurable global rarity weights in Settings.
- Two original fan-art sprite sets (Gojo/Goku); other characters currently use labeled stylized vector art. They are not finished bespoke character art.

The legacy global catalog contains **50 authored identities and 153 techniques**; these are not 50 admitted spherical characters. Only seven selected profiles have undergone names/ownership reference review. Game-balance adaptations, generated source links, structural validation, and state-change tests are **not full canon verification**.

## Still required

- **35–45 unique identities EACH from Jujutsu Kaisen, Death Note, Naruto, Dragon Ball, Demon Slayer and One Piece (210–270 total).** The current two-identity sphere admission gate is a milestone, not a smaller replacement scope. Death Note combat suitability remains under research; no fabricated powers or alias inflation.
- Remaining 13 distinct games; co-op and expanded local-multiplayer scope outside autonomous Anime Ball.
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

[Sphere milestone and roster gate](docs/SPHERICAL-BALL.md) · [Controls](docs/CONTROLS.md) · [Acceptance ledger](docs/REBUILD.md) · [Asset provenance](docs/ASSETS.md) · [Windows checklist](docs/WINDOWS.md)

No accounts, online gameplay, cloud saves, remote fonts, or gameplay APIs. Optional editorial reference links open external pages only when explicitly clicked. This is an unofficial fan project, not an endorsed or licensed franchise crossover. Code licensing does not grant rights to third-party characters or trademarks.
