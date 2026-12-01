# Rebuild acceptance ledger — 2026-12-01

The previous implementation is superseded. Its earlier QA results do not certify the new build.

## Audit
- Four invented fighters instead of the requested anime roster.
- Generic attack / radial special / radial ultimate reused across fighters.
- No central source-referenced ability ownership database.
- Old key bindings conflict with the mandatory defaults.
- Breakout used six invented generic drop labels and only four rarities.
- Several game cards represented ruleset variations rather than sufficiently independent games.
- Windows packaging configuration was not a tested Windows deliverable.

## Current acceptance gate
Rebuild the data, exact input, simulation and tests from a clean source tree. Complete a vertical slice with Anime Ball and Anime Breakout before enabling the other thirteen titles. Keep reference review, art readiness, automated coverage, hardware QA and Windows verification separate. Never convert structural validation into a claim of canon verification.

## Current implementation gate (2026-12-01)

- New source tree: database, independent input, combat/bot simulation, Anime Ball rally subclass, Breakout simulation, Canvas renderers, session lifecycle, launcher, selection, controls, settings and local persistence.
- 50 authored identities / **153 techniques** (the earlier 152 count was incorrect; catalog introspection confirms 153).
- Seven selected-profile reference reviews, not all-roster canon certification.
- Two exposed development slices, not two fully accepted finished games. The remaining thirteen are roadmap entries only.
- Gojo/Goku original fan portraits/sprites inspected in browser. Other 48 use explicitly labeled vector art; final visual acceptance pending.
- Production build and initial 8-browser-test pass executed. See TESTING.md for exact scope and the deterministic results-test fixture.
- Fixed absent-status brick bounce and added an actual homing-ball return/rally loop instead of labeling generic combat Anime Ball.
- Phaser 3, broader co-op/local multiplayer, all-roster bespoke art/mechanics audit, and Windows disconnected acceptance remain open.

## Next controlled gates

1. Review all authored character/ability ownership references and correct identity-specific mechanics rather than relying on state-change tests.
2. Expand individual artwork/animations and manually playtest/balance Anime Ball and Breakout; improve launcher module boundaries.
3. Integrate requested Phaser runtime architecture with lifecycle and offline regression tests.
4. Extend full save/checkpoint validation/migration; configurable seven-tier drop weights are now implemented and tested in Settings.
5. Implement each remaining game as a genuinely distinct loop, with game-specific acceptance tests before exposing a card.
6. Validate expanded local competitive/co-op and physical input hardware.
7. Package on Windows and run clean installed first launch with the network disconnected; only then discuss release readiness.

## Gameplay refinement pass
- Fixed-step simulation, ball-aware bot decisions, perfect timing/recovery, return statistics, overlap-return lock.
- Breakout combo scoring, explosive/armored bricks, boss telegraphs, pointer controls and configurable global odds.
- Persistent HUD controls rather than rebuilding focused buttons; improved label readability, effects preference and local audio cues.
- Current automated gate: 365 unit/simulation tests and 11 production-browser tests. Deployment is tracked separately; it does not turn this into a complete 15-game release.
