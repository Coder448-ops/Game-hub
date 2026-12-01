# Rebuild controls

Anime Ball is autonomous: select two spherical identities, review the battle and press READY. After the three-second countdown **neither ball accepts movement or combat input**. Esc pauses/resumes. AI status slots are read-only.

The following manual defaults apply to Breakout where relevant and to future manually controlled games, **not to Anime Ball**.

| Action | Player 1 | Player 2 |
|---|---|---|
| Move | W A S D | Arrow keys |
| Ability 1 | 1 | Shift |
| Ability 2 | 2 | Ctrl |
| Ability 3 | 3 | Alt |
| Ability 4 | 4 | . (period) |
| Ability 5 | E | , (comma) |
| Ability 6 | Q | Enter |
| Ability 7 | R | L |
| Ability 8 | Z | No eighth keyboard slot |
| Dodge | Double-tap a movement direction | Double-tap a movement direction |
| Pause/resume | Esc | Esc |

Right/left modifier aliases normalize to the same slot. Keys activate on an edge, not continuously while held. Only actual owned slots are active; absent slots remain inert. Cooldowns, energy, stun, channeling and technique prerequisites apply. Read the codex and selection panel for the selected character's moves.

Settings allows explicit rebinding, rejects cross-player conflicts and reserved keys, and restores these exact defaults. The pre-match controls screen reflects saved bindings.

## Anime Ball

Both balls roll/rotate/bounce using rigid-body physics and autonomous decisions. Four difficulties change AI behavior only. Matches end on K.O. or at 120 battle seconds (health-percentage tiebreak). No local manual-versus-bot or two-manual-player mode is offered here. See [the sphere milestone and roster limitations](SPHERICAL-BALL.md).

## Anime Breakout

A/D (or your rebound horizontal movement keys) controls the paddle. Press ability 1 to serve. Active owned slots use the same bindings and resource rules; falling crystals automatically apply techniques from the **entire global database**, regardless of chosen identity. Clear all bricks and the guardian, if present, to advance. Lose all lives to end the run. Every third stage adds a guardian. Settings → Breakout global drop odds changes relative rarity weights for new runs. Values must be finite and nonnegative, with at least one positive weight. Resumed runs retain their stored weights. Mouse or touch also positions the paddle; click/tap serves without casting an ability. Keyboard movement takes priority over a previously moved pointer. Bricks broken within four seconds chain into score multipliers, up to 5×. Amber explosive bricks damage adjacent bricks; armored top rows take extra hits. Boss shots have a warning corridor.

## Controller and browser limitations

For manually controlled modes only: standard gamepad left stick moves. A/X/Y/B/LB/RB/LT/RT correspond to slots 1–8. Controllers are assigned by connected-pad order; physical-device behavior and mixed keyboard/controller assignments still require QA. This is not a claim of four-player support.

The app prevents browser shortcuts where it can. OS shortcuts such as Alt+Tab cannot be blocked; keyboard rollover can prevent some simultaneous chords. Window blur and controller disconnection pause a running match. Hardware acceptance is pending.

## Saves

Small settings, favorites, recent games and records use localStorage. Full checkpoints use IndexedDB every five seconds and on pause/exit; resume from game setup. Completed matches clear their checkpoint. New sphere checkpoints are validated separately and include rigid-body position/velocity/rotation; incompatible old rally checkpoints are not offered for Anime Ball. Settings exports small records as JSON; **import and full checkpoint export are not implemented**. Browser storage can be denied, evicted or cleared. Browser and desktop profiles do not share saves.
