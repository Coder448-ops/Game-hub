import { AnimeBallBrain } from './AnimeBallBrain';
import type { Ability } from '../database/schema';
import { CombatWorld } from '../engine/CombatWorld';
import { clamp, distance, segmentDistance, unit } from '../engine/math';
import { type InputFrame } from '../input/InputState';
import type { Fighter, MatchConfig } from '../engine/types';

/** The rally is a game rule, not an invented character technique or ability slot. */
export class AnimeBallWorld extends CombatWorld {
  rally = {
    x: 560,
    y: 330,
    px: 560,
    py: 330,
    vx: 0,
    vy: 0,
    speed: 250,
    target: 0,
    last: 0,
    chain: 0,
    wait: 1.8,
  };
  bestRally = 0;
  returns: Record<number, { total: number; perfect: number }> = {};
  returnLock = 0;
  constructor(config: MatchConfig) {
    super(config);
    this.rally.target = this.fighters[0].id;
    this.brains = new Map(
      this.fighters
        .filter((f) => f.player === null)
        .map((f) => [f.id, new AnimeBallBrain(config.difficulty)]),
    );
  }
  override damage(target: Fighter, raw: number, source: Fighter, a: Ability, force = a.knockback) {
    return super.damage(target, raw * 0.4, source, a, force);
  }
  override threatened(f: Fighter): boolean {
    return (
      super.threatened(f) ||
      (this.rally.target === f.id && this.rally.wait <= 0 && distance(f, this.rally) < 155)
    );
  }
  override tryCast(f: Fighter, slot: number): boolean {
    const success = super.tryCast(f, slot);
    if (success) this.parry(f);
    return success;
  }
  /** A timely dodge or successful owned-technique activation returns the ball. */
  parry(f: Fighter, defensive = false): boolean {
    const b = this.rally;
    if (
      this.phase !== 'playing' ||
      this.returnLock > 0 ||
      f.dead ||
      f.statuses.stun > 0 ||
      b.wait > 0 ||
      b.target !== f.id ||
      distance(f, b) > 130
    )
      return false;
    const target = this.fighters
      .filter((t) => !t.dead && t.team !== f.team)
      .sort((a, c) => distance(f, a) - distance(f, c))[0];
    if (!target) return false;
    const perfect = !defensive && distance(f, b) <= 65;
    this.returns[f.id] ??= { total: 0, perfect: 0 };
    this.returns[f.id].total++;
    if (perfect) {
      this.returns[f.id].perfect++;
      f.energy = Math.min(100, f.energy + 8);
    }
    // Successful timing earns recovery so a rally is not decided by the longer evasive-dodge cooldown.
    if (f.statuses.dodgeCd > 0)
      f.statuses.dodgeCd = Math.min(f.statuses.dodgeCd, perfect ? 0.35 : 0.6);
    this.returnLock = 0.18;
    b.last = f.id;
    b.target = target.id;
    b.chain++;
    this.bestRally = Math.max(this.bestRally, b.chain);
    b.speed = Math.min(780, 250 + b.chain * 38);
    const v = unit(target.x - b.x, target.y - b.y);
    b.vx = v.x * b.speed;
    b.vy = v.y * b.speed;
    this.visual(
      'ring',
      f.x,
      f.y,
      75,
      perfect ? '#ffdd92' : '#9cdeed',
      0.45,
      `${perfect ? 'PERFECT' : 'RETURN'} ×${b.chain}`,
    );
    this.events.push({ type: 'return', actor: f.id, amount: perfect ? 2 : 1 });
    if (f.team === 0) this.score += 30;
    return true;
  }
  override update(dt: number, frames: Map<number, InputFrame> = new Map()) {
    if (this.phase !== 'playing') return;
    this.returnLock = Math.max(0, this.returnLock - clamp(dt, 0, 1 / 30));
    const before = new Map(this.fighters.map((f) => [f.id, f.statuses.dodgeCd || 0]));
    super.update(dt, frames);
    if (this.phase !== 'playing') return;
    dt = clamp(dt, 0, 1 / 30);
    const b = this.rally;
    if (b.wait > 0) {
      b.wait = Math.max(0, b.wait - dt);
      return;
    }
    let target = this.actor(b.target);
    if (!target || target.dead) {
      const last = this.actor(b.last);
      target = this.fighters.find((f) => !f.dead && (!last || f.team !== last.team));
      if (!target) return;
      b.target = target.id;
    }
    // AI uses its existing reaction timer, dodge probability and 1.6s dodge cooldown.
    for (const f of this.fighters) {
      if ((f.statuses.dodgeCd || 0) > (before.get(f.id) || 0)) this.parry(f);
    }
    target = this.actor(b.target)!;
    if (
      (target.statuses.barrier > 0 ||
        target.statuses.reflect > 0 ||
        target.statuses.instinct > 0) &&
      distance(target, b) < 115
    ) {
      this.parry(target, true);
      target = this.actor(b.target)!;
    }
    const dir = unit(target.x - b.x, target.y - b.y);
    b.px = b.x;
    b.py = b.y;
    b.vx = dir.x * b.speed;
    b.vy = dir.y * b.speed;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (
      this.returnLock <= 0 &&
      segmentDistance(target.x, target.y, b.px, b.py, b.x, b.y) < target.radius + 10
    ) {
      // Dodging the body is not a free indefinite escape: it returns a nearby ball.
      if (target.statuses.invulnerable > 0 && this.parry(target, true)) return;
      const amount = Math.min(68, 28 + b.chain * 5);
      target.hp = Math.max(0, target.hp - amount);
      target.statuses.flash = 0.15;
      target.dead = target.hp <= 0;
      this.events.push({ type: 'hit', actor: target.id, amount });
      this.visual('explosion', target.x, target.y, 70, '#ff9cae', 0.5, `BALL −${amount}`);
      b.x = b.px = 560;
      b.y = b.py = 330;
      b.speed = 250;
      b.chain = 0;
      b.wait = 1.5;
      const alive = this.fighters.filter((f) => !f.dead);
      const teams = [...new Set(alive.map((f) => f.team))];
      if (teams.length <= 1) {
        this.phase = 'ended';
        this.winner = teams[0] ?? null;
        this.events.push({ type: 'end' });
      } else b.target = (alive.find((f) => f.team !== target!.team) || alive[0]).id;
    }
  }
}
