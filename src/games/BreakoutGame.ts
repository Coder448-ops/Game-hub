import { abilityDatabase, characterById, rosterFor } from '../database/catalog';
import type { Ability, Rarity } from '../database/schema';
import { rollGlobalDrop, rarityWeights } from '../database/drops';
import type { InputFrame } from '../input/InputState';
import { clamp, segmentDistance } from '../engine/math';
export interface Brick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  row: number;
  kind?: 'normal' | 'armored' | 'explosive';
}
export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}
export interface BreakoutFX {
  kind: string;
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  endX?: number;
  endY?: number;
}
export interface Zone {
  ability: string;
  x: number;
  y: number;
  r: number;
  life: number;
  tick: number;
  delay: number;
}
export class BreakoutGame {
  stage = 1;
  lives = 3;
  score = 0;
  time = 0;
  phase: 'playing' | 'ended' = 'playing';
  launched = false;
  paddle = { x: 560, width: 125 };
  balls: Ball[] = [];
  bricks: Brick[] = [];
  drops: { x: number; y: number; ability: string }[] = [];
  bullets: { x: number; y: number; vx: number; vy: number }[] = [];
  zones: Zone[] = [];
  effects: BreakoutFX[] = [];
  statuses: Record<string, number> = {};
  energy = 100;
  cooldowns: number[];
  boss = { x: 560, hp: 0, maxHp: 0, fire: 2 };
  lastAbility = '';
  lastDrop = '';
  message = '';
  messageTime = 0;
  casts: string[] = [];
  safety = 0;
  combo = 0;
  comboTime = 0;
  bestCombo = 0;
  destroyed = 0;
  stageTotal = 0;
  events: {
    type: 'brick' | 'paddle' | 'drop' | 'life' | 'stage' | 'boss' | 'cast';
    x: number;
    y: number;
    value?: number;
  }[] = [];
  get multiplier() {
    return 1 + Math.min(4, Math.floor(this.combo / 5));
  }
  private nextId = 1;
  private seed: number;
  private broken = 0;
  constructor(
    public character: string,
    seed = 3841,
    public dropWeights: Record<Rarity, number> = { ...rarityWeights },
  ) {
    if (!characterById[character]) throw Error('Invalid character');
    this.seed = seed;
    this.cooldowns = rosterFor(character).map(() => 0);
    this.newStage();
  }
  random = () => {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  };
  private newStage() {
    this.bricks = [];
    this.balls = [];
    this.drops = [];
    this.bullets = [];
    this.zones = [];
    this.launched = false;
    this.combo = 0;
    this.comboTime = 0;
    const rows = 5 + Math.min(3, Math.floor(this.stage / 4)),
      pattern = this.stage % 4;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < 12; col++) {
        if (pattern === 1 && row % 2 === 1 && (col === 0 || col === 11)) continue;
        if (pattern === 2 && (row + col) % 4 === 0) continue;
        if (pattern === 3 && Math.abs(col - 5.5) > 5.5 - row * 0.4) continue;
        if (this.random() < 0.06) continue;
        const kind: Brick['kind'] =
          this.stage >= 2 && (row * 12 + col + this.stage) % 11 === 0
            ? 'explosive'
            : row === 0 && this.stage >= 3
              ? 'armored'
              : 'normal';
        const hp =
          (row % 2 === 0 ? 18 : 24) +
          Math.floor((this.stage - 1) / 2) * 4 +
          (kind === 'armored' ? 24 : 0);
        this.bricks.push({
          id: this.nextId++,
          x: 73 + col * 82,
          y: 142 + row * 31,
          w: 74,
          h: 23,
          hp,
          maxHp: hp,
          row,
          kind,
        });
      }
    this.stageTotal = this.bricks.length;
    this.events.push({ type: 'stage', x: 560, y: 330, value: this.stage });
    const hp = this.stage % 3 === 0 ? 180 + this.stage * 35 : 0;
    this.boss = { x: 560, hp, maxHp: hp, fire: 2 };
    this.newBall(560, 540, 160, -350);
    this.message = `STAGE ${this.stage}${hp ? ' · BOSS ENCOUNTER' : ''}`;
    this.messageTime = 2.5;
  }
  private newBall(x: number, y: number, vx: number, vy: number, life = -1) {
    if (this.balls.length < 9) this.balls.push({ id: this.nextId++, x, y, vx, vy, life });
  }
  tryCast(slot: number) {
    const a = rosterFor(this.character)[slot];
    if (!a || this.phase === 'ended' || this.cooldowns[slot] > 0 || this.energy < a.cost)
      return false;
    this.cooldowns[slot] = a.cooldown;
    this.energy -= a.cost;
    this.applyAbility(a);
    this.events.push({ type: 'cast', x: this.paddle.x, y: 550 });
    return true;
  }
  launch() {
    if (!this.launched) {
      this.launched = true;
      this.message = '';
    }
  }
  update(dt: number, frame: InputFrame) {
    if (this.phase === 'ended') return;
    dt = clamp(dt, 0, 1 / 30);
    this.events = [];
    this.comboTime = Math.max(0, this.comboTime - dt);
    if (this.comboTime === 0) this.combo = 0;
    this.time += dt;
    this.energy = Math.min(100, this.energy + dt * 7);
    this.messageTime = Math.max(0, this.messageTime - dt);
    this.cooldowns = this.cooldowns.map((cd) => Math.max(0, cd - dt));
    for (const key of Object.keys(this.statuses))
      this.statuses[key] = Math.max(0, this.statuses[key] - dt);
    this.paddle.width =
      characterById[this.character].passive.paddleWidth * (this.statuses.transform > 0 ? 1.6 : 1);
    let movement = frame.x;
    if (this.statuses.instinct > 0 && !movement) {
      const target = [...this.balls].filter((b) => b.vy > 0).sort((a, b) => b.y - a.y)[0];
      if (target) movement = clamp((target.x - this.paddle.x) / 60, -1, 1);
    }
    this.paddle.x = clamp(
      this.paddle.x + movement * characterById[this.character].passive.paddleSpeed * dt,
      60 + this.paddle.width / 2,
      1060 - this.paddle.width / 2,
    );
    if (frame.pointerX !== undefined)
      this.paddle.x = clamp(
        frame.pointerX,
        60 + this.paddle.width / 2,
        1060 - this.paddle.width / 2,
      );
    if (frame.launch && !this.launched) this.launch();
    frame.slots.forEach((pressed, slot) => {
      if (pressed) {
        if (!this.launched) {
          this.launch();
        } else this.tryCast(slot);
      }
    });
    if (!this.launched && this.balls[0]) {
      this.balls[0].x = this.paddle.x;
      this.balls[0].y = 540;
    } else {
      const steps = 3;
      for (let i = 0; i < steps; i++) this.physics(dt / steps);
    }
    for (const d of this.drops) {
      d.y += 95 * dt;
      if (d.y > 535 && d.y < 575 && Math.abs(d.x - this.paddle.x) < this.paddle.width / 2 + 15) {
        this.events.push({ type: 'drop', x: d.x, y: d.y });
        this.lastDrop = d.ability;
        this.applyAbility(abilityDatabase[d.ability]);
        d.y = 1000;
      }
    }
    this.drops = this.drops.filter((d) => d.y < 620);
    this.updateZones(dt);
    if (this.boss.hp > 0 && this.launched) {
      this.boss.x =
        560 + Math.sin(this.time * (this.boss.hp < this.boss.maxHp * 0.5 ? 1.5 : 0.9)) * 350;
      this.boss.fire -= dt;
      if (this.boss.fire <= 0 && !(this.statuses.stun > 0) && !(this.statuses.ice > 0)) {
        this.boss.fire = this.boss.hp < this.boss.maxHp * 0.5 ? 1 : 1.8;
        for (let i = -1; i <= 1; i++) {
          if (this.boss.hp > this.boss.maxHp * 0.5 && i !== 0) continue;
          this.bullets.push({ x: this.boss.x, y: 110, vx: i * 75, vy: 205 + this.stage * 6 });
        }
      }
    }
    for (const b of this.bullets) {
      if (this.statuses.stun > 0 || this.statuses.ice > 0) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > 540 && b.y < 568 && Math.abs(b.x - this.paddle.x) < this.paddle.width / 2 + 5) {
        b.y = 1000;
        if (this.statuses.barrier > 0 || this.statuses.reflect > 0) {
          this.score += 25;
        } else {
          this.energy = Math.max(0, this.energy - 18);
          this.statuses.slow = 1;
          this.message = 'BOSS HIT · -18 ENERGY';
          this.messageTime = 1.3;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.y < 630);
    for (const e of this.effects) e.life -= dt;
    this.effects = this.effects.filter((e) => e.life > 0).slice(-100);
    if (this.launched && this.balls.length === 0) {
      this.lives--;
      this.bullets = [];
      this.combo = 0;
      this.comboTime = 0;
      this.events.push({ type: 'life', x: this.paddle.x, y: 550 });
      if (this.lives <= 0) {
        this.phase = 'ended';
        this.message = 'RUN COMPLETE';
      } else {
        this.launched = false;
        this.newBall(this.paddle.x, 540, 150, -350);
        this.message = 'LIFE LOST · PRESS ABILITY 1 TO RELAUNCH';
        this.messageTime = 3;
      }
    }
    if (!this.bricks.length && this.boss.hp <= 0) {
      this.stage++;
      this.score += 500;
      this.lives = Math.min(7, this.lives + 1);
      this.newStage();
    }
  }
  private physics(dt: number) {
    const slow =
      this.statuses.stun > 0
        ? 0.3
        : this.statuses.ice > 0
          ? 0.55
          : this.statuses.slow > 0
            ? 0.6
            : 1;
    for (const b of this.balls) {
      if (b.life > 0) {
        b.life -= dt;
        if (b.life <= 0) {
          b.y = 1000;
          continue;
        }
      }
      const velocity = Math.hypot(b.vx, b.vy);
      if (velocity > 1000) {
        b.vx = (b.vx / velocity) * 1000;
        b.vy = (b.vy / velocity) * 1000;
      }
      const px = b.x,
        py = b.y;
      b.x += b.vx * dt * slow;
      b.y += b.vy * dt * slow;
      if (this.statuses.pull > 0) {
        const target = this.target();
        if (target) {
          b.vx += (target.x + target.w / 2 - b.x) * dt * 0.6;
          b.vy += (target.y - b.y) * dt * 0.6;
        }
      }
      if (b.x < 60 || b.x > 1060) {
        b.x = clamp(b.x, 60, 1060);
        b.vx *= -1;
      }
      if (b.y < 90) {
        b.y = 90;
        b.vy = Math.abs(b.vy);
      }
      const rail = this.statuses.reflect > 0 ? 508 : 550;
      if (
        b.vy > 0 &&
        b.y > rail - 8 &&
        py <= rail + 2 &&
        Math.abs(b.x - this.paddle.x) < this.paddle.width / 2 + 8
      ) {
        const angle = ((b.x - this.paddle.x) / (this.paddle.width / 2)) * 1.12,
          speed = Math.min(790, 360 + this.stage * 14) * (this.statuses.rush > 0 ? 1.25 : 1);
        b.vx = Math.sin(angle) * speed;
        b.vy = -Math.max(160, Math.cos(angle) * speed);
        b.y = rail - 9;
        this.events.push({ type: 'paddle', x: b.x, y: b.y });
        this.fx('impact', b.x, b.y, 20, '#b5a4ff', 0.2);
      }
      if (b.y > 595 && this.statuses.barrier > 0) {
        b.y = 590;
        b.vy = -Math.abs(b.vy);
        this.statuses.barrier = Math.max(0, this.statuses.barrier - 2);
        this.fx('barrier', b.x, 600, 90, '#8fdcf4', 0.4);
      }
      for (const brick of this.bricks) {
        if (brick.hp <= 0) continue;
        if (
          b.x > brick.x - 7 &&
          b.x < brick.x + brick.w + 7 &&
          b.y > brick.y - 7 &&
          b.y < brick.y + brick.h + 7
        ) {
          this.hitBrick(
            brick,
            18 * (this.statuses.transform > 0 ? 1.5 : 1) * (this.statuses.rush > 0 ? 1.5 : 1),
          );
          if (!(this.statuses.erase > 0)) {
            if (px <= brick.x - 7) {
              b.x = brick.x - 7;
              b.vx = -Math.abs(b.vx);
            } else if (px >= brick.x + brick.w + 7) {
              b.x = brick.x + brick.w + 7;
              b.vx = Math.abs(b.vx);
            } else if (py >= brick.y + brick.h) {
              b.y = brick.y + brick.h + 7;
              b.vy = Math.abs(b.vy);
            } else {
              b.y = brick.y - 7;
              b.vy = -Math.abs(b.vy);
            }
          }
          break;
        }
      }
      if (this.boss.hp > 0 && Math.abs(b.x - this.boss.x) < 72 && b.y < 123) {
        this.hitBoss(18);
        b.vy = Math.abs(b.vy);
        b.y = 125;
      }
      if (Math.abs(b.vy) < 110) b.vy = b.vy < 0 ? -110 : 110;
    }
    this.balls = this.balls.filter((b) => b.y < 635);
    this.bricks = this.bricks.filter((b) => b.hp > 0);
  }
  private hitBrick(brick: Brick, damage: number) {
    if (brick.hp <= 0) return;
    const dealt = Math.min(brick.hp, damage);
    brick.hp -= damage;
    this.score += Math.round(dealt) * this.multiplier;
    this.fx(
      'impact',
      brick.x + brick.w / 2,
      brick.y + brick.h / 2,
      20,
      ['#a18ae3', '#6daae9', '#77d7d0', '#d78aa9'][brick.row % 4],
      0.25,
    );
    if (brick.hp <= 0) {
      this.broken++;
      this.destroyed++;
      this.combo++;
      this.comboTime = 4;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.score += 40 * this.multiplier;
      this.events.push({
        type: 'brick',
        x: brick.x + brick.w / 2,
        y: brick.y + brick.h / 2,
        value: this.combo,
      });
      this.fx(
        'shatter',
        brick.x + brick.w / 2,
        brick.y + brick.h / 2,
        65,
        brick.kind === 'explosive' ? '#f5b879' : '#bca3ff',
        0.6,
      );
      if (brick.kind === 'explosive') {
        this.fx('explosion', brick.x + 37, brick.y + 11, 115, '#f5b879', 0.6);
        this.area(brick.x + 37, brick.y + 11, 115, 24);
      }
      if (this.random() < 0.15 || this.broken === 3) {
        const a = rollGlobalDrop(this.random, this.dropWeights);
        this.drops.push({ x: brick.x + brick.w / 2, y: brick.y + 10, ability: a.id });
      }
    }
  }
  private hitBoss(damage: number) {
    if (this.boss.hp <= 0) return;
    this.boss.hp = Math.max(0, this.boss.hp - damage);
    if (this.boss.hp === 0) {
      this.score += 1000;
      this.events.push({ type: 'boss', x: this.boss.x, y: 105 });
      this.fx('explosion', this.boss.x, 105, 150, '#ffbd82', 1);
    }
    this.score += Math.round(damage * 2);
    this.fx('impact', this.boss.x, 105, 50, '#f594b7', 0.4);
  }
  private target() {
    return [...this.bricks].filter((b) => b.hp > 0).sort((a, b) => b.hp - a.hp)[0];
  }
  private area(x: number, y: number, r: number, damage: number) {
    for (const b of this.bricks)
      if (Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) < r) this.hitBrick(b, damage);
    if (Math.hypot(this.boss.x - x, 105 - y) < r + 60) this.hitBoss(damage);
  }
  private line(ax: number, ay: number, bx: number, by: number, width: number, damage: number) {
    for (const b of this.bricks)
      if (segmentDistance(b.x + b.w / 2, b.y + b.h / 2, ax, ay, bx, by) < width + 20)
        this.hitBrick(b, damage);
    if (segmentDistance(this.boss.x, 105, ax, ay, bx, by) < width + 60) this.hitBoss(damage);
  }
  applyAbility(a: Ability) {
    this.lastAbility = a.id;
    this.casts.push(a.id);
    this.casts = this.casts.slice(-100);
    this.message = `${a.rarity.toUpperCase()} · ${a.name.toUpperCase()}`;
    this.messageTime = 3;
    const target = this.target();
    const x = target ? target.x + target.w / 2 : 560,
      y = target ? target.y + target.h / 2 : 105,
      d = Math.max(8, a.damage),
      duration = Math.max(3, a.duration + 3);
    this.fx(a.effect, x, y, Math.min(180, a.radius + 35), a.color, 1.1);
    switch (a.effect) {
      case 'pull':
        this.statuses.pull = duration;
        break;
      case 'repel':
        this.area(x, y, Math.max(95, Math.min(170, a.radius)), d * 0.85);
        this.hitBoss(d * 0.4);
        break;
      case 'beam':
        this.line(this.paddle.x, 550, this.paddle.x, 90, Math.max(12, a.radius), d);
        this.fx('beam', this.paddle.x, 550, a.radius, a.color, 0.5, this.paddle.x, 90);
        break;
      case 'barrier':
        this.statuses.barrier = duration + 3;
        break;
      case 'stun':
        this.statuses.stun = duration;
        break;
      case 'slash':
        this.line(this.paddle.x, 550, x, 100, 25, d);
        this.fx('slash', this.paddle.x, 550, 25, a.color, 0.6, x, 100);
        break;
      case 'melee': {
        const bottom = [...this.bricks].sort((a, b) => b.y - a.y)[0];
        this.area(
          bottom ? bottom.x + 37 : x,
          bottom ? bottom.y : y,
          Math.max(80, a.range * 0.65),
          d,
        );
        break;
      }
      case 'flame':
        for (const b of this.bricks) {
          const spread = (550 - b.y) * 0.55;
          if (Math.abs(b.x + 37 - this.paddle.x) < spread) this.hitBrick(b, d * 0.8);
        }
        this.hitBoss(d * 0.7);
        break;
      case 'domain':
      case 'burn':
        this.zones.push({
          ability: a.id,
          x,
          y,
          r: Math.min(230, a.radius),
          life: Math.max(2, a.duration),
          tick: 0,
          delay: 0,
        });
        break;
      case 'teleport': {
        const ball = [...this.balls].sort((a, b) => b.y - a.y)[0];
        if (ball) {
          ball.x = this.paddle.x;
          ball.y = 500;
          ball.vy = -Math.max(200, Math.abs(ball.vy));
        }
        break;
      }
      case 'bomb':
        this.area(x, y, Math.max(90, a.radius), d);
        break;
      case 'instinct':
        this.statuses.instinct = duration + 3;
        break;
      case 'summon':
        for (const side of [-1, 1])
          this.newBall(this.paddle.x, 510, side * (220 + a.damage), -330, 12);
        break;
      case 'rush':
        this.statuses.rush = duration;
        for (const ball of this.balls) {
          ball.vy = -Math.abs(ball.vy) * 1.2;
          ball.vx *= 1.1;
        }
        break;
      case 'disc':
        this.line(60, y, 1060, y, 21, d);
        this.fx('disc', 60, y, 21, a.color, 0.6, 1060, y);
        break;
      case 'transform':
        this.statuses.transform = duration;
        this.paddle.width *= 1.6;
        break;
      case 'heal':
        this.lives = Math.min(7, this.lives + 1);
        break;
      case 'chain': {
        let xx = x,
          yy = y;
        const remaining = this.bricks.filter((b) => b.hp > 0);
        for (let i = 0; i < 5 && remaining.length; i++) {
          remaining.sort((a, b) => Math.hypot(a.x - xx, a.y - yy) - Math.hypot(b.x - xx, b.y - yy));
          const brick = remaining.shift()!;
          this.fx('chain', xx, yy, 10, a.color, 0.7, brick.x + 37, brick.y + 11);
          this.hitBrick(brick, d * Math.pow(0.85, i));
          xx = brick.x + 37;
          yy = brick.y + 11;
        }
        this.hitBoss(d * 0.5);
        break;
      }
      case 'drain':
        this.area(x, y, 135, d);
        this.safety += 35;
        if (this.safety >= 100) {
          this.safety -= 100;
          this.lives = Math.min(7, this.lives + 1);
        }
        this.statuses.barrier = 3;
        break;
      case 'ice':
        this.statuses.ice = duration;
        this.area(x, y, a.radius, d * 0.6);
        break;
      case 'trap':
        for (let i = 0; i < 3; i++)
          this.zones.push({
            ability: a.id,
            x: x + (i - 1) * 70,
            y: y + i * 10,
            r: 70,
            life: 2 + i * 0.3,
            tick: 0,
            delay: 0.5 + i * 0.35,
          });
        break;
      case 'reflect':
        this.statuses.reflect = duration + 3;
        break;
      case 'erase':
        this.bullets = [];
        this.statuses.erase = duration;
        this.line(this.paddle.x, 550, x, 90, 35, d);
        break;
    }
    this.bricks = this.bricks.filter((b) => b.hp > 0);
  }
  private updateZones(dt: number) {
    for (const z of this.zones) {
      z.life -= dt;
      z.tick -= dt;
      z.delay -= dt;
      if (z.delay > 0) continue;
      if (z.tick <= 0) {
        z.tick = 0.65;
        const a = abilityDatabase[z.ability];
        this.area(z.x, z.y, z.r, Math.max(5, a.damage));
        this.fx(a.effect, z.x, z.y, z.r, a.color, 0.55);
      }
    }
    this.zones = this.zones.filter((z) => z.life > 0);
    this.bricks = this.bricks.filter((b) => b.hp > 0);
  }
  private fx(
    kind: string,
    x: number,
    y: number,
    r: number,
    color: string,
    life: number,
    endX?: number,
    endY?: number,
  ) {
    this.effects.push({ kind, x, y, r, color, life, maxLife: life, endX, endY });
  }
}
