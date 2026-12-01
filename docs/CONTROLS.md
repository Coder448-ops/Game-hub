# Rebuild controls

Supersedes all controls for the retired generic-fighter build.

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

A homing ball targets the fighter marked by a red ring. Inside 130 arena units the ring turns blue. **Double-tap to dodge or successfully activate an owned technique while the ball is in that ring** to return it. Each return increases ball speed. Barrier, reflection and instinct techniques can also protect against the ball while active. An unreturned ball damages its target and resets the serve; fighter techniques can also damage opponents. Last surviving team wins, or the three-minute health-ratio tiebreak determines the winner.

The return is a universal game rule, not a fabricated canon technique or extra ability slot. An evasive dodge has a 1.6-second cooldown; a successful ball return reduces the remaining recovery to 0.6 seconds (0.35 for a perfect return), so a sustained rally is possible. Returning within 65 units awards perfect timing and +8 energy. Automatic defensive returns do not earn that perfect bonus. Character-technique damage in Anime Ball is 40% of the base combat value to keep the ball central, equally for bots and humans. An activation rejected for cooldown, energy or channeling does not return the ball.

## Anime Breakout

A/D (or your rebound horizontal movement keys) controls the paddle. Press ability 1 to serve. Active owned slots use the same bindings and resource rules; falling crystals automatically apply techniques from the **entire global database**, regardless of chosen identity. Clear all bricks and the guardian, if present, to advance. Lose all lives to end the run. Every third stage adds a guardian. Settings → Breakout global drop odds changes relative rarity weights for new runs. Values must be finite and nonnegative, with at least one positive weight. Resumed runs retain their stored weights. Mouse or touch also positions the paddle; click/tap serves without casting an ability. Keyboard movement takes priority over a previously moved pointer. Bricks broken within four seconds chain into score multipliers, up to 5×. Amber explosive bricks damage adjacent bricks; armored top rows take extra hits. Boss shots have a warning corridor.

## Controller and browser limitations

Standard gamepad left stick moves. A/X/Y/B/LB/RB/LT/RT correspond to slots 1–8. Controllers are assigned by connected-pad order; physical-device behavior and mixed keyboard/controller assignments still require QA. This is not a claim of four-player support.

The app prevents browser shortcuts where it can. OS shortcuts such as Alt+Tab cannot be blocked; keyboard rollover can prevent some simultaneous chords. Window blur and controller disconnection pause a running match. Hardware acceptance is pending.

## Saves

Small settings, favorites, recent games and records use localStorage. Full checkpoints use IndexedDB every five seconds and on pause/exit; resume from game setup. Completed matches clear their checkpoint. Settings exports small records as JSON; **import and full checkpoint export are not implemented**. Browser storage can be denied, evicted or cleared. Browser and desktop profiles do not share saves.
