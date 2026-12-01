import { abilityDatabase, characterById } from '../database/catalog';
import { sparks, MotionTrails } from './CanvasFX';
import { saves } from '../platform/SaveStore';
import { WIDTH, HEIGHT } from './math';
import type { CombatWorld } from './CombatWorld';
import type { AnimeBallWorld } from '../games/AnimeBallWorld';
import type { Fighter } from './types';
export class ArenaRenderer {
  ctx: CanvasRenderingContext2D;
  private trails = new MotionTrails();
  private background = new Image();
  private sprites = new Map<string, HTMLImageElement>();
  private bg: HTMLCanvasElement | null = null;
  constructor(public canvas: HTMLCanvasElement) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.ctx = canvas.getContext('2d')!;
    this.background.src = './assets/arena-reactor.jpg';
    for (const id of ['gojo', 'goku']) {
      const i = new Image();
      i.src = `./assets/${id}.png`;
      this.sprites.set(id, i);
    }
  }
  render(w: CombatWorld) {
    const c = this.ctx;
    c.clearRect(0, 0, WIDTH, HEIGHT);
    c.fillStyle = '#111326';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    if (this.background.complete && this.background.naturalWidth) {
      if (!this.bg) {
        this.bg = document.createElement('canvas');
        this.bg.width = WIDTH;
        this.bg.height = HEIGHT;
        const b = this.bg.getContext('2d')!;
        b.globalAlpha = 0.5;
        b.drawImage(this.background, 0, 0, WIDTH, HEIGHT);
        const g = b.createLinearGradient(0, 0, 0, HEIGHT);
        g.addColorStop(0, '#10101ee6');
        g.addColorStop(0.3, '#10101e22');
        g.addColorStop(1, '#10101eb0');
        b.globalAlpha = 1;
        b.fillStyle = g;
        b.fillRect(0, 0, WIDTH, HEIGHT);
      }
      c.drawImage(this.bg, 0, 0);
    }
    c.strokeStyle = '#9d83e33b';
    c.lineWidth = 2;
    c.strokeRect(55, 115, 1010, 465);
    c.fillStyle = '#090b17aa';
    c.fillRect(0, 0, WIDTH, 95);
    c.fillRect(0, 600, WIDTH, 50);
    c.save();
    if (saves.data.settings.effects) {
      const hit = w.visuals.find(
        (v) => ['explosion', 'hit'].includes(v.kind) && v.maxLife - v.life < 0.12,
      );
      if (hit) {
        const power = (1 - (hit.maxLife - hit.life) / 0.12) * 4;
        c.translate(Math.sin(w.time * 139) * power, Math.cos(w.time * 117) * power);
      }
    }
    for (const field of w.fields) {
      const a = field.definition;
      c.save();
      c.fillStyle = a.color + '19';
      c.strokeStyle = a.color + '77';
      c.setLineDash([8, 6]);
      c.lineDashOffset = -w.time * 25;
      c.beginPath();
      c.ellipse(field.x, field.y, field.radius, field.radius * 0.72, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }
    for (const cast of w.casts) {
      const f = w.actor(cast.actor);
      if (!f) continue;
      const a = abilityDatabase[cast.ability];
      c.save();
      c.strokeStyle = a.color + '99';
      c.fillStyle = a.color + '18';
      c.setLineDash([6, 8]);
      if (a.effect === 'beam') {
        c.lineWidth = a.radius * 2;
        c.beginPath();
        c.moveTo(f.x, f.y);
        c.lineTo(f.x + Math.cos(cast.angle) * a.range, f.y + Math.sin(cast.angle) * a.range);
        c.stroke();
      } else {
        c.beginPath();
        c.arc(cast.x, cast.y, a.radius, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
      this.text(a.name.toUpperCase(), f.x, f.y - 115, 11, a.color, 'center');
    }
    for (const summon of w.summons) {
      const owner = w.actor(summon.owner);
      if (owner) {
        c.save();
        c.globalAlpha = 0.5;
        this.fighter({ ...owner, x: summon.x, y: summon.y }, w.time, 0.65, false);
        c.restore();
      }
    }
    for (const f of [...w.fighters].sort((a, b) => a.y - b.y))
      if (!f.dead) this.fighter(f, w.time, 1, true);
    for (const s of w.shots) {
      const a = abilityDatabase[s.ability];
      c.save();
      c.shadowColor = a.color;
      c.shadowBlur = 15;
      c.strokeStyle = a.color;
      c.lineWidth = s.radius * 1.2;
      c.beginPath();
      c.moveTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05);
      c.lineTo(s.x, s.y);
      c.stroke();
      c.fillStyle = '#fff';
      if (a.effect === 'disc' || a.effect === 'slash') {
        c.translate(s.x, s.y);
        c.rotate(w.time * 10);
        c.fillRect(-s.radius, -2, s.radius * 2, 4);
        c.fillRect(-2, -s.radius, 4, s.radius * 2);
      } else {
        c.beginPath();
        c.arc(s.x, s.y, s.radius * 0.6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
    for (const v of w.visuals) {
      const t = 1 - v.life / v.maxLife;
      c.save();
      c.globalAlpha = Math.min(1, (v.life / v.maxLife) * 2);
      c.strokeStyle = v.color;
      c.fillStyle = v.color;
      c.shadowColor = v.color;
      c.shadowBlur = 12;
      c.lineWidth = 3;
      if (['beam', 'lightning', 'rush', 'slash'].includes(v.kind)) {
        c.lineWidth = v.kind === 'beam' ? v.radius * 2 : 4;
        c.beginPath();
        c.moveTo(v.x, v.y);
        if (v.kind === 'lightning') {
          for (let i = 1; i < 8; i++)
            c.lineTo(
              v.x + (((v.endX ?? v.x) - v.x) * i) / 8 + (i % 2 ? 10 : -10),
              v.y + (((v.endY ?? v.y) - v.y) * i) / 8,
            );
        }
        c.lineTo(v.endX ?? v.x + 70, v.endY ?? v.y);
        c.stroke();
        if (v.kind === 'beam') {
          c.lineWidth = Math.max(2, v.radius * 0.6);
          c.strokeStyle = '#fff';
          c.stroke();
        }
      } else {
        c.beginPath();
        c.ellipse(
          v.x,
          v.y,
          Math.max(3, v.radius * (0.3 + t)),
          Math.max(3, v.radius * (0.3 + t) * 0.7),
          0,
          0,
          Math.PI * 2,
        );
        c.stroke();
        if (['explosion', 'hit', 'domain'].includes(v.kind)) {
          c.globalAlpha *= 0.15;
          c.fill();
        }
      }
      c.restore();
      if (saves.data.settings.effects && ['hit', 'explosion', 'ring', 'ko'].includes(v.kind))
        sparks(c, v.x, v.y, Math.min(125, v.radius), v.color, t, v.kind === 'ko' ? 28 : 14);
      if (v.text) this.text(v.text, v.x, v.y - 30 - t * 40, 17, '#fff', 'center');
    }
    const rally = (w as Partial<AnimeBallWorld>).rally;
    if (rally) {
      const target = w.actor(rally.target);
      c.save();
      if (saves.data.settings.effects)
        this.trails.draw(
          c,
          0,
          rally.x,
          rally.y,
          w.time,
          rally.chain >= 5 ? '#ffdb8b' : '#f3a6cb',
          15,
        );
      if (target && !target.dead) {
        const active = rally.wait <= 0,
          near = active && Math.hypot(target.x - rally.x, target.y - rally.y) < 130;
        const gap = Math.hypot(target.x - rally.x, target.y - rally.y);
        c.strokeStyle = near ? (gap <= 65 ? '#ffdf95' : '#9ee9ef') : '#ff9cae88';
        c.lineWidth = near ? 3 : 1;
        c.setLineDash([7, 5]);
        c.beginPath();
        c.arc(target.x, target.y, 130, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        c.lineWidth = 4;
        c.beginPath();
        c.arc(
          target.x,
          target.y,
          43,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * Math.max(0, 1 - gap / 400),
        );
        c.stroke();
        if (near) {
          c.globalAlpha = 0.12;
          c.beginPath();
          c.arc(target.x, target.y, 130, 0, Math.PI * 2);
          c.fillStyle = gap <= 65 ? '#ffdf95' : '#9ee9ef';
          c.fill();
          c.globalAlpha = 1;
        }
        this.text(
          near
            ? gap <= 65
              ? 'PERFECT WINDOW · +8 ENERGY'
              : 'RETURN NOW: DODGE / TECHNIQUE'
            : 'BALL TARGET',
          target.x,
          target.y + 58,
          9,
          near ? '#9ee9ef' : '#ff9cae',
          'center',
        );
      }
      c.strokeStyle = '#ffb7cd88';
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(rally.x - rally.vx * 0.06, rally.y - rally.vy * 0.06);
      c.lineTo(rally.x, rally.y);
      c.stroke();
      c.shadowColor = '#ff8fbc';
      c.shadowBlur = 24;
      c.fillStyle = '#fff0fa';
      c.beginPath();
      c.arc(rally.x, rally.y, 11, 0, Math.PI * 2);
      c.fill();
      c.restore();
      this.text(
        rally.wait > 0
          ? `SERVE IN ${rally.wait.toFixed(1)}s`
          : `RALLY ×${rally.chain} · ${rally.speed} SPEED · BEST ${(w as AnimeBallWorld).bestRally}`,
        560,
        103,
        10,
        '#e7aeca',
        'center',
      );
    }
    c.restore();
    const count = w.fighters.length;
    w.fighters.forEach((f, i) => {
      const x = 30 + i * (1060 / count);
      const width = 1000 / count;
      const color = characterById[f.character].appearance.accent;
      this.text(
        `${f.player === null ? 'CPU' : 'P' + (f.player + 1)} · ${f.name}`,
        x,
        28,
        13,
        color,
      );
      this.text(`${Math.ceil(f.hp)} / ${f.maxHp}`, x + width, 28, 10, '#b3aec8', 'right');
      c.fillStyle = '#27263e';
      c.fillRect(x, 39, width, 8);
      c.fillStyle = color;
      c.fillRect(x, 39, width * Math.max(0, f.hp / f.maxHp), 8);
      c.fillStyle = '#27263e';
      c.fillRect(x, 53, width, 4);
      c.fillStyle = '#6dc5e4';
      c.fillRect(x, 53, (width * f.energy) / 100, 4);
      this.text(
        `${Math.floor(f.energy)} ENERGY  ${f.dead ? '· K.O.' : f.casting > 0 ? '· CHANNELING' : f.statuses.barrier > 0 ? '· BARRIER' : f.statuses.stun > 0 ? '· IMMOBILIZED' : ''}`,
        x,
        75,
        9,
        '#8e8aa6',
      );
    });
    this.text(
      'RETURN THE BALL: DOUBLE-TAP DODGE OR CAST A TECHNIQUE INSIDE THE TARGET RING',
      30,
      627,
      10,
      '#827d9e',
    );
    this.text(
      `${Math.floor(w.time / 60)}:${Math.floor(w.time % 60)
        .toString()
        .padStart(2, '0')}  /  3:00`,
      1090,
      627,
      13,
      '#bfb2e0',
      'right',
    );
  }
  private fighter(f: Fighter, time: number, scale: number, labels: boolean) {
    const c = this.ctx,
      a = characterById[f.character].appearance;
    const img = this.sprites.get(f.character);
    c.save();
    c.translate(f.x, f.y);
    c.fillStyle = '#0006';
    c.beginPath();
    c.ellipse(0, 23, 28, 9, 0, 0, Math.PI * 2);
    c.fill();
    if (f.statuses.barrier > 0 || f.statuses.reflect > 0 || f.statuses.instinct > 0) {
      c.strokeStyle = a.accent + 'aa';
      c.lineWidth = 2;
      c.setLineDash([9, 4]);
      c.lineDashOffset = -time * 20;
      c.beginPath();
      c.ellipse(0, -14, 45, 64, 0, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
    }
    if (f.statuses.transform > 0) {
      c.fillStyle = a.accent + '22';
      c.beginPath();
      c.ellipse(0, -10, 50 + Math.sin(time * 15) * 3, 70, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (f.statuses.flash > 0) c.globalAlpha = 0.45;
    c.rotate(Math.max(-0.09, Math.min(0.09, f.vx / 5000)));
    c.scale(f.facing * scale, scale);
    const bob = Math.sin(time * (Math.abs(f.vx) > 20 ? 10 : 3)) * 2;
    if (img?.complete && img.naturalWidth) {
      const h = 118,
        ww = (img.naturalWidth / img.naturalHeight) * h;
      c.drawImage(img, -ww * 0.5, -h + 28 + bob, ww, h);
    } else {
      this.drawVectorBody(f, bob);
    }
    c.restore();
    if (labels) {
      c.fillStyle = '#101221';
      c.fillRect(f.x - 29, f.y - 108, 58, 4);
      c.fillStyle = a.accent;
      c.fillRect(f.x - 29, f.y - 108, (58 * f.hp) / f.maxHp, 4);
      this.text(
        f.player === null ? 'CPU' : 'P' + (f.player + 1),
        f.x,
        f.y - 115,
        10,
        a.accent,
        'center',
      );
    }
  }
  private drawVectorBody(f: Fighter, bob: number) {
    const c = this.ctx,
      a = characterById[f.character].appearance;
    c.translate(0, bob);
    c.fillStyle = a.coat;
    c.beginPath();
    c.moveTo(-15, -38);
    c.lineTo(15, -38);
    c.lineTo(23, 16);
    c.lineTo(9, 12);
    c.lineTo(0, 19);
    c.lineTo(-23, 16);
    c.closePath();
    c.fill();
    c.strokeStyle = a.accent + '88';
    c.stroke();
    c.fillStyle = '#242637';
    c.fillRect(-12, 10, 8, 20);
    c.fillRect(5, 10, 8, 20);
    c.fillStyle = ['piccolo', 'cell'].includes(f.character) ? '#78a56d' : a.skin;
    c.beginPath();
    c.arc(0, -54, 14, 0, Math.PI * 2);
    c.fill();
    if (a.feature !== 'bald') {
      c.fillStyle = a.hair;
      c.beginPath();
      c.moveTo(-17, -53);
      c.lineTo(-20, -75);
      c.lineTo(-7, -67);
      c.lineTo(0, -85);
      c.lineTo(8, -69);
      c.lineTo(23, -78);
      c.lineTo(15, -50);
      c.lineTo(4, -60);
      c.lineTo(-6, -48);
      c.closePath();
      c.fill();
    }
    c.strokeStyle = '#242636';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(4, -52);
    c.lineTo(12, -52);
    c.stroke();
    if (a.feature === 'headband') {
      c.fillStyle = '#748295';
      c.fillRect(-15, -63, 30, 5);
    }
    if (a.feature === 'strawhat') {
      c.fillStyle = '#d8b57a';
      c.beginPath();
      c.ellipse(0, -70, 25, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(-14, -81, 28, 11);
      c.fillStyle = '#c95a61';
      c.fillRect(-14, -73, 28, 3);
    }
    if (a.feature === 'horns') {
      c.fillStyle = '#ddd5ca';
      c.beginPath();
      c.moveTo(-13, -62);
      c.lineTo(-22, -91);
      c.lineTo(-5, -68);
      c.moveTo(11, -62);
      c.lineTo(22, -91);
      c.lineTo(5, -68);
      c.fill();
    }
    if (a.feature === 'sword') {
      c.strokeStyle = '#d1d4e6';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(18, -18);
      c.lineTo(41, -69);
      c.stroke();
    }
    if (a.feature === 'tattoos') {
      c.strokeStyle = '#2e2539';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-9, -51);
      c.lineTo(-3, -48);
      c.moveTo(3, -46);
      c.lineTo(8, -44);
      c.stroke();
    }
    if (a.feature === 'mask') {
      c.fillStyle = '#444257';
      c.fillRect(-13, -50, 27, 8);
    }
    c.strokeStyle = a.accent;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-2, -34);
    c.lineTo(-2, 12);
    c.stroke();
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
