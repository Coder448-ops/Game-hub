# Replacement verification

Validation applies only to the physics-only replacement, not to tests from the deleted hub.

## Automated checks

`npm test`: 22 tests covering launch lock/frozen ready state, equal-mass head-on and glancing impacts, energy/momentum conservation, separating overlaps, coincident-center recovery, all four wall reflections, default real contact, six five-minute simulations, bounded visual history, pause/resume, identical results at 30/60/144 Hz, playback scaling/bounded catch-up, invalid aim input and optional/corrupt preference storage.

`npm run build`: strict TypeScript validation and a fresh Vite production bundle with generated offline precache.

`npm run test:e2e`: real Chromium against the production build. Checks visible local ball artwork, only one game, canvas ball displacement, real contact telemetry, conserved energy readout, exactly frozen pause canvas/time, reset positions, skin/angle persistence, duplicate-skin prevention, launch locks, pointer aim, absence of mid-run steering, playback selection/time advancement, focus-loss pause, offline reload and motion, denied storage, accessible modal pause/dismiss, and a 390px layout without horizontal overflow.

## Visual inspection

Full-page production-preview screenshots inspected at 1440px desktop and 390px portrait. Square court, both ball skins, aim guides, four selectable skins, setup controls, transport and telemetry render correctly. Mobile stacks the setup, arena/launch controls and compact telemetry. Screenshots are inspection artifacts, not assertions or committed production assets.

## Defects caught during validation

- Offline static resources had a cache `Vary: Origin` mismatch under Vite's production preview. Static precache lookup now ignores Vary after same-origin filtering; offline browser reload and subsequent collisions pass.
- A one-shot movement assertion sampled after a ball had already bounced back toward its starting point. It now polls actual canvas-derived ball coordinates for displacement rather than assuming a fixed outcome at an arbitrary elapsed time.

## Limits

No claim of pixel-perfect Roblox reproduction, official anime assets, multiplayer, scientific continuous collision detection, cross-browser/device certification, or real-world performance benchmarking. Browser tests use Chromium. The fixed-step circle model is bounded and energy-conserving in the tested cases; it is not a rigid-body physics engine with friction/spin torque.
