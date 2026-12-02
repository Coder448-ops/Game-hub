# Anime Ball rework — test report

## Scope and environment

This report covers the new multi-ball physics collection, not tests from the deleted game hub. Development and local browser testing run on Linux x86_64, Node 22, Chromium through Playwright. This environment is not the requested i5-12500H / RTX 3050 Windows laptop.

The starting checkout was already a standalone two-ball application. No other 14 games, shared character collection, hub navigation, or shared save infrastructure existed in this checkout. Those cannot be certified as preserved or functional. No attempt was made to reconstruct unrelated games or overwrite historical commits.

## Current executed checks

- Strict TypeScript + production Vite build + offline precache: PASS.
- Unit/integration suite: **39 passing tests**.
- Real production-preview browser suite: **16 passing tests**, including all five modes and 390px touch input. Browser errors are collected and fail tests.
- Desktop Windows: packaging and real packaged-EXE launch test added to Windows CI. **Pending execution**, not yet claimed as passed.
- Target-laptop 60 FPS: **not measured**. No target-hardware guarantee is claimed.

## Behavior exercised

Physics tests cover independently configured directions/speeds, equal and unequal mass momentum transfer, analytic restitution response, glancing collision momentum/energy, friction/spin exchange without energy creation, separating overlaps, coincident centers, all four walls, corners, sleeping/waking, velocity limits, pause/resume, render cadence independence (30/60/144 Hz), interpolation bounds and bounded background catch-up.

Four five-minute eight-body soaks cover balanced, ideal, high-bounce and slow presets, including 18–48px radii, 0.4–5 density and up to 650px/s initial speed. Tests check finite positions/velocities, wall containment, bounded overlaps, non-increasing total translational + rotational kinetic energy and fixed-size event storage.

Configuration tests cover all supported counts, 700 randomized valid layouts, invalid/corrupt imports, overlap rejection, per-skin distinct materials, optional storage and independent sound/display preferences.

Mode tests cover indefinite Free Simulation and Sandbox with manual ending; exact timer completion; boundary-only elimination and draws; three independent tournament trials, distance scoring, original configuration isolation; and exact deterministic tournament replay.

Browser tests exercise navigation between six dedicated screens; six local illustrated skins and per-slot choices; mouse/touch positions and launch direction; eight-body motion with visible contact/wall counters; setup lock after launch; no manual steering; frozen paused canvas/time; restart; all five modes; results, replay and final positions; four visual themes; physical settings; configuration save/load/import/export; results export; independent volumes and mute/display preferences; accessible guide; focus-loss pause; denied storage; offline reload; 390px overflow-free layout.

## Visual inspection and defects fixed

Production screenshots inspected for main menu, arena setup and 390px layout. The rework uses original illustrated spherical designs, a violet/blue framed square court, material-specific rotation, bounded particles and optional trails/shake.

The first browser pass found a 10px horizontal header overflow at 390px. Header sizing/gaps were corrected; the full browser suite then passed, including real touch setup and timed results.

## Remaining limits

- This is a discrete circle solver with bounded position correction, not continuous-time rigid-body simulation. The supported size/speed bounds prevent crossing a full circle in a step. Dense contacts use six position-only iterations.
- 60 FPS is a design target, not a fabricated benchmark. The in-game cadence readout reports recent actual frame intervals and labels them as observations.
- Synthesized sound events are exercised in browser without exceptions; subjective audio quality and output-device volume require listening on the target device.
- Original SVG artwork is not official franchise artwork. No Roblox assets, code or branding are shipped.
- Windows launch and packaging results must be updated from actual Windows CI evidence, not inferred from web tests.
