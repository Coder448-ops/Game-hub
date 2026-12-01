import { MotionTrails, sparks } from '../engine/CanvasFX';
import { saves } from '../platform/SaveStore';
import { keyLabel } from '../input/bindings';
import type { BreakoutGame } from './BreakoutGame';
import { abilityDatabase } from '../database/catalog';
import { rarityColors } from '../database/drops';
export class BreakoutRenderer {
  ctx: CanvasRenderingContext2D;
  private trails = new MotionTrails();
  constructor(public canvas: HTMLCanvasElement) {
    canvas.width = 1120;
    canvas.height = 650;
    this.ctx = canvas.getContext('2d')!;
  }
  render(g: BreakoutGame) {
    const c = this.ctx;
    const bg = c.createLinearGradient(0, 0, 1120, 650);
    bg.addColorStop(0, '#17172c');
    bg.addColorStop(0.6, '#0d1526');
    bg.addColorStop(1, '#181329');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1120, 650);
    c.strokeStyle = '#8882c110';
    c.lineWidth = 1;
    for (let x = 60; x < 1100; x += 40) {
      c.beginPath();
      c.moveTo(x, 115);
      c.lineTo(x, 600);
      c.stroke();
    }
    for (let y = 130; y < 600; y += 40) {
      c.beginPath();
      c.moveTo(55, y);
      c.lineTo(1065, y);
      c.stroke();
    }
    c.strokeStyle = '#8174bb55';
    c.strokeRect(52, 90, 1016, 515);
    const colors = [
      '#a68ced',
      '#7ca8e9',
      '#76d0cd',
      '#e598ad',
      '#efb77d',
      '#a5d1a5',
      '#ba99d4',
      '#94b6d8',
    ];
    c.save();
    if (saves.data.settings.effects) {
      const impact = g.effects.find((e) => e.kind === 'explosion' && e.maxLife - e.life < 0.15);
      if (impact) c.translate(Math.sin(g.time * 117) * 3, Math.cos(g.time * 139) * 3);
    }
    for (const b of g.bricks) {
      const color = colors[b.row % 8];
      c.fillStyle =
        b.kind === 'explosive' ? '#f3a56a44' : b.kind === 'armored' ? '#a4c9e548' : color + '38';
      c.fillRect(b.x, b.y, b.w, b.h);
      c.strokeStyle = color + 'aa';
      c.strokeRect(b.x, b.y, b.w, b.h);
      c.fillStyle = color;
      c.fillRect(b.x, b.y, b.w * Math.min(1, b.hp / b.maxHp), 3);
      if (b.kind === 'explosive') this.text('✦', b.x + b.w / 2, b.y + 17, 15, '#ffce98', 'center');
      if (b.kind === 'armored') {
        c.strokeStyle = '#b8d6ea88';
        c.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
      }
      if (b.maxHp > 35 && b.kind !== 'explosive')
        this.text(String(Math.ceil(b.hp)), b.x + b.w / 2, b.y + 17, 9, '#d7d1e5', 'center');
    }
    for (const z of g.zones) {
      const a = abilityDatabase[z.ability];
      c.fillStyle = a.color + '16';
      c.strokeStyle = a.color + '99';
      c.beginPath();
      c.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    if (g.boss.hp > 0) {
      const x = g.boss.x;
      if (g.launched && g.boss.fire < 0.6 && !(g.statuses.stun > 0) && !(g.statuses.ice > 0)) {
        c.save();
        c.strokeStyle = '#ff9cae66';
        c.lineWidth = 18;
        c.setLineDash([10, 15]);
        for (const angle of g.boss.hp < g.boss.maxHp * 0.5 ? [-0.35, 0, 0.35] : [0]) {
          c.beginPath();
          c.moveTo(x, 123);
          c.lineTo(x + Math.sin(angle) * 450, 560);
          c.stroke();
        }
        c.restore();
        this.text('INCOMING', x, 139, 10, '#ffadb7', 'center');
      }
      c.fillStyle = '#45263d';
      c.strokeStyle = '#f39ab6';
      c.fillRect(x - 65, 96, 130, 24);
      c.strokeRect(x - 65, 96, 130, 24);
      c.fillStyle = '#eb8ba7';
      c.fillRect(x - 65, 96, (130 * g.boss.hp) / g.boss.maxHp, 4);
      this.text(
        g.boss.hp < g.boss.maxHp * 0.5 ? 'GUARDIAN · ENRAGED' : 'GUARDIAN',
        x,
        113,
        9,
        '#f3c7d7',
        'center',
      );
    }
    const namedDrops = [...g.drops]
      .filter((d) => d.y > 350)
      .sort((a, b) => b.y - a.y)
      .slice(0, 2);
    for (const d of g.drops) {
      const a = abilityDatabase[d.ability],
        color = rarityColors[a.rarity];
      c.save();
      c.translate(d.x, d.y);
      c.rotate(Math.PI / 4);
      c.fillStyle = color + '44';
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.fillRect(-10, -10, 20, 20);
      c.strokeRect(-10, -10, 20, 20);
      c.restore();
      if (namedDrops.includes(d)) this.text(a.name, d.x, d.y + 28, 10, color, 'center');
    }
    this.trails.prune(g.balls.map((b) => b.id));
    for (const b of g.balls) {
      if (saves.data.settings.effects)
        this.trails.draw(
          c,
          b.id,
          b.x,
          b.y,
          g.time,
          g.statuses.erase > 0 ? '#d1a1ff' : '#99ceff',
          8,
        );
      c.strokeStyle = '#afc4f533';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045);
      c.lineTo(b.x, b.y);
      c.stroke();
      c.fillStyle = g.statuses.erase > 0 ? '#e4b7ff' : '#e7efff';
      c.shadowColor = '#aeb5ff';
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(b.x, b.y, 7, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    }
    for (const b of g.bullets) {
      c.fillStyle = '#f28ca9';
      c.beginPath();
      c.arc(b.x, b.y, 6, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#b399ee';
    c.shadowColor = '#a18ed7';
    c.shadowBlur = 12;
    c.beginPath();
    c.roundRect(g.paddle.x - g.paddle.width / 2, 550, g.paddle.width, 12, 6);
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#efe7ff';
    c.fillRect(g.paddle.x - g.paddle.width / 2 + 7, 552, g.paddle.width - 14, 2);
    if (g.statuses.barrier > 0) {
      c.strokeStyle = '#9be1f099';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(60, 598);
      c.lineTo(1060, 598);
      c.stroke();
    }
    if (g.statuses.reflect > 0) {
      c.strokeStyle = '#b8d3ff';
      c.beginPath();
      c.moveTo(g.paddle.x - g.paddle.width / 2, 508);
      c.lineTo(g.paddle.x + g.paddle.width / 2, 508);
      c.stroke();
    }
    for (const e of g.effects) {
      const t = 1 - e.life / e.maxLife;
      c.save();
      c.globalAlpha = Math.min(1, (e.life / e.maxLife) * 2);
      c.strokeStyle = e.color;
      c.lineWidth = 3;
      if (e.endX !== undefined) {
        c.lineWidth = e.kind === 'beam' ? Math.max(3, e.r) : 4;
        c.beginPath();
        c.moveTo(e.x, e.y);
        c.lineTo(e.endX, e.endY!);
        c.stroke();
      } else if (e.kind !== 'shatter') {
        c.beginPath();
        c.arc(e.x, e.y, Math.max(2, e.r * (0.3 + t)), 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
      if (saves.data.settings.effects && ['impact', 'shatter', 'explosion'].includes(e.kind))
        sparks(c, e.x, e.y, e.r, e.color, t, e.kind === 'shatter' ? 18 : 10);
    }
    c.restore();
    this.text('ANIME BREAKOUT', 32, 35, 16, '#d1c0f3');
    this.text(`STAGE ${g.stage}`, 560, 35, 17, '#e5dcf7', 'center');
    this.text(`♥ ${g.lives}     ${g.score.toLocaleString()} PTS`, 1085, 35, 15, '#d5cae6', 'right');
    this.text('GLOBAL ABILITY POOL · ALL 50 CHARACTERS · 7 RARITIES', 32, 65, 10, '#8a819f');
    this.text(`${Math.floor(g.energy)} ENERGY`, 1085, 65, 11, '#78bfd9', 'right');
    const progress = g.stageTotal ? 1 - g.bricks.length / g.stageTotal : 0;
    c.fillStyle = '#252941';
    c.fillRect(32, 79, 1056, 3);
    c.fillStyle = '#a6a1ec';
    c.fillRect(32, 79, 1056 * progress, 3);
    if (g.combo > 1) {
      this.text(`${g.combo} CHAIN`, 1025, 440, 22, '#e2c0ff', 'right');
      this.text(`×${g.multiplier} SCORE`, 1025, 463, 12, '#b5a2d3', 'right');
      c.fillStyle = '#b29ade';
      c.fillRect(925, 476, (100 * g.comboTime) / 4, 3);
    }
    const active = Object.entries(g.statuses)
      .filter(([, v]) => v > 0)
      .slice(0, 4);
    active.forEach(([name, v], i) =>
      this.text(`${name.toUpperCase()} ${v.toFixed(1)}s`, 77, 430 + i * 19, 11, '#abd4ed'),
    );
    if (g.messageTime > 0) this.text(g.message, 560, 440, 17, '#ddc9f5', 'center');
    if (!g.launched) {
      c.fillStyle = '#11101fe0';
      c.fillRect(300, 445, 520, 60);
      this.text(
        `MOVE ${keyLabel(saves.data.settings.bindings[0].move.left)} / ${keyLabel(saves.data.settings.bindings[0].move.right)} OR POINTER · ${keyLabel(saves.data.settings.bindings[0].slots[0])} / CLICK TO SERVE`,
        560,
        481,
        14,
        '#e8dbff',
        'center',
      );
    }
    this.text(
      'CHAIN BRICKS FOR MULTIPLIERS · AMBER BRICKS EXPLODE · CRYSTALS USE EVERY CHARACTER’S TECHNIQUES',
      560,
      630,
      10,
      '#8d82a5',
      'center',
    );
  }
  private text(
    s: string,
    x: number,
    y: number,
    size: number,
    color: string,
    align: CanvasTextAlign = 'left',
  ) {
    const c = this.ctx;
    c.font = `600 ${size}px Inter,sans-serif`;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(s, x, y);
  }
}
