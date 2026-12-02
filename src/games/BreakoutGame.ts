import { serveVelocity, rallyGoal } from './breakout/rally';
import type {
  Remnant,
  BloodSupply,
  TechniqueShot,
  FlowSequence,
  ProjectileShield,
  StageLoop,
} from './breakout/techniqueTypes';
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
  origin?: string;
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
interface DelayedImpact {
  brickId: number;
  delay: number;
  damage: number;
  color: string;
}
export class BreakoutGame {
  stage = 1;
  lives = 3;
  score = 0;
  time = 0;
  phase: 'playing' | 'ended' = 'playing';
  launched = false;
  serveAim = 0.4;
  rally = 0;
  rescueReady = false;
  paddleReturns = 0;
  rescues = 0;
  paddle = { x: 560, width: 125 };
  balls: Ball[] = [];
  bricks: Brick[] = [];
  drops: { x: number; y: number; ability: string }[] = [];
  bullets: { x: number; y: number; vx: number; vy: number }[] = [];
  zones: Zone[] = [];
  delayedImpacts: DelayedImpact[] = [];
  remnants: Remnant[] = [];
  bloodSupplies: BloodSupply[] = [];
  bloodReserve = 30;
  curseCharges = 3;
  curseMarks: Record<string, number> = {};
  techniqueShots: TechniqueShot[] = [];
  flowSequences: FlowSequence[] = [];
  telekinesis: { x: number; y: number; life: number; strength?: number } | null = null;
  shields: ProjectileShield[] = [];
  stageLoop: StageLoop | null = null;
  loopUsed = false;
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
    this.paddle.width = characterById[character].passive.paddleWidth;
    this.cooldowns = rosterFor(character).map(() => 0);
    this.newStage();
  }
  random = () => {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  };
  private newStage() {
    this.loopUsed = false;
    this.stageLoop =
      this.character === 'subaru'
        ? {
            seed: this.seed,
            nextId: this.nextId,
            score: this.score,
            time: this.time,
            lives: this.lives,
            bloodReserve: this.bloodReserve,
            curseCharges: this.curseCharges,
            destroyed: this.destroyed,
            broken: this.broken,
            bestCombo: this.bestCombo,
            energy: this.energy,
            cooldowns: [...this.cooldowns],
            statuses: { ...this.statuses },
            paddleX: this.paddle.x,
          }
        : null;
    this.shields = [];
    this.curseMarks = {};
    this.bricks = [];
    this.balls = [];
    this.drops = [];
    this.bullets = [];
    this.zones = [];
    this.delayedImpacts = [];
    this.remnants = [];
    this.bloodSupplies = [];
    this.techniqueShots = [];
    this.flowSequences = [];
    this.telekinesis = null;
    this.statuses.blackFlash = 0;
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
  private newBall(x: number, y: number, vx: number, vy: number, life = -1, origin?: string) {
    if (this.balls.length < 9)
      this.balls.push({ id: this.nextId++, x, y, vx, vy, life, ...(origin ? { origin } : {}) });
  }
  tryCast(slot: number) {
    const a = rosterFor(this.character)[slot];
    if (!a || this.phase === 'ended' || this.cooldowns[slot] > 0 || this.energy < a.cost)
      return false;
    const blocked = this.activationBlocker(a);
    if (blocked) {
      this.message = blocked;
      this.messageTime = 2;
      return false;
    }
    this.cooldowns[slot] = a.cooldown;
    this.energy -= a.cost;
    this.applyAbility(a);
    this.events.push({ type: 'cast', x: this.paddle.x, y: 550 });
    return true;
  }
  launch() {
    if (!this.launched) {
      this.launched = true;
      if (this.balls[0]) Object.assign(this.balls[0], serveVelocity(this.serveAim));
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
      this.paddle.x +
        movement *
          characterById[this.character].passive.paddleSpeed *
          dt *
          (this.statuses.fatigue > 0 ? 0.6 : 1),
      60 + this.paddle.width / 2,
      1060 - this.paddle.width / 2,
    );
    if (frame.pointerX !== undefined)
      this.paddle.x = clamp(
        this.statuses.fatigue > 0
          ? this.paddle.x +
              clamp(
                frame.pointerX - this.paddle.x,
                -characterById[this.character].passive.paddleSpeed * dt * 0.6,
                characterById[this.character].passive.paddleSpeed * dt * 0.6,
              )
          : frame.pointerX,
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
    this.updateAuthoredTechniques(dt);
    this.updateDelayedImpacts(dt);
    this.updateZones(dt);
    if (this.boss.hp > 0 && this.launched) {
      this.boss.x =
        560 + Math.sin(this.time * (this.boss.hp < this.boss.maxHp * 0.5 ? 1.5 : 0.9)) * 350;
      this.boss.fire -= dt;
      if (this.boss.fire <= 0 && !(this.statuses.stun > 0) && !(this.statuses.ice > 0)) {
        this.boss.fire = this.boss.hp < this.boss.maxHp * 0.5 ? 1 : 1.8;
        for (let i = -1; i <= 1; i++) {
          if (this.boss.hp > this.boss.maxHp * 0.5 && i !== 0) continue;
          const vy = 205 + this.stage * 6;
          const aim =
            this.statuses.smokescreen > 0
              ? (this.random() - 0.5) * 500
              : clamp(((this.paddle.x - this.boss.x) / 440) * vy, -220, 220);
          this.bullets.push({ x: this.boss.x, y: 110, vx: aim + i * 75, vy });
        }
      }
    }
    for (const b of this.bullets) {
      if (
        this.zones.some(
          (z) =>
            z.ability === 'choi-jong-in:flame-prison' &&
            z.life > 0 &&
            Math.hypot(b.x - z.x, b.y - z.y) < z.r,
        )
      ) {
        b.y = 1000;
        continue;
      }
      if (this.statuses.stun > 0 || this.statuses.ice > 0) continue;
      const py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const shield = this.shields.find(
        (s) =>
          s.hits > 0 && s.life > 0 && py <= s.y && b.y >= s.y && Math.abs(b.x - s.x) <= s.width / 2,
      );
      if (shield) {
        shield.hits--;
        b.y = 1000;
        this.fx('impact', b.x, shield.y, 20, abilityDatabase[shield.ability].color, 0.25);
        continue;
      }
      if (this.statuses.deadCalm > 0 && Math.hypot(b.x - this.paddle.x, b.y - 550) < 95) {
        b.y = 1000;
        this.fx('slash', b.x, 535, 28, '#87d2ed', 0.2);
        continue;
      }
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
    this.shields = this.shields.filter((s) => s.hits > 0 && s.life > 0);
    for (const e of this.effects) e.life -= dt;
    this.effects = this.effects.filter((e) => e.life > 0).slice(-100);
    if (this.launched && this.balls.length === 0) {
      if (this.character === 'subaru' && this.stageLoop && !this.loopUsed) {
        const start = this.stageLoop;
        const { paddleX, statuses, ...state } = start;
        Object.assign(this, state);
        this.cooldowns = [...start.cooldowns];
        this.statuses = { ...statuses };
        this.paddle.x = paddleX;
        this.effects = [];
        this.events = [];
        this.phase = 'playing';
        this.newStage();
        this.stageLoop = start;
        this.loopUsed = true;
        this.rally = 0;
        this.rescueReady = false;
        this.message = 'RETURN BY DEATH · FIXED STAGE START · ARCADE RETRY USED';
        this.messageTime = 4;
        return;
      }
      this.rally = 0;
      this.rescueReady = false;
      this.lives--;
      this.bullets = [];
      this.techniqueShots = [];
      this.flowSequences = [];
      this.delayedImpacts = [];
      this.statuses.chainsaw = 0;
      this.statuses.beast = 0;
      this.statuses.appraisal = 0;
      this.statuses.blackFlash = 0;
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
    if (this.phase === 'playing' && !this.bricks.length && this.boss.hp <= 0) {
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
        if (b.life < 0 && !b.origin) {
          this.paddleReturns++;
          if (!this.rescueReady) {
            this.rally++;
            if (this.rally >= rallyGoal) {
              this.rally = rallyGoal;
              this.rescueReady = true;
              this.message = 'RALLY REWARD · ONE FLOOR RESCUE READY';
              this.messageTime = 2;
            }
          }
        }
        this.events.push({ type: 'paddle', x: b.x, y: b.y });
        this.fx('impact', b.x, b.y, 20, '#b5a4ff', 0.2);
      }
      if (b.y > 595 && this.statuses.barrier > 0) {
        b.y = 590;
        b.vy = -Math.abs(b.vy);
        this.statuses.barrier = Math.max(0, this.statuses.barrier - 2);
        this.fx('barrier', b.x, 600, 90, '#8fdcf4', 0.4);
      }
      if (b.y > 615 && this.rescueReady && b.life < 0 && !b.origin) {
        this.rescueReady = false;
        this.rally = 0;
        this.rescues++;
        b.y = 590;
        b.vy = -Math.max(300, Math.abs(b.vy));
        this.message = 'RALLY RESCUE · BACK IN PLAY';
        this.messageTime = 2;
        this.fx('barrier', b.x, 600, 60, '#67e8c4', 0.5);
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
            this.physicalImpactDamage(
              18 * (this.statuses.transform > 0 ? 1.5 : 1) * (this.statuses.rush > 0 ? 1.5 : 1),
            ),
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
        this.hitBoss(this.physicalImpactDamage(18));
        b.vy = Math.abs(b.vy);
        b.y = 125;
      }
      if (Math.abs(b.vy) < 110) b.vy = b.vy < 0 ? -110 : 110;
    }
    this.balls = this.balls.filter((b) => b.y < 635);
    this.bricks = this.bricks.filter((b) => b.hp > 0);
  }
  private physicalImpactDamage(base: number) {
    if (this.statuses.chainsaw > 0) base *= 1.4;
    if (this.statuses.beast > 0) base *= 1.35;
    if (!(this.statuses.blackFlash > 0)) return base;
    this.statuses.blackFlash = 0;
    this.fx(
      'impact',
      this.balls[0]?.x ?? this.paddle.x,
      this.balls[0]?.y ?? 550,
      65,
      '#20202b',
      0.45,
    );
    // Deliberate balance multiplier, NOT the canon exponent or a guaranteed phenomenon.
    return base * 2;
  }
  private updateDelayedImpacts(dt: number) {
    for (const hit of this.delayedImpacts) {
      hit.delay -= dt;
      if (hit.delay > 0) continue;
      const brick = this.bricks.find((b) => b.id === hit.brickId && b.hp > 0);
      if (brick) {
        this.hitBrick(brick, hit.damage);
        this.fx('impact', brick.x + brick.w / 2, brick.y + brick.h / 2, 42, hit.color, 0.4);
      }
    }
    this.delayedImpacts = this.delayedImpacts.filter((hit) => hit.delay > 0);
    this.bricks = this.bricks.filter((brick) => brick.hp > 0);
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
      delete this.curseMarks[brick.id];
      this.remnants.push({
        id: brick.id,
        x: brick.x + brick.w / 2,
        y: brick.y + brick.h / 2,
        life: 12,
      });
      this.remnants = this.remnants.slice(-32);
      // These are explicit arcade resource tokens, not a claim that bricks have blood/souls.
      this.bloodSupplies.push({
        x: brick.x + brick.w / 2,
        y: brick.y + brick.h / 2,
        amount: 12,
        life: 8,
      });
      this.bloodSupplies = this.bloodSupplies.slice(-32);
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
    if (!a || this.phase !== 'playing') return false;
    const blocked = this.activationBlocker(a);
    if (blocked) {
      this.message = blocked;
      this.messageTime = 2;
      return false;
    }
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
    const beforeEffects = this.effects.length;
    if (this.applyJjkAbility(a, x, y) || this.applyFranchiseAbility(a, x, y)) {
      // An authored projectile/shield is its own visual. Do not imply an instant hit
      // with the old generic target-cluster explosion ring.
      if (this.effects.length === beforeEffects)
        this.fx('cast', this.paddle.x, 530, 14, a.color, 0.25);
      this.bricks = this.bricks.filter((b) => b.hp > 0);
      return true;
    }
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
    return true;
  }
  private nearbyStrike(range: number): { ball: Ball; brick: Brick } | null {
    let result: { ball: Ball; brick: Brick } | null = null;
    let distance = range;
    for (const ball of this.balls)
      for (const brick of this.bricks) {
        if (brick.hp <= 0) continue;
        const d = Math.hypot(ball.x - brick.x - brick.w / 2, ball.y - brick.y - brick.h / 2);
        if (d <= distance) {
          result = { ball, brick };
          distance = d;
        }
      }
    return result;
  }
  activationBlocker(a: Ability): string | null {
    const shots: Record<string, number> = {
      'naruto:rasenshuriken': 1,
      'piccolo:hellzone-grenade': 6,
      'choi-jong-in:flame-spear': 3,
      'rem:morningstar': 1,
      'ram:fura': 1,
      'beatrice:minya': 1,
      'power:blood-spear': 1,
      'kishibe:knife-throw': 1,
    };
    if (shots[a.id] && this.techniqueShots.length + shots[a.id] > 48)
      return 'TECHNIQUE CAPACITY · WAIT FOR ACTIVE SHOTS';
    switch (a.id) {
      case 'jinwoo:shadow-extraction':
        return this.remnants.some((r) => r.life > 0) && this.balls.length < 9
          ? null
          : 'EXTRACTION · BREAK A BLOCK FIRST / FREE A COMPANION SLOT';
      case 'jinwoo:shadow-exchange':
        return this.balls.some((b) => b.origin === 'jinwoo:shadow-extraction' && b.life > 0) &&
          this.balls.some((b) => !b.origin)
          ? null
          : 'EXCHANGE · AN ACTIVE EXTRACTED SHADOW IS REQUIRED';
      case 'denji:chainsaw-transformation':
        return this.bloodReserve >= 10 ? null : 'PULL CORD · COLLECT BLOOD TOKENS FIRST';
      case 'denji:chainsaw-rush':
        return this.statuses.chainsaw > 0 && this.bloodReserve >= 5
          ? null
          : 'CHAINSAW RUSH · NEED ACTIVE FORM / 5 BLOOD';
      case 'denji:blood-consumption':
        return this.bloodReserve >= 30 && this.lives < 7
          ? null
          : 'RECOVERY · NEED 30 BLOOD / BELOW LIFE CAP';
      case 'power:blood-spear':
        return this.bloodReserve >= 12 ? null : 'BLOOD SPEAR · NEED 12 BLOOD';
      case 'power:blood-hammer':
        return this.bloodReserve >= 20 && this.nearbyStrike(100)
          ? null
          : 'BLOOD HAMMER · NEED 20 BLOOD / CLOSE BALL';
      case 'aki-hayakawa:curse-devil-contract':
        return this.curseCharges > 0 && this.nearbyStrike(130)
          ? null
          : 'CURSE · NEED CONTRACT USE / CLOSE BALL';
      case 'kishibe:close-quarters-combat':
        return this.nearbyStrike(75) ? null : 'CLOSE COMBAT · MOVE A BALL WITHIN STRIKING RANGE';
      case 'himeno:ghost-devil-contract':
        return this.balls.length ? null : 'GHOST · NEED AN ACTIVE BALL';
      case 'rem:healing-magic':
        return this.lives < 7 ? null : 'HEALING · ALREADY AT LIFE CAP';
      case 'emilia:ice-brand-arts':
        return this.balls.some((ball) =>
          this.bricks.some(
            (b) => b.hp > 0 && Math.hypot(ball.x - b.x - b.w / 2, ball.y - b.y - b.h / 2) <= 100,
          ),
        )
          ? null
          : 'ICE BRAND ARTS · A BALL MUST BE WITHIN SWORD RANGE OF A BLOCK';
      case 'law:shambles':
        return this.shamblesPair() ? null : 'SHAMBLES · TWO BALLS MUST BE WITHIN ROOM RANGE';
      default:
        return null;
    }
  }
  private shamblesPair(): [Ball, Ball] | null {
    const first = [...this.balls].sort((a, b) => b.y - a.y)[0];
    const second =
      first &&
      this.balls.find((b) => b.id !== first.id && Math.hypot(b.x - first.x, b.y - first.y) <= 300);
    return first && second ? [first, second] : null;
  }
  private applyFranchiseAbility(a: Ability, x: number, y: number): boolean {
    switch (a.id) {
      case 'power:blood-spear':
        this.bloodReserve -= 12;
        this.addTechniqueShot(a, this.paddle.x, 530, x, y, 0, 640, a.damage, 12);
        return true;
      case 'power:blood-hammer': {
        this.bloodReserve -= 20;
        const { ball, brick } = this.nearbyStrike(100)!;
        this.hitBrick(brick, a.damage);
        this.fx(
          'hammer',
          ball.x,
          ball.y,
          30,
          a.color,
          0.45,
          brick.x + brick.w / 2,
          brick.y + brick.h / 2,
        );
        return true;
      }
      case 'aki-hayakawa:curse-devil-contract': {
        const { ball, brick } = this.nearbyStrike(130)!;
        const marks = (this.curseMarks[brick.id] ?? 0) + 1;
        this.hitBrick(brick, a.damage);
        if (brick.hp > 0) this.curseMarks[brick.id] = marks;
        this.fx(
          'slash',
          ball.x,
          ball.y,
          12,
          a.color,
          0.35,
          brick.x + brick.w / 2,
          brick.y + brick.h / 2,
        );
        if (marks === 3) {
          this.curseCharges--;
          delete this.curseMarks[brick.id];
          if (brick.hp > 0) this.hitBrick(brick, 70);
          this.fx('curse', brick.x + brick.w / 2, brick.y + brick.h / 2, 45, a.color, 0.8);
        }
        return true;
      }
      case 'aki-hayakawa:future-devil-contract':
        this.statuses.foresight = a.duration;
        return true;
      case 'himeno:ghost-devil-contract': {
        const ball = [...this.balls].sort((a, b) => b.y - a.y)[0];
        this.shields = this.shields.slice(-7);
        this.shields.push({
          ability: a.id,
          x: ball.x,
          y: ball.y + 40,
          width: 140,
          life: a.duration,
          hits: 2,
          ballId: ball.id,
        });
        return true;
      }
      case 'kishibe:knife-throw':
        this.addTechniqueShot(a, this.paddle.x, 530, x, y, 0, 900, a.damage, 10);
        return true;
      case 'kishibe:close-quarters-combat': {
        const { ball, brick } = this.nearbyStrike(75)!;
        this.hitBrick(brick, a.damage);
        ball.vy = Math.max(-700, ball.vy - 220);
        this.fx('impact', ball.x, ball.y, 30, a.color, 0.35);
        return true;
      }
      case 'subaru:shamak':
        this.statuses.smokescreen = a.duration;
        return true;
      case 'emilia:ice-brand-arts': {
        const ball = this.balls.filter((ball) =>
          this.bricks.some(
            (b) => b.hp > 0 && Math.hypot(ball.x - b.x - b.w / 2, ball.y - b.y - b.h / 2) <= 100,
          ),
        )[0];
        for (let i = 0; i < 3; i++) {
          const target = this.bricks
            .filter(
              (b) => b.hp > 0 && Math.hypot(ball.x - b.x - b.w / 2, ball.y - b.y - b.h / 2) <= 100,
            )
            .sort((a, b) => a.hp - b.hp)[0];
          if (!target) break;
          this.hitBrick(target, a.damage / 3);
          this.fx(
            'slash',
            ball.x,
            ball.y,
            14,
            a.color,
            0.35,
            target.x + target.w / 2,
            target.y + target.h / 2,
          );
        }
        return true;
      }
      case 'emilia:huma':
      case 'beatrice:barrier-conjuration':
        this.shields = this.shields.slice(-7);
        this.shields.push({
          ability: a.id,
          x: this.paddle.x,
          y: 500,
          width: a.radius * 2,
          life: a.duration,
          hits: a.owner === 'emilia' ? 3 : 2,
        });
        return true;
      case 'rem:morningstar': {
        const length = Math.max(1, Math.hypot(x - this.paddle.x, y - 530));
        this.addTechniqueShot(a, this.paddle.x, 530, x, y, 0, 700, a.damage, 18);
        const shot = this.techniqueShots.at(-1);
        if (shot?.ability === a.id) {
          shot.radius = 18;
          shot.returning = false;
          shot.hitIds = [];
          shot.vx = ((x - this.paddle.x) / length) * 700;
          shot.vy = ((y - 530) / length) * 700;
        }
        return true;
      }
      case 'rem:healing-magic':
        this.lives = Math.min(7, this.lives + 1);
        return true;
      case 'ram:fura':
        this.addTechniqueShot(a, this.paddle.x, 530, x, y, 0, 820, a.damage, 12);
        return true;
      case 'ram:el-fura':
        this.line(this.paddle.x, 550, x, y, 14, a.damage);
        this.fx('slash', this.paddle.x, 550, 14, a.color, 0.35, x, y);
        this.statuses.fatigue = 2;
        return true;
      case 'beatrice:minya':
        this.addTechniqueShot(a, this.paddle.x, 530, x, y, 0, 560, a.damage, 12);
        return true;
      case 'cha-hae-in:sword-dance':
        this.flowSequences = this.flowSequences.slice(-7);
        this.flowSequences.push({ ability: a.id, x, y, step: 0, timer: 0, hit: [] });
        return true;
      case 'cha-hae-in:sword-of-light':
        this.line(this.paddle.x, 550, x, y, 12, a.damage);
        this.fx('slash', this.paddle.x, 550, 12, a.color, 0.35, x, y);
        return true;
      case 'choi-jong-in:flame-spear':
        for (const offset of [-65, 0, 65])
          this.addTechniqueShot(
            a,
            this.paddle.x + offset * 0.3,
            530,
            x + offset,
            y,
            0,
            590,
            a.damage,
            18,
          );
        return true;
      case 'choi-jong-in:flame-prison':
        this.zones = this.zones.slice(-99);
        this.zones.push({ ability: a.id, x, y, r: a.radius, life: a.duration, tick: 0, delay: 0 });
        return true;
      case 'baek-yoonho:beast-transformation':
        this.statuses.beast = a.duration;
        return true;
      case 'baek-yoonho:eyes-of-the-beast':
        this.statuses.appraisal = a.duration;
        return true;
      case 'igris:swordsmanship':
        for (const offset of [-14, 14]) {
          this.line(this.paddle.x + offset, 550, x + offset, y, 10, a.damage / 2);
          this.fx('slash', this.paddle.x + offset, 550, 10, a.color, 0.4, x + offset, y);
        }
        return true;
      case 'igris:ruler-s-hand':
        this.telekinesis = { x, y, life: 1, strength: 240 };
        return true;
      case 'jinwoo:shadow-extraction': {
        const available = Math.min(3, 9 - this.balls.length);
        const remains = this.remnants.filter((r) => r.life > 0).slice(-available);
        for (const r of remains)
          this.newBall(r.x, clamp(r.y + 20, 100, 510), (this.random() - 0.5) * 300, -300, 6, a.id);
        const used = new Set(remains.map((r) => r.id));
        this.remnants = this.remnants.filter((r) => !used.has(r.id));
        return true;
      }
      case 'jinwoo:shadow-exchange': {
        const ball = this.balls.filter((b) => !b.origin).sort((a, b) => b.y - a.y)[0];
        const shadow = this.balls.find(
          (b) => b.origin === 'jinwoo:shadow-extraction' && b.life > 0,
        )!;
        [ball.x, shadow.x] = [shadow.x, ball.x];
        [ball.y, shadow.y] = [shadow.y, ball.y];
        this.fx('teleport', ball.x, ball.y, 50, a.color, 0.5);
        this.fx('teleport', shadow.x, shadow.y, 50, a.color, 0.5);
        return true;
      }
      case 'jinwoo:ruler-s-authority':
        this.telekinesis = { x, y, life: 2 };
        return true;
      case 'denji:chainsaw-transformation':
        this.bloodReserve -= 10;
        this.statuses.chainsaw = a.duration;
        return true;
      case 'denji:chainsaw-rush':
        this.line(this.paddle.x, 550, x, y, 24, a.damage);
        this.bloodReserve = Math.max(0, this.bloodReserve - 5);
        this.fx('slash', this.paddle.x, 550, 24, a.color, 0.4, x, y);
        return true;
      case 'denji:blood-consumption':
        this.bloodReserve -= 30;
        this.lives = Math.min(7, this.lives + 1);
        return true;
      case 'naruto:rasenshuriken':
        this.addTechniqueShot(a, this.paddle.x, 530, x, y, 0, 650, a.damage, 75);
        return true;
      case 'piccolo:hellzone-grenade':
        for (let i = 0; i < 6; i++) {
          const angle = (i * Math.PI) / 3;
          this.addTechniqueShot(
            a,
            clamp(x + Math.cos(angle) * 120, 65, 1055),
            clamp(y + Math.sin(angle) * 90, 95, 500),
            x,
            y,
            0.8,
            520,
            a.damage / 2,
            24,
          );
        }
        return true;
      case 'tanjiro:water-breathing-constant-flux':
        this.flowSequences = this.flowSequences.slice(-7);
        this.flowSequences.push({ ability: a.id, x, y, step: 0, timer: 0, hit: [] });
        return true;
      case 'giyu:water-breathing-dead-calm':
        this.statuses.deadCalm = a.duration;
        return true;
      case 'law:gamma-knife': {
        const brick = this.target();
        if (brick) this.hitBrick(brick, a.damage);
        if (this.boss.hp > 0) this.hitBoss(a.damage);
        return true;
      }
      case 'law:shambles': {
        const [first, second] = this.shamblesPair()!;
        this.fx('domain', first.x, first.y, 300, a.color, 0.5);
        [first.x, second.x] = [second.x, first.x];
        [first.y, second.y] = [second.y, first.y];
        return true;
      }
      default:
        return false;
    }
  }
  private addTechniqueShot(
    a: Ability,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    windup: number,
    speed: number,
    damage: number,
    burst: number,
  ) {
    if (this.techniqueShots.length >= 48) return;
    const distance = Math.max(1, Math.hypot(targetX - x, targetY - y));
    this.techniqueShots.push({
      id: this.nextId++,
      ability: a.id,
      x,
      y,
      targetX,
      targetY,
      windup,
      speed,
      radius: 10,
      damage,
      burst,
      life: 3,
      vx: ((targetX - x) / distance) * speed,
      vy: ((targetY - y) / distance) * speed,
    });
  }
  private updateAuthoredTechniques(dt: number) {
    for (const s of this.shields) {
      s.life -= dt;
      if (s.ballId !== undefined) {
        const ball = this.balls.find((b) => b.id === s.ballId);
        if (ball) {
          s.x = ball.x;
          s.y = ball.y + 40;
        } else s.life = 0;
      }
    }
    for (const r of this.remnants) r.life -= dt;
    this.remnants = this.remnants.filter((r) => r.life > 0);
    for (const supply of this.bloodSupplies) {
      supply.life -= dt;
      supply.y += 125 * dt;
      if (
        supply.y > 535 &&
        supply.y < 575 &&
        Math.abs(supply.x - this.paddle.x) <= this.paddle.width / 2 + 12
      ) {
        this.bloodReserve = Math.min(100, this.bloodReserve + supply.amount);
        supply.life = 0;
        this.fx('heal', supply.x, supply.y, 24, '#e56d86', 0.3);
      }
    }
    this.bloodSupplies = this.bloodSupplies.filter((s) => s.life > 0 && s.y < 620);
    if (this.statuses.chainsaw > 0) {
      this.bloodReserve = Math.max(0, this.bloodReserve - 4 * dt);
      if (this.bloodReserve === 0) this.statuses.chainsaw = 0;
    }
    if (this.telekinesis) {
      this.telekinesis.life -= dt;
      const target = this.telekinesis;
      const ball = [...this.balls].sort(
        (a, b) =>
          Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y),
      )[0];
      if (ball) {
        const distance = Math.max(1, Math.hypot(ball.x - target.x, ball.y - target.y));
        ball.vx = clamp(
          ball.vx + ((target.x - ball.x) / distance) * (target.strength ?? 450) * dt,
          -800,
          800,
        );
        ball.vy = clamp(
          ball.vy + ((target.y - ball.y) / distance) * (target.strength ?? 450) * dt,
          -800,
          800,
        );
      }
      if (target.life <= 0) this.telekinesis = null;
    }
    for (const flow of this.flowSequences) {
      flow.timer -= dt;
      const dance = flow.ability === 'cha-hae-in:sword-dance';
      const limit = dance ? 4 : 5;
      if (flow.timer > 0 || flow.step >= limit) continue;
      const a = abilityDatabase[flow.ability];
      const brick = this.bricks
        .filter(
          (b) =>
            b.hp > 0 &&
            !flow.hit.includes(b.id) &&
            Math.hypot(b.x + b.w / 2 - flow.x, b.y + b.h / 2 - flow.y) <= (dance ? 125 : 180),
        )
        .sort(
          (a, b) => Math.hypot(a.x - flow.x, a.y - flow.y) - Math.hypot(b.x - flow.x, b.y - flow.y),
        )[0];
      if (!brick) {
        flow.step = limit;
        continue;
      }
      this.fx(
        'chain',
        flow.x,
        flow.y,
        20 + flow.step * 8,
        a.color,
        0.4,
        brick.x + brick.w / 2,
        brick.y + brick.h / 2,
      );
      this.hitBrick(brick, a.damage * (dance ? 1 : 1 + flow.step * 0.3));
      flow.hit.push(brick.id);
      flow.x = brick.x + brick.w / 2;
      flow.y = brick.y + brick.h / 2;
      flow.step++;
      flow.timer = dance ? 0.12 : 0.22;
    }
    this.flowSequences = this.flowSequences.filter(
      (f) => f.step < (f.ability === 'cha-hae-in:sword-dance' ? 4 : 5),
    );
    for (const shot of this.techniqueShots) {
      shot.life -= dt;
      if (shot.life <= 0) continue;
      if (shot.windup > 0) {
        shot.windup -= dt;
        continue;
      }
      const px = shot.x,
        py = shot.y;
      if (shot.ability === 'rem:morningstar' && shot.returning) {
        const d = Math.max(1, Math.hypot(this.paddle.x - shot.x, 530 - shot.y));
        if (d < 20) {
          shot.life = 0;
          continue;
        }
        shot.vx = ((this.paddle.x - shot.x) / d) * 700;
        shot.vy = ((530 - shot.y) / d) * 700;
      }
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      if (shot.ability === 'rem:morningstar') {
        for (const b of this.bricks)
          if (
            b.hp > 0 &&
            !shot.hitIds!.includes(b.id) &&
            segmentDistance(b.x + b.w / 2, b.y + b.h / 2, px, py, shot.x, shot.y) <
              shot.radius + b.h / 2
          ) {
            this.hitBrick(b, shot.damage);
            shot.hitIds!.push(b.id);
          }
        if (
          this.boss.hp > 0 &&
          !shot.hitIds!.includes(0) &&
          segmentDistance(this.boss.x, 105, px, py, shot.x, shot.y) < 60
        ) {
          this.hitBoss(shot.damage);
          shot.hitIds!.push(0);
        }
        if (
          !shot.returning &&
          ((shot.targetX - shot.x) * shot.vx + (shot.targetY - shot.y) * shot.vy <= 0 ||
            shot.y < 100)
        )
          shot.returning = true;
        continue;
      }
      const brick = this.bricks.find(
        (b) =>
          b.hp > 0 &&
          segmentDistance(b.x + b.w / 2, b.y + b.h / 2, px, py, shot.x, shot.y) <
            shot.radius + Math.min(b.w, b.h) / 2,
      );
      const bossHit =
        this.boss.hp > 0 &&
        segmentDistance(this.boss.x, 105, px, py, shot.x, shot.y) < shot.radius + 45;
      if (brick || bossHit) {
        const x = brick ? brick.x + brick.w / 2 : this.boss.x,
          y = brick ? brick.y + brick.h / 2 : 105;
        this.area(x, y, shot.burst, shot.damage);
        this.fx('explosion', x, y, shot.burst, abilityDatabase[shot.ability].color, 0.4);
        shot.life = 0;
        if (shot.ability === 'beatrice:minya' && !shot.fragment) {
          for (const angle of [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6]) {
            const before = this.techniqueShots.length;
            this.addTechniqueShot(
              abilityDatabase[shot.ability],
              x + Math.cos(angle) * 35,
              y + Math.sin(angle) * 35,
              x + Math.cos(angle) * 250,
              y + Math.sin(angle) * 250,
              0,
              400,
              shot.damage * 0.4,
              12,
            );
            if (this.techniqueShots.length > before) this.techniqueShots.at(-1)!.fragment = true;
          }
        }
      }
    }
    this.techniqueShots = this.techniqueShots.filter(
      (s) => s.life > 0 && s.x > 0 && s.x < 1120 && s.y > 50 && s.y < 650,
    );
    this.bricks = this.bricks.filter((b) => b.hp > 0);
  }
  /** Authored game-specific mechanics. Canon and the brick/ball analogies remain separate. */
  private applyJjkAbility(a: Ability, x: number, y: number): boolean {
    switch (a.id) {
      case 'yuji:divergent-fist': {
        const brick = this.bricks
          .filter((b) => b.hp > 0)
          .sort((a, b) => b.y - a.y || a.id - b.id)[0];
        if (brick) {
          this.hitBrick(brick, a.damage);
          this.delayedImpacts.push({ brickId: brick.id, delay: 0.35, damage: 12, color: a.color });
        }
        return true;
      }
      case 'yuji:black-flash':
        this.statuses.blackFlash = 0.25;
        return true;
      case 'megumi:divine-dogs':
        this.newBall(this.paddle.x, 510, 0, -380, a.duration);
        return true;
      case 'yuta:rika':
        this.newBall(this.paddle.x, 510, 180, -410, a.duration);
        return true;
      case 'megumi:chimera-shadow-garden':
        this.zones.push({ ability: a.id, x, y, r: a.radius, life: a.duration, tick: 0, delay: 0 });
        return true;
      case 'mahito:idle-transfiguration': {
        const brick = this.bricks
          .filter((b) => b.hp > 0)
          .sort((a, b) => b.y - a.y || a.id - b.id)[0];
        if (brick) this.hitBrick(brick, a.damage);
        return true;
      }
      case 'mahito:soul-multiplicity':
        this.line(this.paddle.x, 550, x, y, 32, a.damage);
        this.fx('chain', this.paddle.x, 550, 32, a.color, 0.7, x, y);
        return true;
      case 'toji:inverted-spear-of-heaven':
        this.line(this.paddle.x, 550, x, y, 12, a.damage);
        this.bullets = this.bullets.filter(
          (b) => segmentDistance(b.x, b.y, this.paddle.x, 550, x, y) > 20,
        );
        this.fx('slash', this.paddle.x, 550, 12, a.color, 0.5, x, y);
        return true;
      default:
        return false;
    }
  }
  private updateZones(dt: number) {
    for (const z of this.zones) {
      z.life -= dt;
      z.tick -= dt;
      z.delay -= dt;
      if (z.life <= 0 || z.delay > 0) continue;
      if (z.tick <= 0) {
        z.tick = 0.65;
        const a = abilityDatabase[z.ability];
        if (a.id === 'megumi:chimera-shadow-garden') {
          // Three manifestations in four seconds; no field damage/sure-hit.
          z.tick = 1.4;
          this.newBall(
            clamp(this.paddle.x + (this.random() - 0.5) * 100, 70, 1050),
            510,
            (this.random() - 0.5) * 300,
            -340,
            4,
          );
          this.fx('summon', this.paddle.x, 510, 60, a.color, 0.5);
          continue;
        }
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
