import { BotBrain, profiles } from '../engine/BotBrain';
import type { CombatWorld } from '../engine/CombatWorld';
import type { Fighter } from '../engine/types';
import type { AnimeBallWorld } from './AnimeBallWorld';
import { distance, unit } from '../engine/math';
import { rosterFor } from '../database/catalog';
/** Ball-aware decisions, not stat buffs: same dodge, owned moves, stun and cooldown rules. */
export class AnimeBallBrain extends BotBrain {
  private ballReaction = 0;
  override decide(dt: number, actor: Fighter, world: CombatWorld) {
    const frame = super.decide(dt, actor, world),
      w = world as AnimeBallWorld,
      b = w.rally;
    this.ballReaction -= dt;
    if (!b || b.wait > 0 || b.target !== actor.id) return frame;
    const d = distance(actor, b),
      arrival = d / b.speed,
      p = profiles[this.difficulty];
    // Do not spend the only dodge outside its actual return window.
    if (d > 130) frame.dodge = null;
    if (arrival < 0.85) {
      frame.slots.fill(false);
      if (d > 130) return frame;
    }
    if (d > 130 || this.ballReaction > 0) return frame;
    this.ballReaction = p.reaction;
    frame.dodge = null;
    if (world.random() > p.accuracy) return frame;
    if (!(actor.statuses.dodgeCd > 0) && actor.casting <= 0) {
      const tangent = unit(-(b.y - actor.y), b.x - actor.x);
      frame.dodge = { x: tangent.x || 1, y: tangent.y };
    } else if (actor.casting <= 0) {
      const slot = rosterFor(actor.character).findIndex(
        (a, i) => actor.cooldowns[i] <= 0 && actor.energy >= a.cost && world.canUse(actor, a),
      );
      if (slot >= 0) frame.slots[slot] = true;
    }
    return frame;
  }
}
