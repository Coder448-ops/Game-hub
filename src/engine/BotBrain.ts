import { characterById, rosterFor } from '../database/catalog';
import { emptyFrame, type InputFrame } from '../input/InputState';
import { distance, unit } from './math';
import type { CombatWorld } from './CombatWorld';
import type { Difficulty, Fighter } from './types';
export const profiles: Record<Difficulty, { reaction: number; accuracy: number; dodge: number }> = {
  Easy: { reaction: 0.65, accuracy: 0.48, dodge: 0.08 },
  Normal: { reaction: 0.32, accuracy: 0.75, dodge: 0.35 },
  Hard: { reaction: 0.16, accuracy: 0.9, dodge: 0.7 },
  Expert: { reaction: 0.09, accuracy: 0.98, dodge: 0.94 },
};
export class BotBrain {
  private timer = 0;
  private motion = { x: 0, y: 0 };
  constructor(public difficulty: Difficulty) {}
  decide(dt: number, actor: Fighter, world: CombatWorld): InputFrame {
    const f = emptyFrame();
    f.x = this.motion.x;
    f.y = this.motion.y;
    this.timer -= dt;
    if (this.timer > 0) return f;
    const p = profiles[this.difficulty];
    this.timer = p.reaction;
    const target = world.nearest(actor);
    if (!target) return f;
    const d = distance(actor, target),
      v = unit(target.x - actor.x, target.y - actor.y);
    const moves = rosterFor(actor.character);
    const ranged = moves.some((a) => ['beam', 'bomb', 'slash', 'disc', 'flame'].includes(a.effect));
    const ideal = ranged ? 230 : 85;
    const retreat = actor.hp < actor.maxHp * 0.24 && actor.energy < 25;
    if (d > ideal || retreat) {
      f.x = v.x * (retreat ? -1 : 1);
      f.y = v.y * (retreat ? -1 : 1);
    } else {
      f.x = -v.y * 0.55;
      f.y = v.x * 0.55;
    }
    const danger = world.threatened(actor);
    if (danger && world.random() < p.dodge) {
      f.dodge = { x: -v.y || 1, y: v.x };
      f.x = -v.y;
      f.y = v.x;
    }
    const available = moves
      .map((a, i) => ({ a, i }))
      .filter(
        ({ a, i }) => actor.cooldowns[i] <= 0 && actor.energy >= a.cost && world.canUse(actor, a),
      );
    let best = -1,
      bestScore = -1;
    for (const { a, i } of available) {
      let value = world.random() * 10;
      if (['melee', 'drain'].includes(a.effect)) {
        if (d > a.range + 20) continue;
        value += 35;
      } else if (a.effect === 'rush') {
        if (d > a.range + 60) continue;
        value += 28;
      } else if (a.effect === 'heal') {
        if (actor.hp > actor.maxHp * 0.65) continue;
        value += 50;
      } else if (['barrier', 'reflect', 'instinct'].includes(a.effect)) {
        if (!danger && actor.hp > actor.maxHp * 0.4) continue;
        if (actor.statuses[a.effect] > 0) continue;
        value += danger ? 55 : 25;
      } else if (a.effect === 'transform') {
        if (actor.statuses.transform > 0) continue;
        value += 25;
      } else if (a.effect === 'teleport') {
        if (d < 260 && actor.hp > actor.maxHp * 0.3) continue;
        value += 20;
      } else if (['domain', 'stun', 'repel'].includes(a.effect)) {
        if (d > a.radius + 25) continue;
        value += 32;
      } else if (d > a.range + 40) continue;
      if (a.windup > 0.7 && d < 120) value -= 25;
      if (value > bestScore) {
        bestScore = value;
        best = i;
      }
    }
    if (best >= 0 && world.random() < p.accuracy) f.slots[best] = true;
    // Turn inward before touching the same arena boundary humans collide with.
    if (actor.x < 95) f.x = Math.max(0.5, f.x);
    if (actor.x > 1025) f.x = Math.min(-0.5, f.x);
    if (actor.y < 135) f.y = Math.max(0.5, f.y);
    if (actor.y > 545) f.y = Math.min(-0.5, f.y);
    this.motion = { x: f.x, y: f.y };
    return f;
  }
}
