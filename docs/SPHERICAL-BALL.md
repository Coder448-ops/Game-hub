# Anime Ball: autonomous sphere milestone

Status: **partial implementation, not acceptance of the complete request** (2026-12-01).

## Replaced, not retuned

The former humanoid/homing-ball rally implementation is no longer used by Anime Ball. Its manual movement, parries, perfect-return statistics, local-control modes and ball-aware fighter brain were removed from that game's integration. Shared manual-input/combat infrastructure remains for unrelated future games; it does not render or control this mode.

Current flow: choose your ball and rival, select one of four AI decision difficulties, review the adaptation notes, press **READY**, watch a three-second countdown. Both balls then act autonomously. Keyboard, pointer, controller and HUD combat inputs cannot steer or cast for either ball. Esc and the Pause button still pause the match.

## Physics

- Matter.js 0.20, bundled locally; no runtime network dependency.
- Two circular rigid bodies (radius 34), gravitational acceleration, contact friction, air drag, restitution, angular velocity and inertia.
- AI movement uses motor forces and torque. Hops and repulsion use forces; no gameplay position teleports. Position setters exist only for checkpoint restoration, not normal updates.
- Closed floor, ceiling and side walls, ramps, a center platform, and ice/rubber platforms. Two physics substeps per fixed 60 Hz tick, bounded speed/angular speed, sleeping disabled.
- Contact impulses damage both sides under the same rules; impact cooldown prevents repeated resting-contact damage.
- Ends on K.O. or after 120 battle seconds, using remaining health percentage as the time-limit tiebreak. Countdown time does not count toward that limit.
- Four difficulties change decision reaction, opportunity selection and evasion probability, not character HP/damage/cooldown statistics.

These rules are arcade adaptations, not a simulation of canonical power scaling. Automated bounds/rotation tests are not sustained-FPS certification or human assessment of game feel.

## Admitted identity gate

The new mode currently admits **two** identities. This is a deliberately limited, visibly labeled physics milestone. It does **not** reduce or fulfill the requested final scope.

| Franchise | Required unique identities | Admitted spherical identities |
|---|---:|---:|
| Jujutsu Kaisen | 35–45 | 1 (Satoru Gojo) |
| Death Note | 35–45 | 0 |
| Naruto | 35–45 | 0 |
| Dragon Ball | 35–45 | 1 (Goku) |
| Demon Slayer | 35–45 | 0 |
| One Piece | 35–45 | 0 |
| **Total** | **210–270** | **2** |

`src/database/ballRoster.ts` is the admission database, separate from the engine. It links existing character metadata to a local spherical illustration, an explicit list of owned, equipped technique IDs, and adaptation notes. Adding an identity using supported physical effects does not require adding character names to the engine. New effect semantics still require implementation and tests.

The existing 50-profile / 153-technique legacy global catalog remains for Breakout and the codex. **Those 50 profiles are not counted as completed spherical characters.** Most still need reference, mechanical and art review.

### Equipped implementations

- **Gojo:** Blue creates a timed attraction field and applies force; Red applies a local repulsive force and damage; Hollow Purple is a windup/locked-aim line attack; Infinity temporarily blocks damage without removing physical collision; Unlimited Void temporarily interrupts the rival's decisions/motor but leaves gravity and momentum active.
- **Goku:** Kamehameha is a windup/locked-aim line attack; Spirit Bomb is a charged traveling energy projectile with contact detection; Ultra Instinct temporarily avoids damage without changing sphere geometry or teleporting it.
- Goku's Instant Transmission remains in the global catalog but is **not equipped in the sphere mode**. No mislabeled dash or unexplained position jump substitutes for it.
- Locked aim and a visible charge guide allow physical evasion rather than silently retargeting a beam on its release frame.

Gojo/Goku have separately authored local SVG designs: circular face/hair/collar-color textures, clipped to the sphere, rotated with body angle, with spherical shading. There are no locomotion limbs. Human recognizability/art-quality acceptance and richer individual animation are still pending; tests do not prove those subjective requirements.

## Research and expansion gate

For each additional identity: verify unique identity/continuity and franchise, reference actual owned techniques or documented skills, define a truthful physics adaptation, author recognizable spherical art, test every equipped move and both AI sides, and then admit the row. Do not count aliases, age states, transformations or duplicate continuities to inflate totals. A source URL alone is not a completed review.

Initial cast-research entry points (not evidence that every profile has been reviewed):

- https://jujutsu-kaisen.fandom.com/wiki/List_of_Characters
- https://deathnote.fandom.com/wiki/Part_I
- https://en.wikipedia.org/wiki/List_of_Death_Note_characters
- https://naruto.fandom.com/wiki/Category:Characters
- https://naruto-official.com/en/news/01_1652 (Rock Lee: official retrospective)
- https://kimetsu-no-yaiba.fandom.com/wiki/Characters
- https://onepiece.fandom.com/wiki/List_of_Canon_Characters
- https://dragonball.fandom.com/wiki/List_of_techniques_used_by_Goku
- https://us.oricon-group.com/news/2821/ (Gojo techniques)

Death Note's count is an unresolved suitability/research gate: named cast membership does not establish notebook ownership, supernatural abilities, or a suitable unique combat kit. Investigation, tactics and mundane equipment must not be presented as invented magical attacks. No claim has been established that 35 suitable kits exist—or that the target is impossible. Report the verified outcome rather than filling the gap with fabrication.

## Saves, regressions and remaining work

- Explicit cycle-free sphere checkpoints preserve positions, velocity, rotation, resources, cooldowns, active projectiles/fields and decision state. Restoration validates all actors/collections before mutating live bodies, and does not assign saved objects onto the physics engine.
- Old rally checkpoints are not offered for this mode; there is no false migration between incompatible mechanics. Breakout's existing checkpoint path is unchanged.
- Pause/restart/results/rematch/exit and offline precache are wired to the new mode. Session disposal removes the physics collision listener, bodies, engine pairs and frame/input handlers.
- Remaining: 208–268 more admitted identities, canon review, per-identity art/animation/VFX quality, more authored arenas, sustained performance/hardware/Windows testing, Phaser integration, and the other thirteen distinct games.
- Published explicitly to production at the user’s request: commit `c23fae4`, deployment `dpl_DCbgEcLFVJF1ckttKiZpvD3ajDGi`, confirmed READY/PROMOTED. See [deployment evidence](DEPLOYMENT.md). Publication is not acceptance of the unfinished roster or collection.
