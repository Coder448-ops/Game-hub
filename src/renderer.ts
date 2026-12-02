import { SIZE, EDGE, type Theme } from './config';
import { PhysicsWorld, type Impact } from './physics';
import { balls, skinById } from './roster';
const palettes: Record<Theme, [string, string, string, string]> = {
  neon: ['#101124', '#8370ff', '#62cffa', '#252640'],
  space: ['#0d1023', '#a698fa', '#e0c6ff', '#20263e'],
  cyber: ['#071d24', '#5ee3c4', '#7fc8ff', '#16404b'],
  minimal: ['#171b22', '#b2b8cd', '#dbe3f6', '#2e3540'],
};
export class ArenaRenderer {
  private ctx: CanvasRenderingContext2D;
  private images = new Map<string, HTMLImageElement>();
  private floors = new Map<string, HTMLCanvasElement>();
  private seen = 0;
  private lastWorld: PhysicsWorld | null = null;
  private shake = 0;
  private particles = Array.from({ length: 160 }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    born: -10,
    life: 0.4,
    color: '#fff',
  }));
  private particleCursor = 0;
  private histories = Array.from({ length: 8 }, () => ({
    xs: new Float64Array(32),
    ys: new Float64Array(32),
    count: 0,
    cursor: 0,
    last: -1,
  }));
  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = SIZE;
    canvas.height = SIZE;
    this.ctx = canvas.getContext('2d')!;
    for (const b of balls) {
      const image = new Image();
      image.src = b.image;
      this.images.set(b.id, image);
    }
  }
  reset() {
    this.seen = 0;
    this.shake = 0;
    this.lastWorld = null;
    for (const p of this.particles) p.born = -10;
    for (const h of this.histories) {
      h.count = 0;
      h.cursor = 0;
      h.last = -1;
    }
  }
  private floor(theme: Theme) {
    let floor = this.floors.get(theme);
    if (floor) return floor;
    floor = document.createElement('canvas');
    floor.width = SIZE;
    floor.height = SIZE;
    const c = floor.getContext('2d')!,
      [bg, violet, blue, line] = palettes[theme];
    c.fillStyle = bg;
    c.fillRect(0, 0, SIZE, SIZE);
    const light = c.createRadialGradient(360, 290, 5, 360, 360, 500);
    light.addColorStop(0, theme === 'minimal' ? '#242936' : '#252548');
    light.addColorStop(1, bg);
    c.fillStyle = light;
    c.fillRect(EDGE, EDGE, SIZE - EDGE * 2, SIZE - EDGE * 2);
    c.strokeStyle = line;
    c.lineWidth = 1;
    for (let n = EDGE; n <= SIZE - EDGE; n += 33) {
      c.beginPath();
      c.moveTo(n, EDGE);
      c.lineTo(n, SIZE - EDGE);
      c.moveTo(EDGE, n);
      c.lineTo(SIZE - EDGE, n);
      c.stroke();
    }
    if (theme === 'space') {
      let seed = 137;
      for (let i = 0; i < 140; i++) {
        seed = (seed * 16807) % 2147483647;
        const x = EDGE + (seed % (SIZE - EDGE * 2));
        seed = (seed * 16807) % 2147483647;
        const y = EDGE + (seed % (SIZE - EDGE * 2));
        c.fillStyle = i % 3 ? '#b1b6d74d' : '#ffffff9a';
        c.fillRect(x, y, i % 3 ? 1 : 2, i % 3 ? 1 : 2);
      }
    }
    c.strokeStyle = line;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(360, 360, 104, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(EDGE, 360);
    c.lineTo(SIZE - EDGE, 360);
    c.stroke();
    c.fillStyle = '#bbc1e51a';
    c.font = '700 15px Inter';
    c.textAlign = 'center';
    c.fillText('A N I M E  /  B A L L', 360, 367);
    c.shadowColor = violet;
    c.shadowBlur = 16;
    c.strokeStyle = violet;
    c.lineWidth = 3;
    c.strokeRect(EDGE, EDGE, SIZE - EDGE * 2, SIZE - EDGE * 2);
    c.shadowBlur = 0;
    c.strokeStyle = blue;
    c.lineWidth = 4;
    for (const [x, y, sx, sy] of [
      [EDGE, EDGE, 1, 1],
      [SIZE - EDGE, EDGE, -1, 1],
      [EDGE, SIZE - EDGE, 1, -1],
      [SIZE - EDGE, SIZE - EDGE, -1, -1],
    ]) {
      c.beginPath();
      c.moveTo(x, y + sy * 32);
      c.lineTo(x, y);
      c.lineTo(x + sx * 32, y);
      c.stroke();
    }
    this.floors.set(theme, floor);
    return floor;
  }
  consume(world: PhysicsWorld, effect: (e: Impact) => void, reduced: boolean) {
    if (this.lastWorld !== world) {
      this.reset();
      this.lastWorld = world;
    }
    for (
      let serial = Math.max(this.seen + 1, world.serial - 63);
      serial <= world.serial;
      serial++
    ) {
      const hit = world.impacts[(serial - 1) % 64];
      effect(hit);
      if (!reduced) {
        this.shake = Math.max(this.shake, Math.min(3.5, hit.speed / 200));
        for (let i = 0; i < (hit.kind === 'ball' ? 10 : 5); i++) {
          const p = this.particles[this.particleCursor++ % 160],
            angle = (i * 2.399 + serial) * 1.1,
            speed = 30 + Math.min(180, hit.speed * 0.2);
          p.x = hit.x;
          p.y = hit.y;
          p.vx = Math.cos(angle) * speed;
          p.vy = Math.sin(angle) * speed;
          p.born = hit.time;
          p.life = 0.28 + (i % 4) * 0.07;
          p.color = hit.kind === 'ball' ? '#c0adff' : hit.kind === 'exit' ? '#ff82ac' : '#72d8ff';
        }
      }
    }
    this.seen = world.serial;
  }
  render(
    world: PhysicsWorld,
    selected: number,
    alpha: number,
    trails: boolean,
    reduced: boolean,
    shakeEnabled: boolean,
    dt: number,
  ) {
    const c = this.ctx,
      theme = world.config.theme;
    c.clearRect(0, 0, SIZE, SIZE);
    c.save();
    const moving = world.phase === 'running';
    if (moving) {
      this.shake *= Math.exp(-dt * 22);
      if (shakeEnabled && !reduced) {
        const offset = Math.sin(world.time * 139) * this.shake;
        c.translate(offset, offset * 0.6);
      }
    }
    c.drawImage(this.floor(theme), 0, 0);
    if (world.config.mode === 'last') {
      const inset = Math.min(SIZE / 2, world.safeInset),
        width = Math.max(0, SIZE - 2 * inset);
      c.fillStyle = '#fd528e14';
      c.fillRect(EDGE, EDGE, SIZE - 2 * EDGE, inset - EDGE);
      c.fillRect(EDGE, SIZE - inset, SIZE - 2 * EDGE, inset - EDGE);
      c.fillRect(EDGE, inset, inset - EDGE, width);
      c.fillRect(SIZE - inset, inset, inset - EDGE, width);
      c.setLineDash([9, 6]);
      c.strokeStyle = '#ff83ba';
      c.lineWidth = 2;
      c.strokeRect(inset, inset, width, width);
      c.setLineDash([]);
    }
    c.save();
    c.beginPath();
    c.rect(EDGE + 2, EDGE + 2, SIZE - 2 * EDGE - 4, SIZE - 2 * EDGE - 4);
    c.clip();
    if (!reduced)
      for (const p of this.particles) {
        const age = world.time - p.born;
        if (age < 0 || age > p.life) continue;
        c.globalAlpha = 1 - age / p.life;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x + p.vx * age, p.y + p.vy * age, 2 * (1 - age / p.life) + 0.3, 0, Math.PI * 2);
        c.fill();
      }
    c.globalAlpha = 1;
    if (!reduced)
      for (const hit of world.impacts) {
        const age = world.time - hit.time;
        if (hit.serial === 0 || age < 0 || age > 0.23) continue;
        c.globalAlpha = (1 - age / 0.23) * 0.65;
        c.strokeStyle =
          hit.kind === 'ball' ? '#eee2ff' : hit.kind === 'exit' ? '#ff92b9' : '#abecff';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(hit.x, hit.y, 6 + age * 100, 0, Math.PI * 2);
        c.stroke();
      }
    c.globalAlpha = 1;
    const mix = moving ? Math.max(0, Math.min(1, alpha)) : 1;
    for (const b of world.discs) {
      if (!b.active) continue;
      const x = b.px + (b.x - b.px) * mix,
        y = b.py + (b.y - b.py) * mix,
        h = this.histories[b.id],
        s = skinById(b.skin),
        r = b.radius;
      if (h.last !== world.time) {
        h.xs[h.cursor] = x;
        h.ys[h.cursor] = y;
        h.cursor = (h.cursor + 1) % 32;
        h.count = Math.min(32, h.count + 1);
        h.last = world.time;
      }
      if (trails && !reduced && world.phase !== 'ready' && !b.sleeping) {
        c.lineWidth = r * 0.32;
        c.lineCap = 'round';
        c.strokeStyle = s.color;
        for (let j = 1; j < h.count; j++) {
          const a = (h.cursor - h.count + j - 1 + 32) % 32,
            bb = (a + 1) % 32;
          c.globalAlpha = (j / h.count) * 0.16;
          c.beginPath();
          c.moveTo(h.xs[a], h.ys[a]);
          c.lineTo(h.xs[bb], h.ys[bb]);
          c.stroke();
        }
        c.globalAlpha = 1;
      }
      if (world.phase === 'ready') {
        const a = (world.config.balls[b.id].angle * Math.PI) / 180,
          length = 60 + world.config.balls[b.id].speed * 0.16,
          ex = x + Math.cos(a) * length,
          ey = y + Math.sin(a) * length;
        c.strokeStyle = s.color;
        c.lineWidth = 2;
        c.setLineDash([5, 6]);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(ex, ey);
        c.stroke();
        c.setLineDash([]);
        c.beginPath();
        c.moveTo(ex - Math.cos(a - 0.5) * 12, ey - Math.sin(a - 0.5) * 12);
        c.lineTo(ex, ey);
        c.lineTo(ex - Math.cos(a + 0.5) * 12, ey - Math.sin(a + 0.5) * 12);
        c.stroke();
      }
      c.save();
      c.shadowColor = s.color + '55';
      c.shadowBlur = 22;
      c.fillStyle = '#070917';
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.save();
      c.translate(x, y);
      c.rotate(b.previousRotation + (b.rotation - b.previousRotation) * mix);
      const image = this.images.get(s.id);
      if (image?.complete && image.naturalWidth) c.drawImage(image, -r, -r, r * 2, r * 2);
      else {
        c.fillStyle = s.color;
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      c.strokeStyle = b.id === selected ? '#fff' : s.color;
      c.lineWidth = b.id === selected ? 2.5 : 1.2;
      c.beginPath();
      c.arc(x, y, r + (b.id === selected ? 5 : 1), 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#d8d9ef';
      c.font = '600 10px Inter,sans-serif';
      c.textAlign = 'center';
      c.fillText(`${String(b.id + 1).padStart(2, '0')} / ${s.name.toUpperCase()}`, x, y - r - 13);
      if (b.sleeping) {
        c.fillStyle = '#a5aacb';
        c.font = '10px Inter';
        c.fillText('RESTING', x, y + r + 18);
      }
    }
    c.restore();
    if (world.phase === 'paused') {
      c.fillStyle = '#090b20c9';
      c.fillRect(200, 302, 320, 116);
      c.strokeStyle = '#7363af';
      c.strokeRect(200, 302, 320, 116);
      c.fillStyle = '#e6defe';
      c.textAlign = 'center';
      c.font = '700 27px Outfit';
      c.fillText('SIMULATION PAUSED', 360, 353);
      c.font = '12px Inter';
      c.fillText('Resume when you’re ready.', 360, 383);
    }
    c.restore();
  }
}
