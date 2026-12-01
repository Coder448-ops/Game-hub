import Matter from 'matter-js';
import { abilityDatabase, characterById } from '../database/catalog';
import type { Ability } from '../database/schema';
import type { MatchConfig } from '../engine/types';
import { ballMoves as rosterFor, ballIdentityById } from '../database/ballRoster';
import { profiles } from '../engine/BotBrain';
import { clamp, segmentDistance, unit } from '../engine/math';
const { Engine, Bodies, Body, Composite, Events, Query } = Matter;
export const BALL_MODEL = 'spherical-autobattle-v1';
export const arenaBounds = { left: 60, right: 1060, top: 125, bottom: 585 };
export interface BallActor {
  id: number;
  character: string;
  name: string;
  team: number;
  player: null;
  radius: number;
  body: Matter.Body;
  hp: number;
  maxHp: number;
  energy: number;
  cooldowns: number[];
  statuses: Record<string, number>;
  marks: Record<string, number>;
  casting: number;
  lastAbility: string;
  lastHit: number;
  dead: boolean;
  decision: number;
  hop: number;
  stuck: number;
  lastX: number;
  heading: number;
  aim: { x: number; y: number };
  casts: number;
  impacts: number;
}
export interface BallShot {
  id: number;
  owner: number;
  ability: string;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  radius: number;
  hit: number[];
}
export interface BallField {
  owner: number;
  ability: string;
  x: number;
  y: number;
  radius: number;
  life: number;
  tick: number;
}
export interface BallVisual {
  kind: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  text?: string;
  endX?: number;
  endY?: number;
}
export interface Surface {
  body: Matter.Body;
  kind: 'wall' | 'floor' | 'platform' | 'rubber' | 'ice' | 'ramp';
}
export interface BallEvent {
  type: 'cast' | 'hit' | 'rejected' | 'end' | 'bounce';
  actor?: number;
  ability?: Ability;
  amount?: number;
  reason?: string;
}
export const ballAbilityEnabled = (a: Ability) => a.effect !== 'teleport';

/** Autonomous circular rigid bodies. No fighter controller, parry ball or position-based dashes. */
export class AnimeBallWorld {
  readonly model = BALL_MODEL;
  readonly engine = Engine.create({
    enableSleeping: false,
    positionIterations: 8,
    velocityIterations: 8,
  });
  readonly surfaces: Surface[] = [];
  fighters: BallActor[] = [];
  shots: BallShot[] = [];
  fields: BallField[] = [];
  visuals: BallVisual[] = [];
  events: BallEvent[] = [];
  phase: 'countdown' | 'playing' | 'ended' = 'countdown';
  countdown = 3;
  time = 0;
  score = 0;
  winner: number | null = null;
  private randomState: number;
  private nextId = 10;
  private impactCooldown = new Map<string, number>();
  private collisionHandler: (event: Matter.IEventCollision<Matter.Engine>) => void;
  constructor(public config: MatchConfig) {
    this.config = { ...config, characters: [...config.characters], mode: 'spectate', bots: 2 };
    if (!Object.hasOwn(profiles, config.difficulty))
      throw Error('Invalid autonomous decision difficulty');
    if (
      config.characters.length !== 2 ||
      config.characters[0] === config.characters[1] ||
      config.characters.some((id) => !Object.hasOwn(ballIdentityById, id))
    )
      throw Error('Unknown ball identity');
    this.randomState = config.seed ?? 4817;
    if (
      !Number.isInteger(this.randomState) ||
      this.randomState < 1 ||
      this.randomState >= 2147483647
    )
      throw Error('Invalid simulation seed');
    this.engine.gravity.y = 0.75;
    this.surface(30, 355, 60, 580, 'wall');
    this.surface(1090, 355, 60, 580, 'wall');
    this.surface(560, 95, 1120, 60, 'wall');
    this.surface(560, 615, 1120, 60, 'floor');
    this.surface(255, 425, 190, 18, 'ice');
    this.surface(865, 360, 180, 18, 'rubber');
    this.surface(560, 480, 170, 18, 'platform');
    this.surface(160, 566, 165, 18, 'ramp', -0.16);
    this.surface(955, 566, 165, 18, 'ramp', 0.16);
    this.createActor(config.characters[0], 0, 240, 240);
    this.createActor(config.characters[1], 1, 880, 230);
    this.collisionHandler = (event) => this.collisions(event);
    Events.on(this.engine, 'collisionStart', this.collisionHandler);
  }
  private surface(x: number, y: number, w: number, h: number, kind: Surface['kind'], angle = 0) {
    const body = Bodies.rectangle(x, y, w, h, {
      isStatic: true,
      angle,
      friction: kind === 'ice' ? 0.002 : 0.18,
      restitution: kind === 'rubber' ? 1.02 : 0.68,
      label: kind,
    });
    Composite.add(this.engine.world, body);
    this.surfaces.push({ body, kind });
  }
  private createActor(character: string, team: number, x: number, y: number) {
    const c = characterById[character],
      radius = 34;
    const body = Bodies.circle(x, y, radius, {
      restitution: 0.76,
      friction: 0.13,
      frictionStatic: 0.3,
      frictionAir: 0.0025,
      density: 0.0018,
      label: character,
    });
    const actor: BallActor = {
      id: team + 1,
      character,
      name: c.name,
      team,
      player: null,
      radius,
      body,
      hp: c.hp,
      maxHp: c.hp,
      energy: 100,
      cooldowns: rosterFor(character).map(() => 0),
      statuses: {},
      marks: {},
      casting: 0,
      lastAbility: '',
      lastHit: -100,
      dead: false,
      decision: 0,
      hop: 0,
      stuck: 0,
      lastX: x,
      heading: team ? -1 : 1,
      aim: { x, y },
      casts: 0,
      impacts: 0,
    };
    this.fighters.push(actor);
    Composite.add(this.engine.world, body);
  }
  random = () => {
    this.randomState = (this.randomState * 16807) % 2147483647;
    return (this.randomState - 1) / 2147483646;
  };
  actor(id: number) {
    return this.fighters.find((f) => f.id === id);
  }
  nearest(f: BallActor) {
    return this.fighters.find((t) => t.team !== f.team && !t.dead);
  }
  grounded(f: BallActor) {
    const p = f.body.position;
    return (
      Query.ray(
        this.surfaces.map((s) => s.body),
        { x: p.x, y: p.y + f.radius - 3 },
        { x: p.x, y: p.y + f.radius + 9 },
        12,
      ).length > 0
    );
  }
  private force(f: BallActor, x: number, y: number) {
    Body.applyForce(f.body, f.body.position, { x: x * f.body.mass, y: y * f.body.mass });
  }
  private distance(a: BallActor, b: BallActor) {
    return Math.hypot(a.body.position.x - b.body.position.x, a.body.position.y - b.body.position.y);
  }
  private collisions(event: Matter.IEventCollision<Matter.Engine>) {
    if (this.phase !== 'playing') return;
    for (const pair of event.pairs) {
      const a = this.fighters.find((f) => f.body === pair.bodyA || f.body === pair.bodyB);
      if (!a || a.dead) continue;
      const b = this.fighters.find(
        (f) => f !== a && (f.body === pair.bodyA || f.body === pair.bodyB),
      );
      const speed = b
        ? Math.hypot(a.body.velocity.x - b.body.velocity.x, a.body.velocity.y - b.body.velocity.y)
        : a.body.speed;
      if (speed > 2.5) {
        this.visual('bounce', a.body.position.x, a.body.position.y, 30, '#b6c8f0', 0.25);
        this.events.push({ type: 'bounce', actor: a.id });
      }
      if (!b || b.dead) continue;
      const key = `${a.id}:${b.id}`,
        last = this.impactCooldown.get(key) ?? -100;
      if (this.time - last < 0.65 || speed < 1.5) continue;
      this.impactCooldown.set(key, this.time);
      const amount = clamp(speed * 1.1, 3, 16);
      this.hurt(b, amount, a);
      this.hurt(a, amount, b);
      for (const [attacker, victim] of [
        [a, b],
        [b, a],
      ]) {
        if (attacker.statuses.impact > 0) {
          this.hurt(
            victim,
            abilityDatabase[attacker.lastAbility].damage * 0.65,
            attacker,
            abilityDatabase[attacker.lastAbility],
          );
          attacker.statuses.impact = 0;
        }
      }
      a.impacts++;
      b.impacts++;
    }
  }
  private think(f: BallActor, dt: number) {
    const target = this.nearest(f);
    if (!target) return;
    const p = f.body.position,
      t = target.body.position,
      dist = this.distance(f, target),
      ground = this.grounded(f);
    f.hop = Math.max(0, f.hop - dt);
    f.decision -= dt;
    const stunned = f.statuses.stun > 0,
      slow = f.statuses.slow > 0 ? 0.45 : 1,
      boost = f.statuses.boost > 0 ? 1.35 : 1;
    if (!stunned) {
      // Motor force and torque are the only normal locomotion. Gravity and contact solve the rest.
      const acceleration = (characterById[f.character].speed / 250) * 0.00016 * slow * boost;
      this.force(f, f.heading * acceleration, 0);
      f.body.torque += f.heading * 0.00008 * f.body.inertia;
    }
    if (f.decision > 0) return;
    f.decision = profiles[this.config.difficulty].reaction;
    if (stunned) return;
    const moves = rosterFor(f.character),
      ranged = moves.some((a) => ['beam', 'slash', 'flame', 'bomb'].includes(a.effect));
    const ideal = ranged ? 260 : 80;
    f.heading = Math.sign(t.x - p.x) || f.heading;
    if (ranged && dist < 135 && f.energy < 45) f.heading *= -1;
    if (p.x < 115) f.heading = 1;
    if (p.x > 1005) f.heading = -1;
    if (Math.abs(p.x - f.lastX) < 9) f.stuck += f.decision;
    else f.stuck = 0;
    f.lastX = p.x;
    const incoming = this.shots.some(
      (s) => s.owner !== f.id && Math.hypot(s.x - p.x, s.y - p.y) < 175,
    );
    if (
      ground &&
      f.hop <= 0 &&
      (t.y < p.y - 60 ||
        f.stuck > 1.0 ||
        dist > ideal + 170 ||
        (incoming && this.random() < profiles[this.config.difficulty].dodge))
    ) {
      this.force(f, f.heading * 0.006, -0.045);
      f.hop = 1.25;
      f.stuck = 0;
      this.visual('bounce', p.x, p.y + 34, 45, characterById[f.character].appearance.accent, 0.3);
    }
    const options = moves
      .map((a, i) => ({ a, i }))
      .filter(
        ({ a, i }) =>
          ballAbilityEnabled(a) && f.cooldowns[i] <= 0 && f.energy >= a.cost && this.canUse(f, a),
      );
    let choice = -1,
      value = -Infinity;
    for (const { a, i } of options) {
      if (['melee', 'drain', 'rush', 'erase'].includes(a.effect) && dist > a.range + 70) continue;
      if (['repel', 'stun', 'domain', 'chain'].includes(a.effect) && dist > a.radius + 150)
        continue;
      if (a.effect === 'heal' && f.hp > f.maxHp * 0.65) continue;
      if (['barrier', 'reflect', 'instinct'].includes(a.effect) && !incoming && dist > 140)
        continue;
      if (a.effect === 'transform' && f.statuses.boost > 0) continue;
      const v =
        this.random() * 10 +
        (incoming && ['barrier', 'reflect', 'instinct'].includes(a.effect) ? 35 : 0) +
        (a.effect === 'heal' ? 25 : 0);
      if (v > value) {
        value = v;
        choice = i;
      }
    }
    if (choice >= 0 && this.random() < profiles[this.config.difficulty].accuracy)
      this.tryCast(f, choice);
  }
  private canUse(f: BallActor, a: Ability) {
    return (
      !a.requires ||
      a.requires.every((id) =>
        id === 'recent-hit'
          ? this.time - f.lastHit < 1
          : this.time - (f.marks[`${f.character}:${id}`] ?? -100) < 15,
      )
    );
  }
  tryCast(f: BallActor, slot: number) {
    const a = rosterFor(f.character)[slot];
    if (
      !a ||
      !ballAbilityEnabled(a) ||
      f.dead ||
      this.phase !== 'playing' ||
      f.statuses.stun > 0 ||
      f.casting > 0 ||
      f.cooldowns[slot] > 0 ||
      f.energy < a.cost ||
      !this.canUse(f, a)
    )
      return false;
    f.energy -= a.cost;
    f.cooldowns[slot] = a.cooldown;
    f.casting = Math.max(0.08, a.windup);
    f.lastAbility = a.id;
    f.casts++;
    const target = this.nearest(f);
    f.aim = target ? { ...target.body.position } : { ...f.body.position };
    f.statuses.castPending = f.casting;
    this.events.push({ type: 'cast', actor: f.id, ability: a });
    this.visual(
      'charge',
      f.body.position.x,
      f.body.position.y,
      55,
      a.color,
      f.casting,
      undefined,
      f.aim.x,
      f.aim.y,
    );
    return true;
  }
  private resolve(f: BallActor, a: Ability) {
    const target = this.nearest(f);
    if (!target) return;
    const p = f.body.position,
      t = target.body.position,
      d = this.distance(f, target),
      dir = unit(f.aim.x - p.x, f.aim.y - p.y),
      damage = a.damage * 0.65;
    const radial = (radius: number) => {
      if (d < radius + target.radius) this.hurt(target, damage, f, a);
    };
    const impulse = (actor: BallActor, strength: number, away = false) =>
      this.force(actor, dir.x * strength * (away ? -1 : 1), dir.y * strength * (away ? -1 : 1));
    switch (a.effect) {
      case 'beam': {
        const x = p.x + dir.x * a.range,
          y = p.y + dir.y * a.range;
        this.visual('beam', p.x, p.y, a.radius, a.color, 0.3, undefined, x, y);
        if (segmentDistance(t.x, t.y, p.x, p.y, x, y) < target.radius + a.radius)
          this.hurt(target, damage, f, a);
        break;
      }
      case 'slash':
      case 'flame':
      case 'disc':
      case 'bomb': {
        this.shots.push({
          id: this.nextId++,
          owner: f.id,
          ability: a.id,
          x: p.x + dir.x * 40,
          y: p.y + dir.y * 40,
          px: p.x,
          py: p.y,
          vx: dir.x * (a.effect === 'bomb' ? 300 : 500),
          vy: dir.y * (a.effect === 'bomb' ? 300 : 500),
          life: Math.min(3, a.range / 350),
          radius: a.effect === 'bomb' ? 28 : 10,
          hit: [],
        });
        break;
      }
      case 'pull':
      case 'domain':
      case 'burn':
      case 'trap':
        this.fields.push({
          owner: f.id,
          ability: a.id,
          x: a.effect === 'domain' ? p.x : t.x,
          y: a.effect === 'domain' ? p.y : t.y,
          radius: Math.min(250, a.radius),
          life: Math.max(1, a.duration),
          tick: 0,
        });
        break;
      case 'repel':
        if (d < a.radius + target.radius) {
          impulse(target, 0.035);
          radial(a.radius);
        }
        this.visual('ring', p.x, p.y, a.radius, a.color, 0.5);
        break;
      case 'melee':
      case 'drain':
      case 'erase':
      case 'chain':
        radial(a.effect === 'chain' ? a.range : a.range + 35);
        this.visual(
          a.effect === 'chain' ? 'beam' : 'ring',
          p.x,
          p.y,
          a.radius,
          a.color,
          0.35,
          undefined,
          t.x,
          t.y,
        );
        if (a.effect === 'drain' && d < a.range + 35)
          f.hp = Math.min(f.maxHp, f.hp + damage * 0.35);
        break;
      case 'rush':
        f.statuses.impact = 1.2;
        impulse(f, 0.03);
        this.visual('ring', p.x, p.y, 65, a.color, 0.4);
        break;
      case 'stun':
      case 'ice':
        if (d < a.radius + target.radius) {
          target.statuses[a.effect === 'ice' ? 'slow' : 'stun'] = Math.min(2.5, a.duration || 1);
          radial(a.radius);
        }
        this.visual('ring', p.x, p.y, a.radius, a.color, 0.5);
        break;
      case 'barrier':
      case 'reflect':
      case 'instinct':
        f.statuses[a.effect] = Math.max(1, a.duration);
        break;
      case 'transform':
        f.statuses.boost = Math.max(2, a.duration);
        break; // Aura/motor boost, never a geometry change.
      case 'heal':
        f.hp = Math.min(f.maxHp, f.hp + a.damage);
        this.visual('ring', p.x, p.y, 60, '#89dfb1', 0.6, `+${a.damage}`);
        break;
      case 'summon': {
        // Spectral circular echoes are projectiles, not extra humanoids or cloned fighters.
        for (const offset of [-0.25, 0.25]) {
          const angle = Math.atan2(dir.y, dir.x) + offset;
          this.shots.push({
            id: this.nextId++,
            owner: f.id,
            ability: a.id,
            x: p.x,
            y: p.y,
            px: p.x,
            py: p.y,
            vx: Math.cos(angle) * 380,
            vy: Math.sin(angle) * 380,
            life: 1.8,
            radius: 16,
            hit: [],
          });
        }
        break;
      }
      case 'teleport':
        break; // Not equipped in this physics ruleset. Never move a body by teleporting.
    }
  }
  private hurt(target: BallActor, raw: number, source: BallActor, a?: Ability) {
    if (target.dead || target.statuses.barrier > 0 || target.statuses.instinct > 0) return;
    const damage = Math.max(
      0,
      raw * (1 - characterById[target.character].defense) * (source.statuses.boost > 0 ? 1.25 : 1),
    );
    target.hp = Math.max(0, target.hp - damage);
    target.statuses.flash = 0.15;
    source.lastHit = this.time;
    if (a) source.marks[a.id] = this.time;
    this.score += Math.round(damage);
    this.events.push({ type: 'hit', actor: target.id, ability: a, amount: damage });
    this.visual(
      'hit',
      target.body.position.x,
      target.body.position.y,
      50,
      a?.color || '#f0b4c9',
      0.4,
      String(Math.round(damage)),
    );
    if (target.hp <= 0) target.dead = true;
  }
  update(dt: number, _ignoredManualControls?: unknown) {
    if (this.phase === 'ended' || !Number.isFinite(dt) || dt <= 0) return;
    dt = clamp(dt, 0, 1 / 30);
    this.events = [];
    this.visuals.forEach((v) => (v.life -= dt));
    this.visuals = this.visuals.filter((v) => v.life > 0).slice(-100);
    if (this.phase === 'countdown') {
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown <= 1e-6) {
        this.countdown = 0;
        this.phase = 'playing';
      }
      return;
    }
    this.time += dt;
    for (const f of this.fighters) {
      if (f.dead) continue;
      for (const k of Object.keys(f.statuses)) f.statuses[k] = Math.max(0, f.statuses[k] - dt);
      f.cooldowns = f.cooldowns.map((cd) => Math.max(0, cd - dt));
      f.energy = Math.min(100, f.energy + dt * 7);
      const pending = f.casting > 0;
      f.casting = Math.max(0, f.casting - dt);
      if (pending && f.casting === 0 && !(f.statuses.stun > 0))
        this.resolve(f, abilityDatabase[f.lastAbility]);
      this.think(f, dt);
    }
    for (let sub = 0; sub < 2; sub++) {
      for (const f of this.fighters) {
        const v = f.body.velocity,
          speed = Math.hypot(v.x, v.y);
        if (speed > 13) Body.setVelocity(f.body, { x: (v.x / speed) * 13, y: (v.y / speed) * 13 });
        if (Math.abs(f.body.angularVelocity) > 0.3)
          Body.setAngularVelocity(f.body, Math.sign(f.body.angularVelocity) * 0.3);
      }
      Engine.update(this.engine, (dt * 1000) / 2);
    }
    for (const s of this.shots) {
      s.life -= dt;
      s.px = s.x;
      s.py = s.y;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = abilityDatabase[s.ability],
        owner = this.actor(s.owner);
      if (!owner) {
        s.life = 0;
        continue;
      }
      for (const target of this.fighters) {
        if (target.team === owner.team || target.dead || s.hit.includes(target.id)) continue;
        const p = target.body.position;
        if (segmentDistance(p.x, p.y, s.px, s.py, s.x, s.y) < target.radius + s.radius) {
          if (target.statuses.reflect > 0) {
            s.owner = target.id;
            s.vx *= -1;
            s.vy *= -1;
            s.hit = [];
            break;
          }
          this.hurt(target, a.damage * 0.65, owner, a);
          s.hit.push(target.id);
          s.life = 0;
          this.visual('ring', s.x, s.y, a.radius, a.color, 0.4);
          break;
        }
      }
      if (s.x < 60 || s.x > 1060 || s.y < 125 || s.y > 585) s.life = 0;
    }
    this.shots = this.shots.filter((s) => s.life > 0).slice(-80);
    for (const field of this.fields) {
      field.life -= dt;
      field.tick -= dt;
      const a = abilityDatabase[field.ability],
        owner = this.actor(field.owner);
      if (!owner) continue;
      for (const target of this.fighters) {
        const p = target.body.position;
        if (
          target.team === owner.team ||
          target.dead ||
          Math.hypot(p.x - field.x, p.y - field.y) > field.radius + target.radius
        )
          continue;
        if (a.effect === 'pull') {
          const dir = unit(field.x - p.x, field.y - p.y);
          this.force(target, dir.x * 0.0011, dir.y * 0.0011);
        }
        if (a.effect === 'trap') target.statuses.slow = 0.2;
        if (field.tick <= 0) this.hurt(target, a.damage * 0.3, owner, a);
      }
      if (field.tick <= 0) field.tick = 0.65;
    }
    this.fields = this.fields.filter((f) => f.life > 0).slice(-30);
    if (this.fighters.some((f) => f.dead) || this.time >= 120) {
      this.phase = 'ended';
      const alive = this.fighters
        .filter((f) => !f.dead)
        .sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp);
      this.winner =
        alive.length === 0
          ? null
          : alive.length === 2 &&
              Math.abs(alive[0].hp / alive[0].maxHp - alive[1].hp / alive[1].maxHp) < 0.001
            ? null
            : alive[0].team;
      this.events.push({ type: 'end' });
    }
  }
  visual(
    kind: string,
    x: number,
    y: number,
    radius: number,
    color: string,
    life: number,
    text?: string,
    endX?: number,
    endY?: number,
  ) {
    this.visuals.push({ kind, x, y, radius, color, life, maxLife: life, text, endX, endY });
  }
  toJSON() {
    return {
      model: this.model,
      config: this.config,
      phase: this.phase,
      countdown: this.countdown,
      time: this.time,
      score: this.score,
      winner: this.winner,
      randomState: this.randomState,
      nextId: this.nextId,
      shots: this.shots,
      fields: this.fields,
      visuals: [],
      fighters: this.fighters.map(({ body, ...f }) => ({
        ...f,
        position: { ...body.position },
        velocity: { ...body.velocity },
        angle: body.angle,
        angularVelocity: body.angularVelocity,
      })),
    };
  }
  restore(input: Record<string, unknown>) {
    // Parse into fresh plain data, validate completely, then mutate the live bodies.
    // Never Object.assign persisted objects onto an engine/world/actor.
    const data = JSON.parse(JSON.stringify(input)) as Record<string, any>;
    const finite = (n: unknown, min: number, max: number): n is number =>
      typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
    const check = (condition: unknown) => {
      if (!condition) throw Error('Invalid or incompatible sphere checkpoint');
    };
    check(
      data &&
        data.model === BALL_MODEL &&
        Array.isArray(data.fighters) &&
        data.fighters.length === 2,
    );
    check(['countdown', 'playing', 'ended'].includes(data.phase));
    check(finite(data.countdown, 0, 3) && finite(data.time, 0, 121) && finite(data.score, 0, 1e7));
    check(data.winner === null || data.winner === 0 || data.winner === 1);
    check(Number.isInteger(data.randomState) && finite(data.randomState, 1, 2147483646));
    check(Number.isInteger(data.nextId) && finite(data.nextId, 10, 1e7));
    const statusNames = [
      'stun',
      'slow',
      'boost',
      'impact',
      'barrier',
      'reflect',
      'instinct',
      'flash',
      'castPending',
    ];
    for (let i = 0; i < 2; i++) {
      const saved = data.fighters[i],
        actor = this.fighters[i],
        moves = rosterFor(actor.character);
      check(
        saved &&
          saved.character === actor.character &&
          saved.id === actor.id &&
          saved.team === actor.team,
      );
      check(saved.radius === actor.radius && saved.maxHp === actor.maxHp && saved.player === null);
      check(
        finite(
          saved.position?.x,
          arenaBounds.left + actor.radius - 3,
          arenaBounds.right - actor.radius + 3,
        ),
      );
      check(
        finite(
          saved.position?.y,
          arenaBounds.top + actor.radius - 3,
          arenaBounds.bottom - actor.radius + 3,
        ),
      );
      check(finite(saved.velocity?.x, -14, 14) && finite(saved.velocity?.y, -14, 14));
      check(finite(saved.aim?.x, 0, 1120) && finite(saved.aim?.y, 0, 650));
      check(finite(saved.angle, -1e7, 1e7) && finite(saved.angularVelocity, -0.31, 0.31));
      check(
        finite(saved.hp, 0, actor.maxHp) &&
          finite(saved.energy, 0, 100) &&
          saved.dead === (saved.hp === 0),
      );
      check(
        Array.isArray(saved.cooldowns) &&
          saved.cooldowns.length === moves.length &&
          saved.cooldowns.every((n: unknown, slot: number) => finite(n, 0, moves[slot].cooldown)),
      );
      check(
        saved.statuses &&
          Object.entries(saved.statuses).every(
            ([key, value]) => statusNames.includes(key) && finite(value, 0, 30),
          ),
      );
      check(
        saved.marks &&
          Object.entries(saved.marks).every(
            ([key, value]) => moves.some((a) => a.id === key) && finite(value, -100, 121),
          ),
      );
      check(saved.lastAbility === '' || moves.some((a) => a.id === saved.lastAbility));
      check(finite(saved.casting, 0, 10) && (!saved.casting || saved.lastAbility !== ''));
      check(
        finite(saved.lastHit, -100, 121) &&
          finite(saved.decision, -1, 1) &&
          finite(saved.hop, 0, 2),
      );
      check(
        finite(saved.stuck, 0, 125) &&
          finite(saved.lastX, 55, 1065) &&
          [-1, 1].includes(saved.heading),
      );
      check(
        Number.isInteger(saved.casts) &&
          finite(saved.casts, 0, 1e5) &&
          Number.isInteger(saved.impacts) &&
          finite(saved.impacts, 0, 1e5),
      );
    }
    const owned = (owner: unknown, id: unknown) =>
      this.fighters.some((f) => f.id === owner && rosterFor(f.character).some((a) => a.id === id));
    check(Array.isArray(data.shots) && data.shots.length <= 80);
    for (const shot of data.shots) {
      check(
        shot &&
          owned(shot.owner, shot.ability) &&
          Number.isInteger(shot.id) &&
          finite(shot.id, 10, data.nextId),
      );
      check(
        ['x', 'px'].every((k) => finite(shot[k], 0, 1120)) &&
          ['y', 'py'].every((k) => finite(shot[k], 0, 650)),
      );
      check(
        finite(shot.vx, -600, 600) &&
          finite(shot.vy, -600, 600) &&
          finite(shot.life, 0, 3) &&
          finite(shot.radius, 1, 40),
      );
      check(
        Array.isArray(shot.hit) &&
          shot.hit.length <= 2 &&
          shot.hit.every((id: unknown) => id === 1 || id === 2),
      );
    }
    check(Array.isArray(data.fields) && data.fields.length <= 30);
    for (const field of data.fields) {
      check(
        field &&
          owned(field.owner, field.ability) &&
          finite(field.x, 0, 1120) &&
          finite(field.y, 0, 650),
      );
      check(finite(field.radius, 1, 250) && finite(field.life, 0, 30) && finite(field.tick, -1, 1));
    }
    for (let i = 0; i < 2; i++) {
      const saved = data.fighters[i],
        actor = this.fighters[i];
      for (const key of [
        'hp',
        'energy',
        'cooldowns',
        'statuses',
        'marks',
        'casting',
        'lastAbility',
        'lastHit',
        'dead',
        'decision',
        'hop',
        'stuck',
        'lastX',
        'heading',
        'aim',
        'casts',
        'impacts',
      ] as const)
        (actor as any)[key] = saved[key];
      Body.setPosition(actor.body, saved.position);
      Body.setVelocity(actor.body, saved.velocity);
      Body.setAngle(actor.body, saved.angle);
      Body.setAngularVelocity(actor.body, saved.angularVelocity);
    }
    for (const key of [
      'phase',
      'countdown',
      'time',
      'score',
      'winner',
      'randomState',
      'nextId',
      'shots',
      'fields',
    ] as const)
      (this as any)[key] = data[key];
    this.events = [];
    this.visuals = [];
  }

  destroy() {
    Events.off(this.engine, 'collisionStart', this.collisionHandler);
    Composite.clear(this.engine.world, false);
    Engine.clear(this.engine);
    this.shots = [];
    this.fields = [];
    this.visuals = [];
  }
}
