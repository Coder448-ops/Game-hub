import { MotionTrails } from '../engine/CanvasFX';
import { abilityDatabase, characterById } from '../database/catalog';
import { ballIdentityById } from '../database/ballRoster';
import { saves } from '../platform/SaveStore';
import type { AnimeBallWorld, BallActor } from './AnimeBallWorld';

/** Sphere-only renderer: a rotating clipped face texture and circular effects; no limb geometry. */
export class AnimeBallRenderer {
  private ctx: CanvasRenderingContext2D;
  private trails = new MotionTrails();
  private images = new Map<string, HTMLImageElement>();
  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = 1120;
    canvas.height = 650;
    this.ctx = canvas.getContext('2d')!;
    for (const entry of Object.values(ballIdentityById)) {
      const image = new Image();
      image.src = entry.sphereArt;
      this.images.set(entry.character, image);
    }
  }
  render(w: AnimeBallWorld) {
    const c = this.ctx;
    c.clearRect(0, 0, 1120, 650);
    const bg = c.createLinearGradient(0, 0, 0, 650);
    bg.addColorStop(0, '#0c1022');
    bg.addColorStop(1, '#182338');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1120, 650);
    c.strokeStyle = '#98aeed0b';
    c.lineWidth = 1;
    for (let x = 80; x < 1080; x += 40) {
      c.beginPath();
      c.moveTo(x, 125);
      c.lineTo(x, 585);
      c.stroke();
    }
    for (let y = 145; y < 585; y += 40) {
      c.beginPath();
      c.moveTo(60, y);
      c.lineTo(1060, y);
      c.stroke();
    }
    c.textAlign = 'center';
    c.fillStyle = '#a8bbe51c';
    c.font = '800 55px Outfit, sans-serif';
    c.fillText('SPHERE / ZERO', 560, 300);
    c.font = '11px Inter, sans-serif';
    c.fillStyle = '#8995b5';
    c.fillText(
      'AUTONOMOUS PHYSICS LAB  /  TWO REVIEWED BALL DESIGNS  /  ROSTER EXPANSION PENDING',
      560,
      632,
    );
    for (const s of w.surfaces) {
      const colors = {
        wall: '#252d48',
        floor: '#303852',
        platform: '#364263',
        ice: '#50818e',
        rubber: '#735b92',
        ramp: '#46536e',
      };
      if (s.kind === 'wall' || s.kind === 'floor') {
        c.fillStyle = '#586987';
        const p = s.body.position;
        if (s.kind === 'floor') c.fillRect(54, 585, 1012, 5);
        else if (p.y < 125) c.fillRect(54, 120, 1012, 5);
        else if (p.x < 60) c.fillRect(54, 125, 6, 460);
        else c.fillRect(1060, 125, 6, 460);
        continue;
      }
      const v = s.body.vertices;
      c.beginPath();
      c.moveTo(v[0].x, v[0].y);
      for (const p of v.slice(1)) c.lineTo(p.x, p.y);
      c.closePath();
      c.fillStyle = colors[s.kind];
      c.fill();
      c.strokeStyle = s.kind === 'rubber' ? '#bf91ee' : s.kind === 'ice' ? '#92daea' : '#5d6d95';
      c.lineWidth = 2;
      c.stroke();
      if (s.kind === 'ice' || s.kind === 'rubber') {
        c.font = '9px Inter, sans-serif';
        c.fillStyle = '#d9e5ff';
        c.fillText(s.kind.toUpperCase(), s.body.position.x, s.body.position.y + 4);
      }
    }
    c.save();
    c.beginPath();
    c.rect(60, 125, 1000, 460);
    c.clip();
    for (const field of w.fields) {
      const a = abilityDatabase[field.ability];
      this.ring(field.x, field.y, field.radius, a.color, 0.12);
      this.ring(field.x, field.y, field.radius * (0.65 + Math.sin(w.time * 5) * 0.1), a.color, 0.2);
    }
    for (const shot of w.shots) {
      const a = abilityDatabase[shot.ability];
      c.strokeStyle = a.color;
      c.lineWidth = shot.radius;
      c.globalAlpha = 0.2;
      c.beginPath();
      c.moveTo(shot.x - shot.vx * 0.08, shot.y - shot.vy * 0.08);
      c.lineTo(shot.x, shot.y);
      c.stroke();
      c.globalAlpha = 1;
      const glow = c.createRadialGradient(shot.x, shot.y, 0, shot.x, shot.y, shot.radius);
      glow.addColorStop(0, '#fff');
      glow.addColorStop(0.4, a.color);
      glow.addColorStop(1, `${a.color}00`);
      c.fillStyle = glow;
      c.beginPath();
      c.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
      c.fill();
    }
    if (saves.data.settings.effects) {
      for (const f of w.fighters)
        this.trails.draw(
          c,
          f.id,
          f.body.position.x,
          f.body.position.y,
          w.time,
          characterById[f.character].appearance.accent,
          18,
        );
      this.trails.prune(w.fighters.map((f) => f.id));
    }
    for (const f of w.fighters) this.ball(f, w);
    for (const v of w.visuals) {
      if (!saves.data.settings.effects && ['hit', 'bounce'].includes(v.kind)) continue;
      const alpha = Math.max(0, v.life / v.maxLife);
      c.globalAlpha = alpha;
      c.strokeStyle = v.color;
      c.fillStyle = v.color;
      c.lineWidth = v.kind === 'beam' ? Math.max(3, v.radius * alpha) : 2;
      if (v.kind === 'beam') {
        c.beginPath();
        c.moveTo(v.x, v.y);
        c.lineTo(v.endX!, v.endY!);
        c.stroke();
        c.lineWidth = 2;
        c.strokeStyle = '#fff';
        c.stroke();
      } else if (v.kind === 'charge') {
        c.setLineDash([5, 9]);
        this.ring(v.x, v.y, v.radius * (1.3 - alpha * 0.3), v.color, alpha * 0.7);
        c.setLineDash([]);
      } else this.ring(v.x, v.y, v.radius * (1 - alpha * 0.65), v.color, alpha * 0.7);
      if (v.text) {
        c.globalAlpha = alpha;
        c.font = 'bold 16px Inter, sans-serif';
        c.textAlign = 'center';
        c.fillText(v.text, v.x, v.y - 48 - (1 - alpha) * 20);
      }
      c.globalAlpha = 1;
    }
    c.restore();
    w.fighters.forEach((f, i) => this.health(f, i));
    c.textAlign = 'center';
    c.font = 'bold 20px Outfit, sans-serif';
    c.fillStyle = '#e2e8ff';
    c.fillText(`${Math.max(0, 120 - Math.floor(w.time))}s`, 560, 49);
    c.font = '10px Inter, sans-serif';
    c.fillStyle = '#95a7c9';
    c.fillText('AI vs AI', 560, 68);
    if (w.phase === 'countdown') {
      c.fillStyle = '#080d1b99';
      c.fillRect(60, 125, 1000, 460);
      c.fillStyle = '#c4b4ff';
      c.font = '12px Inter, sans-serif';
      c.fillText('READY · AUTONOMOUS BATTLE', 560, 275);
      c.fillStyle = '#fff';
      c.font = '800 90px Outfit, sans-serif';
      c.fillText(String(Math.ceil(w.countdown) || 1), 560, 370);
      c.font = '14px Inter, sans-serif';
      c.fillStyle = '#bdcbe4';
      c.fillText('No movement or combat inputs. Watch both balls decide.', 560, 411);
    }
  }
  private ring(x: number, y: number, r: number, color: string, alpha: number) {
    const c = this.ctx;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  private ball(f: BallActor, w: AnimeBallWorld) {
    const c = this.ctx,
      p = f.body.position,
      r = f.radius,
      color = characterById[f.character].appearance.accent;
    c.save();
    c.globalAlpha = f.dead ? 0.25 : 1;
    c.fillStyle = '#0005';
    c.beginPath();
    c.ellipse(p.x, 582, r * 0.9, 5, 0, 0, Math.PI * 2);
    c.fill();
    if (f.statuses.barrier > 0) this.ring(p.x, p.y, r + 10, '#a8dcff', 0.8);
    if (f.statuses.instinct > 0) {
      this.ring(p.x, p.y, r + 9, '#e0edff', 0.8);
      this.ring(p.x, p.y, r + 14 + Math.sin(w.time * 8) * 2, '#e0edff', 0.4);
    }
    c.save();
    c.translate(p.x, p.y);
    c.rotate(f.body.angle);
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.clip();
    const img = this.images.get(f.character);
    if (img?.complete && img.naturalWidth) c.drawImage(img, -r, -r, r * 2, r * 2);
    else {
      c.fillStyle = '#18213a';
      c.fillRect(-r, -r, r * 2, r * 2);
      c.fillStyle = '#fff';
      c.font = '10px Inter';
      c.fillText('Loading', 0, 3);
    }
    c.restore();
    const shade = c.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.15, p.x, p.y, r);
    shade.addColorStop(0, '#ffffff14');
    shade.addColorStop(0.7, '#00000000');
    shade.addColorStop(1, '#050a2055');
    c.fillStyle = shade;
    c.beginPath();
    c.arc(p.x, p.y, r, 0, Math.PI * 2);
    c.fill();
    this.ring(p.x, p.y, r, color, 0.8);
    if (f.statuses.flash > 0) this.ring(p.x, p.y, r + 3, '#fff', 1);
    c.font = '10px Inter, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#dce6ff';
    c.fillText(f.name, p.x, p.y - r - 14);
    if (f.casting > 0) {
      const a = abilityDatabase[f.lastAbility];
      c.fillStyle = a.color;
      c.font = 'bold 11px Inter, sans-serif';
      c.fillText(a.name, p.x, p.y + r + 20);
      if (a.effect === 'beam' || a.effect === 'bomb') {
        c.save();
        c.globalAlpha = 0.3;
        c.setLineDash([5, 8]);
        c.strokeStyle = a.color;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(f.aim.x, f.aim.y);
        c.stroke();
        c.restore();
      }
    }
    c.restore();
  }
  private health(f: BallActor, index: number) {
    const c = this.ctx,
      x = index ? 690 : 80,
      y = 36,
      width = 350;
    c.fillStyle = '#ffffff0e';
    c.fillRect(x, y, width, 9);
    c.fillStyle = characterById[f.character].appearance.accent;
    c.fillRect(x, y, (width * f.hp) / f.maxHp, 9);
    c.fillStyle = '#ffffff10';
    c.fillRect(x, y + 12, width, 3);
    c.fillStyle = '#73cde8';
    c.fillRect(x, y + 12, (width * f.energy) / 100, 3);
    c.textAlign = index ? 'right' : 'left';
    const labelX = index ? x + width : x;
    c.fillStyle = '#eef1ff';
    c.font = 'bold 16px Outfit, sans-serif';
    c.fillText(f.name, labelX, 27);
    c.font = '10px Inter, sans-serif';
    c.fillStyle = '#99aacb';
    c.fillText(
      `${Math.ceil(f.hp)} / ${f.maxHp} HP   ·   ${f.casts} casts   ·   ${f.impacts} impacts`,
      labelX,
      65,
    );
    const labels: Record<string, string> = {
      barrier: 'BARRIER',
      instinct: 'INSTINCT',
      stun: 'STUNNED',
      slow: 'SLOWED',
      boost: 'BOOST',
    };
    const active = Object.entries(f.statuses).filter(([key, time]) => labels[key] && time > 0);
    c.fillStyle = active.some(([key]) => key === 'stun') ? '#f4a7c0' : '#86dfd4';
    c.fillText(
      active.map(([key, time]) => `${labels[key]} ${time.toFixed(1)}s`).join(' · ') ||
        `${Math.floor(f.energy)} ENERGY`,
      labelX,
      84,
    );
  }
}
