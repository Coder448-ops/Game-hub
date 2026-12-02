import { abilityDatabase, characterById, rosterFor } from '../database/catalog';
import type { Ability } from '../database/schema';
import { emptyFrame, type InputFrame } from '../input/InputState';
import { BotBrain } from './BotBrain';
import { clamp, distance, segmentDistance, unit } from './math';
import type { Fighter, MatchConfig, Shot, Field, Cast, Visual, Summon, CombatEvent } from './types';
export class CombatWorld {
  fighters: Fighter[] = [];
  shots: Shot[] = [];
  fields: Field[] = [];
  casts: Cast[] = [];
  visuals: Visual[] = [];
  summons: Summon[] = [];
  events: CombatEvent[] = [];
  brains = new Map<number, BotBrain>();
  time = 0;
  phase: 'playing' | 'ended' = 'playing';
  winner: number | null = null;
  score = 0;
  private nextId = 1;
  private randomState: number;
  constructor(public config: MatchConfig) {
    this.randomState = config.seed || Math.floor(Math.random() * 2147483646) + 1;
    const count = config.mode === 'multibot' ? 1 + clamp(config.bots, 1, 3) : 2;
    for (let i = 0; i < count; i++)
      this.createFighter(
        config.characters[i ? 1 : 0],
        i === 0 ? 0 : config.mode === 'multibot' ? 1 : i,
        config.mode === 'spectate' ? null : i === 0 ? 0 : config.mode === 'local' ? 1 : null,
        i === 0 ? 300 : 780 + (i - 1) * 55,
        310 + (i - 1) * 65,
      );
  }
  random = () => {
    this.randomState = (this.randomState * 16807) % 2147483647;
    return (this.randomState - 1) / 2147483646;
  };
  private createFighter(
    character: string,
    team: number,
    player: number | null,
    x: number,
    y: number,
  ) {
    const c = characterById[character];
    if (!c) throw Error(`Unknown fighter ${character}`);
    const f: Fighter = {
      id: this.nextId++,
      character,
      name: c.name,
      team,
      player,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 22,
      hp: c.hp,
      maxHp: c.hp,
      energy: 100,
      cooldowns: Array(c.abilities.length).fill(0),
      statuses: {},
      marks: {},
      facing: x < 560 ? 1 : -1,
      casting: 0,
      lastAbility: '',
      lastHit: -100,
      damageBoost: 1,
      speedBoost: 1,
      dead: false,
    };
    this.fighters.push(f);
    if (player === null) this.brains.set(f.id, new BotBrain(this.config.difficulty));
    return f;
  }
  actor(id: number) {
    return this.fighters.find((a) => a.id === id);
  }
  nearest(f: Fighter) {
    return this.fighters
      .filter((t) => !t.dead && t.team !== f.team)
      .sort((a, b) => distance(f, a) - distance(f, b))[0];
  }
  threatened(f: Fighter): boolean {
    return (
      this.shots.some((b) => b.team !== f.team && distance(f, b) < 130) ||
      this.casts.some(
        (c) => this.actor(c.actor)?.team !== f.team && Math.hypot(c.x - f.x, c.y - f.y) < 120,
      )
    );
  }
  canUse(f: Fighter, a: Ability) {
    return (
      !a.requires ||
      a.requires.every((id) =>
        id === 'recent-hit'
          ? this.time - f.lastHit < 0.7
          : this.time - (f.marks[`${f.character}:${id}`] ?? -100) < 15,
      )
    );
  }
  tryCast(f: Fighter, slot: number): boolean {
    const a = rosterFor(f.character)[slot];
    if (!a || f.dead || this.phase !== 'playing') return false;
    let reason = '';
    if (f.statuses.stun > 0) reason = 'IMMOBILIZED';
    else if (f.casting > 0) reason = 'CHANNELING';
    else if (f.cooldowns[slot] > 0) reason = 'ON COOLDOWN';
    else if (f.energy < a.cost) reason = 'NOT ENOUGH ENERGY';
    else if (!this.canUse(f, a))
      reason = a.requires?.includes('recent-hit')
        ? 'LAND A HIT FIRST'
        : 'LAND DISMANTLE + CLEAVE FIRST';
    if (reason) {
      this.events.push({ type: 'rejected', actor: f.id, ability: a, reason });
      return false;
    }
    f.energy -= a.cost;
    f.cooldowns[slot] = a.cooldown;
    f.casting = a.windup;
    f.lastAbility = a.id;
    const target = this.nearest(f);
    const aim = target ? Math.atan2(target.y - f.y, target.x - f.x) : f.facing > 0 ? 0 : Math.PI;
    const cast: Cast = {
      actor: f.id,
      ability: a.id,
      remaining: a.windup,
      x: target?.x ?? f.x + 200 * f.facing,
      y: target?.y ?? f.y,
      angle: aim,
    };
    if (a.requires && !a.requires.includes('recent-hit'))
      for (const id of a.requires) delete f.marks[`${f.character}:${id}`];
    this.events.push({ type: 'cast', actor: f.id, ability: a });
    if (a.windup > 0) {
      this.casts.push(cast);
      this.visual('charge', f.x, f.y, a.radius, a.color, a.windup);
    } else this.resolve(f, a, cast);
    return true;
  }
  update(dt: number, frames: Map<number, InputFrame> = new Map()) {
    if (this.phase === 'ended') return;
    dt = clamp(dt, 0, 1 / 30);
    this.time += dt;
    this.events = [];
    for (const f of this.fighters) {
      if (f.dead) continue;
      for (const k of Object.keys(f.statuses)) f.statuses[k] = Math.max(0, f.statuses[k] - dt);
      f.cooldowns = f.cooldowns.map((cd) => Math.max(0, cd - dt));
      f.casting = Math.max(0, f.casting - dt);
      f.energy = Math.min(100, f.energy + dt * 8);
      const target = this.nearest(f);
      if (target) f.facing = target.x >= f.x ? 1 : -1;
      const control =
        f.player === null
          ? this.brains.get(f.id)!.decide(dt, f, this)
          : frames.get(f.player) || emptyFrame();
      this.move(f, control, dt);
      if (!(f.statuses.stun > 0))
        control.slots.forEach((pressed, slot) => {
          if (pressed) this.tryCast(f, slot);
        });
    }
    for (const cast of this.casts) {
      cast.remaining -= dt;
      const f = this.actor(cast.actor);
      if (!f || f.dead || f.statuses.stun > 0) {
        cast.remaining = -1;
        continue;
      }
      if (cast.remaining <= 0) this.resolve(f, abilityDatabase[cast.ability], cast);
    }
    this.casts = this.casts.filter((c) => c.remaining > 0);
    this.updateShots(dt);
    this.updateFields(dt);
    this.updateSummons(dt);
    this.visuals.forEach((v) => (v.life -= dt));
    this.visuals = this.visuals.filter((v) => v.life > 0).slice(-180);
    this.shots = this.shots.filter((s) => s.life > 0).slice(-160);
    this.fields = this.fields.filter((f) => f.life > 0).slice(-50);
    const teams = [...new Set(this.fighters.filter((f) => !f.dead).map((f) => f.team))];
    if (teams.length <= 1) {
      this.phase = 'ended';
      this.winner = teams[0] ?? null;
      this.events.push({ type: 'end' });
    }
    if (this.time > 180 && this.phase === 'playing') {
      const leader = this.fighters
        .filter((f) => !f.dead)
        .sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp)[0];
      this.phase = 'ended';
      this.winner = leader?.team ?? null;
      this.events.push({ type: 'end' });
    }
  }
  private move(f: Fighter, input: InputFrame, dt: number) {
    const c = characterById[f.character];
    const stunned = f.statuses.stun > 0;
    let speed =
      c.speed *
      (f.statuses.slow > 0 ? 0.45 : 1) *
      (f.statuses.transform > 0 ? f.speedBoost : 1) *
      (f.casting > 0 ? 0.25 : 1);
    if (stunned) speed = 0;
    const dir = unit(input.x, input.y);
    f.vx += (dir.x * speed - f.vx) * Math.min(1, dt * 7);
    f.vy += (dir.y * speed - f.vy) * Math.min(1, dt * 7);
    if (input.dodge && !(f.statuses.dodgeCd > 0) && !stunned && f.casting <= 0) {
      f.vx = input.dodge.x * 800;
      f.vy = input.dodge.y * 800;
      f.statuses.invulnerable = 0.22;
      f.statuses.dodgeCd = 1.6;
      this.visual('dodge', f.x, f.y, 50, c.appearance.accent, 0.3);
    }
    if (f.statuses.instinct > 0 && !(f.statuses.autoDodge > 0)) {
      const shot = this.shots.find((s) => s.team !== f.team && distance(s, f) < 85);
      if (shot) {
        const tangent = unit(-shot.vy, shot.vx);
        f.x += tangent.x * 55;
        f.y += tangent.y * 55;
        f.statuses.invulnerable = 0.25;
        f.statuses.autoDodge = 0.45;
        this.visual('dodge', f.x, f.y, 40, '#e4edff', 0.3);
      }
    }
    f.x = clamp(f.x + f.vx * dt, 65, 1055);
    f.y = clamp(f.y + f.vy * dt, 135, 555);
    for (const other of this.fighters) {
      if (other === f || other.dead) continue;
      const d = distance(f, other);
      if (d > 0 && d < f.radius + other.radius) {
        const u = unit(f.x - other.x, f.y - other.y);
        f.x += u.x * 2;
        f.y += u.y * 2;
      }
    }
    f.statuses.guard = !input.x && !input.y && f.casting <= 0 && !(f.statuses.stun > 0) ? 0.01 : 0;
  }
  resolve(f: Fighter, a: Ability, cast: Cast) {
    if (f.dead) return;
    const target = this.nearest(f);
    const enemies = this.fighters.filter((t) => !t.dead && t.team !== f.team);
    const dir = { x: Math.cos(cast.angle), y: Math.sin(cast.angle) };
    const targetPoint = { x: clamp(cast.x, 80, 1040), y: clamp(cast.y, 140, 550) };
    const damage = a.damage * (f.statuses.transform > 0 ? f.damageBoost : 1);
    const aoe = (x: number, y: number, r: number, force = a.knockback) => {
      for (const t of enemies)
        if (Math.hypot(t.x - x, t.y - y) <= r + t.radius) this.damage(t, damage, f, a, force);
    };
    switch (a.effect) {
      case 'beam': {
        const ex = f.x + dir.x * a.range,
          ey = f.y + dir.y * a.range;
        this.visual('beam', f.x, f.y, a.radius, a.color, 0.3, undefined, ex, ey);
        for (const t of enemies)
          if (segmentDistance(t.x, t.y, f.x, f.y, ex, ey) < t.radius + a.radius)
            this.damage(t, damage, f, a);
        break;
      }
      case 'slash':
      case 'disc':
      case 'bomb':
      case 'flame': {
        const projectileSpeed = a.effect === 'bomb' ? 280 : a.effect === 'slash' ? 680 : 470;
        this.shots.push({
          id: this.nextId++,
          owner: f.id,
          team: f.team,
          ability: a.id,
          x: f.x + dir.x * 30,
          y: f.y + dir.y * 30,
          px: f.x,
          py: f.y,
          vx: dir.x * projectileSpeed,
          vy: dir.y * projectileSpeed,
          radius:
            a.effect === 'bomb' ? 19 : a.effect === 'flame' ? 24 : a.effect === 'disc' ? 19 : 7,
          life: a.range / projectileSpeed,
          pierce: a.effect === 'disc' || a.effect === 'slash',
          hit: [],
        });
        break;
      }
      case 'pull': {
        const center = a.id.startsWith('pain:') ? f : targetPoint;
        this.field(f, a, center.x, center.y);
        break;
      }
      case 'repel': {
        this.visual('ring', f.x, f.y, a.radius, a.color, 0.5);
        aoe(f.x, f.y, a.radius, a.knockback);
        for (const s of this.shots)
          if (s.team !== f.team && distance(s, f) < a.radius) {
            const u = unit(s.x - f.x, s.y - f.y);
            s.vx = u.x * 550;
            s.vy = u.y * 550;
          }
        break;
      }
      case 'stun':
      case 'ice': {
        const center = a.effect === 'ice' ? targetPoint : f;
        this.visual(
          a.effect === 'ice' ? 'ice' : 'domain',
          center.x,
          center.y,
          a.radius,
          a.color,
          0.7,
        );
        for (const t of enemies)
          if (distance(center, t) < a.radius + t.radius) {
            t.statuses.stun = a.duration;
            if (damage) this.damage(t, damage, f, a);
          }
        break;
      }
      case 'domain':
      case 'trap':
      case 'burn': {
        const center = a.effect === 'domain' ? f : targetPoint;
        this.field(f, a, center.x, center.y);
        this.visual('domain', center.x, center.y, a.radius, a.color, a.duration);
        break;
      }
      case 'barrier':
      case 'reflect':
      case 'instinct': {
        f.statuses[a.effect] = a.duration;
        this.visual('guard', f.x, f.y, 60, a.color, 0.6);
        break;
      }
      case 'teleport': {
        this.visual('dodge', f.x, f.y, 50, a.color, 0.4);
        if (target) {
          f.x = clamp(target.x + (target.x > f.x ? 75 : -75), 70, 1050);
          f.y = clamp(target.y + 35, 140, 550);
        }
        f.statuses.invulnerable = a.duration;
        this.visual('dodge', f.x, f.y, 50, a.color, 0.4);
        break;
      }
      case 'melee':
      case 'drain':
      case 'rush':
      case 'erase': {
        const start = { x: f.x, y: f.y };
        if (a.effect === 'rush') {
          f.x = clamp(f.x + dir.x * Math.min(a.range, distance(f, target || f)), 65, 1055);
          f.y = clamp(f.y + dir.y * Math.min(a.range, distance(start, target || f)), 135, 555);
          f.statuses.invulnerable = 0.12;
        }
        this.visual(
          a.effect === 'rush' ? 'rush' : 'slash',
          start.x,
          start.y,
          a.radius,
          a.color,
          0.35,
          undefined,
          f.x + dir.x * a.range,
          f.y + dir.y * a.range,
        );
        for (const t of enemies) {
          const hit =
            a.effect === 'rush'
              ? segmentDistance(t.x, t.y, start.x, start.y, f.x, f.y) < a.radius + t.radius
              : distance(f, t) <= a.range + t.radius;
          if (hit) {
            if (a.effect === 'erase') {
              t.statuses.barrier = 0;
              t.statuses.reflect = 0;
            }
            const adapted =
              a.id === 'sukuna:cleave' ? damage + Math.min(12, t.maxHp * 0.04) : damage;
            const dealt = this.damage(t, adapted, f, a);
            if (a.effect === 'drain') {
              f.hp = Math.min(f.maxHp, f.hp + dealt * 0.45);
              if (f.character === 'hinata') t.energy = Math.max(0, t.energy - 20);
              if (f.character === 'minato') f.hp = Math.max(1, f.hp - 18);
            }
            if (a.id === 'yuji:divergent-fist' && dealt > 0)
              this.field(
                f,
                { ...a, damage: 12, effect: 'domain', duration: 0.4, radius: 48 },
                t.x,
                t.y,
              );
            if (a.id === 'killua:lightning-palm' && dealt > 0) t.statuses.stun = 0.5;
          }
        }
        if (a.effect === 'erase')
          this.shots = this.shots.filter(
            (s) => s.team === f.team || distance(s, f) > a.radius + 100,
          );
        break;
      }
      case 'heal':
        f.hp = Math.min(f.maxHp, f.hp + a.damage);
        this.visual('heal', f.x, f.y, 65, '#83e5ba', 0.7, `+${a.damage}`);
        break;
      case 'transform': {
        f.statuses.transform = a.duration;
        f.damageBoost = a.name === 'Gear Second' ? 1.08 : a.name === 'Beast' ? 1.45 : 1.3;
        f.speedBoost = a.name === 'Gear Second' ? 1.55 : a.name.includes('Bankai') ? 1.35 : 1.2;
        if (a.name === 'Bankai' && f.character === 'kenpachi') f.hp = Math.max(1, f.hp - 20);
        this.visual('aura', f.x, f.y, 75, a.color, 0.8);
        break;
      }
      case 'summon': {
        const count = ['megumi:divine-dogs', 'yuta:rika'].includes(a.id) ? 1 : 2;
        for (let i = 0; i < count; i++)
          this.summons.push({
            id: this.nextId++,
            owner: f.id,
            team: f.team,
            character: f.character,
            x: f.x + (i ? 40 : -40),
            y: f.y + 35,
            hp: 18,
            life: a.duration,
            cooldown: 0,
            damage: a.damage,
          });
        this.visual('summon', f.x, f.y, 80, a.color, 0.5);
        break;
      }
      case 'chain': {
        const first = target;
        if (first) {
          const chain = enemies.filter((t) => distance(t, first) < a.radius + 50).slice(0, 4);
          for (let i = 0; i < chain.length; i++) {
            const t = chain[i];
            if (distance(f, t) > a.range + a.radius) continue;
            this.visual(
              'lightning',
              i ? chain[i - 1].x : f.x,
              i ? chain[i - 1].y : f.y,
              12,
              a.color,
              0.45,
              undefined,
              t.x,
              t.y,
            );
            this.damage(t, damage * (i ? 0.8 : 1), f, a);
            if (
              f.character === 'zenitsu' ||
              f.character === 'giyu' ||
              f.character === 'hinata' ||
              f.character === 'saitama' ||
              f.character === 'genos' ||
              f.character === 'tanjiro'
            )
              this.damage(t, damage, f, a);
          }
        }
        break;
      }
    }
  }
  private field(f: Fighter, a: Ability, x: number, y: number) {
    this.fields.push({
      id: this.nextId++,
      owner: f.id,
      team: f.team,
      ability: a.id,
      x,
      y,
      radius: a.radius,
      life: Math.max(0.4, a.duration),
      tick: 0,
      definition: a,
    });
  }
  private updateShots(dt: number) {
    for (const s of this.shots) {
      s.life -= dt;
      s.px = s.x;
      s.py = s.y;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = abilityDatabase[s.ability],
        source = this.actor(s.owner);
      if (!source) {
        s.life = 0;
        continue;
      }
      for (const t of this.fighters) {
        if (t.dead || t.team === s.team || s.hit.includes(t.id)) continue;
        if (t.statuses.barrier > 0 && distance(s, t) < 85) {
          s.vx *= 0.75;
          s.vy *= 0.75;
        }
        if (t.statuses.reflect > 0 && distance(s, t) < 75) {
          s.owner = t.id;
          s.team = t.team;
          s.vx *= -1;
          s.vy *= -1;
          s.hit = [];
          break;
        }
        if (segmentDistance(t.x, t.y, s.px, s.py, s.x, s.y) < t.radius + s.radius) {
          if (a.effect === 'bomb' || a.effect === 'flame') {
            this.explode(s, a, source);
            s.life = -999;
            break;
          }
          this.damage(
            t,
            a.damage * (source.statuses.transform > 0 ? source.damageBoost : 1),
            source,
            a,
          );
          s.hit.push(t.id);
          if (!s.pierce) {
            s.life = 0;
            break;
          }
        }
      }
      for (const summon of this.summons) {
        if (summon.team === s.team || summon.hp <= 0) continue;
        if (distance(s, summon) < s.radius + 15) {
          summon.hp = 0;
          s.life = 0;
        }
      }
      if (
        (s.life <= 0 || s.x < 40 || s.x > 1080 || s.y < 110 || s.y > 590) &&
        a.effect === 'bomb' &&
        s.life !== -999
      ) {
        this.explode(s, a, source);
        s.life = -999;
      }
      if (s.x < 35 || s.x > 1085 || s.y < 105 || s.y > 595) s.life = 0;
    }
  }
  private explode(s: Shot, a: Ability, source: Fighter) {
    this.visual('explosion', s.x, s.y, a.radius, a.color, 0.6);
    for (const t of this.fighters)
      if (
        !t.dead &&
        t.team !== s.team &&
        distance(s, t) < a.radius + t.radius &&
        !s.hit.includes(t.id)
      ) {
        this.damage(t, a.damage, source, a, 300);
        s.hit.push(t.id);
      }
    if (a.effect === 'flame')
      this.field(
        source,
        { ...a, effect: 'burn', duration: 1.5, damage: Math.max(4, a.damage * 0.15) },
        s.x,
        s.y,
      );
  }
  private updateFields(dt: number) {
    for (const field of this.fields) {
      field.life -= dt;
      field.tick -= dt;
      const a = field.definition,
        source = this.actor(field.owner);
      if (!a || !source) {
        field.life = 0;
        continue;
      }
      for (const t of this.fighters) {
        if (t.dead || t.team === field.team || distance(t, field) > field.radius + t.radius)
          continue;
        if (a.effect === 'pull' || (a.effect === 'trap' && source.character === 'pain')) {
          const v = unit(field.x - t.x, field.y - t.y);
          t.vx += v.x * 1250 * dt;
          t.vy += v.y * 1250 * dt;
        }
        if (a.effect === 'trap') t.statuses.slow = 0.15;
        if (field.tick <= 0) {
          this.damage(t, a.damage, source, a, 40);
          this.visual('hit', t.x, t.y, 30, a.color, 0.25);
        }
      }
      if (field.tick <= 0) field.tick = 0.65;
    }
  }
  private updateSummons(dt: number) {
    for (const s of this.summons) {
      s.life -= dt;
      s.cooldown -= dt;
      const owner = this.actor(s.owner);
      if (!owner || owner.dead) {
        s.life = 0;
        continue;
      }
      const target = this.nearest(owner);
      if (!target) continue;
      const u = unit(target.x - s.x, target.y - s.y);
      s.x += u.x * 260 * dt;
      s.y += u.y * 260 * dt;
      if (distance(s, target) < 45 && s.cooldown <= 0) {
        s.cooldown = 0.8;
        const a = rosterFor(s.character).find((a) => a.effect === 'summon')!;
        this.damage(target, s.damage, owner, a, 70);
      }
    }
    this.summons = this.summons.filter((s) => s.life > 0 && s.hp > 0);
  }
  damage(target: Fighter, raw: number, source: Fighter, a: Ability, force = a.knockback): number {
    if (target.dead || target.statuses.invulnerable > 0 || target.statuses.barrier > 0) return 0;
    const defense = a.id === 'toji:split-soul-katana' ? 0 : characterById[target.character].defense;
    const guard = target.statuses.guard > 0 ? 0.7 : 1;
    const amount = Math.max(0, raw * (1 - defense) * guard);
    target.hp = Math.max(0, target.hp - amount);
    const u = unit(target.x - source.x, target.y - source.y);
    target.vx += u.x * force;
    target.vy += u.y * force;
    target.statuses.flash = 0.13;
    source.lastHit = this.time;
    source.marks[a.id] = this.time;
    source.energy = Math.min(100, source.energy + 3);
    if (source.team === 0) this.score += Math.round(amount);
    this.visual('hit', target.x, target.y, 30, a.color, 0.3, `${Math.round(amount)}`);
    this.events.push({ type: 'hit', actor: target.id, ability: a, amount });
    if (target.hp <= 0) {
      target.dead = true;
      this.visual('ko', target.x, target.y, 90, a.color, 0.7, 'K.O.');
    }
    return amount;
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
    this.visuals.push({
      id: this.nextId++,
      kind,
      x,
      y,
      radius,
      color,
      life,
      maxLife: life,
      text,
      endX,
      endY,
    });
  }
}
