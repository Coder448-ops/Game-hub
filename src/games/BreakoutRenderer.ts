import { serveVelocity } from './breakout/rally';
import { predictLanding } from './breakout/prediction';
import { MotionTrails, sparks } from '../engine/CanvasFX';
import { saves } from '../platform/SaveStore';
import { keyLabel } from '../input/bindings';
import type { BreakoutGame } from './BreakoutGame';
import { abilityDatabase, characters } from '../database/catalog';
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
      if (g.bricks.length <= 5) {
        c.strokeStyle = '#ffe0a8';
        c.lineWidth = 2;
        c.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
        c.lineWidth = 1;
      }
      if (g.curseMarks[b.id])
        this.text('Ⅰ'.repeat(g.curseMarks[b.id]), b.x + b.w - 5, b.y + 17, 11, '#d8eff0', 'right');
      if ((b.maxHp > 35 && b.kind !== 'explosive') || g.statuses.appraisal > 0)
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
      if (z.ability === 'choi-jong-in:flame-prison') {
        c.save();
        c.clip();
        c.lineWidth = 2;
        for (let offset = -z.r; offset < z.r; offset += 18) {
          c.beginPath();
          c.moveTo(z.x + offset, z.y - z.r);
          c.lineTo(z.x + offset, z.y + z.r);
          c.stroke();
          c.beginPath();
          c.moveTo(z.x - z.r, z.y + offset);
          c.lineTo(z.x + z.r, z.y + offset);
          c.stroke();
        }
        c.restore();
      }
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
    for (const r of g.remnants) {
      c.strokeStyle = '#ab8dff88';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(r.x, r.y, 16, 5, 0, 0, Math.PI * 2);
      c.stroke();
    }
    for (const token of g.bloodSupplies) {
      c.fillStyle = '#e56d86';
      c.beginPath();
      c.moveTo(token.x, token.y - 9);
      c.lineTo(token.x + 6, token.y + 3);
      c.arc(token.x, token.y + 3, 6, 0, Math.PI);
      c.closePath();
      c.fill();
    }
    for (const shot of g.techniqueShots) {
      const a = abilityDatabase[shot.ability];
      c.save();
      c.translate(shot.x, shot.y);
      if (shot.ability === 'naruto:rasenshuriken') {
        c.rotate(g.time * 18);
        c.strokeStyle = a.color;
        c.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          c.rotate(Math.PI / 2);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(24, 4);
          c.lineTo(9, 12);
          c.stroke();
        }
      }
      if (shot.ability === 'rem:morningstar') {
        c.strokeStyle = '#a6b5cf';
        c.lineWidth = 2;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(g.paddle.x - shot.x, 550 - shot.y);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = '#7c92ad';
        c.beginPath();
        for (let i = 0; i < 16; i++) {
          const angle = (i * Math.PI) / 8;
          const radius = i % 2 === 0 ? 20 : 11;
          c.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        }
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
        continue;
      }
      if (
        [
          'choi-jong-in:flame-spear',
          'ram:fura',
          'beatrice:minya',
          'power:blood-spear',
          'kishibe:knife-throw',
        ].includes(shot.ability)
      ) {
        c.rotate(Math.atan2(shot.vy, shot.vx));
        c.fillStyle = a.color;
        c.beginPath();
        c.moveTo(24, 0);
        c.lineTo(-12, -5);
        c.lineTo(-6, 0);
        c.lineTo(-12, 5);
        c.closePath();
        c.fill();
        c.restore();
        continue;
      }
      c.fillStyle = shot.windup > 0 ? '#f4dc8b' : a.color;
      c.shadowColor = a.color;
      c.shadowBlur = saves.data.settings.effects ? 14 : 0;
      c.beginPath();
      c.arc(0, 0, shot.radius, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    if (g.telekinesis) {
      c.strokeStyle = '#ab8dff';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(g.telekinesis.x, g.telekinesis.y, 28 + Math.sin(g.time * 8) * 6, 0, Math.PI * 2);
      c.stroke();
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
    if (!g.launched && g.balls[0]) {
      const velocity = serveVelocity(g.serveAim),
        ball = g.balls[0];
      c.save();
      c.strokeStyle = '#67e8c4';
      c.lineWidth = 2;
      c.setLineDash([5, 7]);
      c.beginPath();
      c.moveTo(ball.x, ball.y);
      c.lineTo(ball.x + velocity.vx * 0.5, ball.y + velocity.vy * 0.5);
      c.stroke();
      c.restore();
    }
    if (g.rescueReady) {
      c.strokeStyle = '#67e8c4';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(60, 612);
      c.lineTo(1060, 612);
      c.stroke();
      this.text('RALLY RESCUE READY', 1060, 602, 9, '#67e8c4', 'right');
    }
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
      c.fillStyle =
        b.origin === 'jinwoo:shadow-extraction'
          ? '#a77bed'
          : g.statuses.chainsaw > 0
            ? '#f19b6d'
            : g.statuses.erase > 0
              ? '#e4b7ff'
              : '#e7efff';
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
    for (const shield of g.shields) {
      if (shield.ability === 'himeno:ghost-devil-contract') {
        c.save();
        c.strokeStyle = '#9acbc4bb';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(shield.x - 25, shield.y + 12);
        c.lineTo(shield.x - 30, shield.y - 3);
        c.lineTo(shield.x - 18, shield.y + 1);
        for (let finger = 0; finger < 4; finger++) {
          const x = shield.x - 15 + finger * 10;
          c.lineTo(x, shield.y - 18 - (finger % 2) * 6);
          c.lineTo(x + 5, shield.y + 1);
        }
        c.lineTo(shield.x + 30, shield.y + 12);
        c.closePath();
        c.stroke();
        this.text(`GHOST · ${shield.hits}`, shield.x, shield.y + 28, 8, '#9acbc4', 'center');
        c.restore();
        continue;
      }
      c.strokeStyle = abilityDatabase[shield.ability].color;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(shield.x - shield.width / 2, shield.y + 8);
      c.lineTo(shield.x - shield.width / 2, shield.y);
      c.lineTo(shield.x + shield.width / 2, shield.y);
      c.lineTo(shield.x + shield.width / 2, shield.y + 8);
      c.stroke();
      this.text(
        `${shield.hits} HITS`,
        shield.x,
        shield.y - 9,
        9,
        abilityDatabase[shield.ability].color,
        'center',
      );
    }
    if (g.statuses.smokescreen > 0) {
      const smoke = c.createRadialGradient(g.paddle.x, 530, 10, g.paddle.x, 530, 140);
      smoke.addColorStop(0, '#65587d55');
      smoke.addColorStop(1, '#65587d00');
      c.fillStyle = smoke;
      c.fillRect(g.paddle.x - 140, 390, 280, 210);
      this.text('SHAMAK · TARGETING OBSCURED', g.paddle.x, 515, 9, '#c2b3dc', 'center');
    }
    if (g.statuses.appraisal > 0 || g.statuses.foresight > 0) {
      const ball = [...g.balls].filter((b) => b.vy > 0).sort((a, b) => b.y - a.y)[0];
      const x = ball ? predictLanding(ball, g.statuses.reflect > 0 ? 508 : 550) : null;
      if (x !== null) {
        c.strokeStyle = '#f0ddb0';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x - 12, 570);
        c.lineTo(x, 555);
        c.lineTo(x + 12, 570);
        c.stroke();
        this.text('PROJECTED · NO BLOCKS', x, 589, 8, '#f0ddb0', 'center');
      }
    }
    if (g.statuses.beast > 0) {
      c.strokeStyle = '#f0ddb0';
      c.lineWidth = 3;
      for (const dx of [-12, 0, 12]) {
        c.beginPath();
        c.moveTo(g.paddle.x + dx - 3, 545);
        c.lineTo(g.paddle.x + dx + 3, 532);
        c.stroke();
      }
    }
    if (g.statuses.deadCalm > 0) {
      c.strokeStyle = '#87d2ed88';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(g.paddle.x, 550, 95, Math.PI, Math.PI * 2);
      c.stroke();
    }
    if (g.statuses.chainsaw > 0) {
      c.strokeStyle = '#f19b6d';
      c.lineWidth = 3;
      for (let x = g.paddle.x - g.paddle.width / 2; x < g.paddle.x + g.paddle.width / 2; x += 12) {
        c.beginPath();
        c.moveTo(x, 548);
        c.lineTo(x + 6, 541);
        c.lineTo(x + 12, 548);
        c.stroke();
      }
    }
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
        // Flow sequences begin at the selected block. A first strike can have
        // coincident endpoints; a zero-length butt-capped path is invisible.
        const localStrike =
          (e.kind === 'chain' || e.kind === 'slash') && Math.hypot(e.endX - e.x, e.endY! - e.y) < 1;
        c.moveTo(e.x - (localStrike ? 16 : 0), e.y + (localStrike ? 10 : 0));
        c.lineTo(e.endX + (localStrike ? 16 : 0), e.endY! - (localStrike ? 10 : 0));
        c.stroke();
        if (e.kind === 'hammer') {
          c.fillStyle = e.color;
          c.fillRect(e.endX - 18, e.endY! - 9, 36, 18);
        }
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
    this.text(`GLOBAL POOL · ${characters.length} IDENTITIES · 7 RARITIES`, 32, 65, 10, '#8a819f');
    this.text(
      `BLOOD TOKENS ${Math.floor(g.bloodReserve)} / 100 · REMNANTS ${g.remnants.length}`,
      560,
      65,
      10,
      '#b79bd4',
      'center',
    );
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
    if (g.character === 'aki-hayakawa' || g.curseCharges < 3 || Object.keys(g.curseMarks).length)
      this.text(`CURSE · ${g.curseCharges} / 3 USES · ARCADE LIMIT`, 77, 405, 10, '#83bac9');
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
        `MOVE ${keyLabel(saves.data.settings.bindings[0].move.left)} / ${keyLabel(saves.data.settings.bindings[0].move.right)} OR POINTER · SPACE / ${keyLabel(saves.data.settings.bindings[0].slots[0])} / CLICK TO SERVE`,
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
