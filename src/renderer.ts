import { EDGE, RADIUS, SIZE, direction, type PhysicsWorld } from './physics';
import type { BallSkin } from './roster';
export class ArenaRenderer {
  private ctx: CanvasRenderingContext2D;
  private images = new Map<string, HTMLImageElement>();
  private history: [
    { x: number; y: number; time: number }[],
    { x: number; y: number; time: number }[],
  ] = [[], []];
  private lastTime = -1;
  constructor(
    private canvas: HTMLCanvasElement,
    skins: readonly BallSkin[],
  ) {
    canvas.width = SIZE;
    canvas.height = SIZE;
    this.ctx = canvas.getContext('2d')!;
    for (const skin of skins) {
      const image = new Image();
      image.src = skin.image;
      this.images.set(skin.id, image);
    }
  }
  reset() {
    this.history = [[], []];
    this.lastTime = -1;
  }
  render(
    world: PhysicsWorld,
    skins: [BallSkin, BallSkin],
    angles: [number, number],
    active: number,
    trails: boolean,
    reducedMotion: boolean,
  ) {
    const c = this.ctx;
    c.clearRect(0, 0, SIZE, SIZE);
    c.fillStyle = '#24272b';
    c.fillRect(0, 0, SIZE, SIZE);
    c.fillStyle = '#eeeeea';
    c.fillRect(EDGE, EDGE, SIZE - EDGE * 2, SIZE - EDGE * 2);
    c.strokeStyle = '#dedfd9';
    c.lineWidth = 1;
    for (let x = 52; x < SIZE - EDGE; x += 28)
      for (let y = 52; y < SIZE - EDGE; y += 28) {
        c.beginPath();
        c.arc(x, y, 1.1, 0, Math.PI * 2);
        c.stroke();
      }
    c.strokeStyle = '#cacdc6';
    c.setLineDash([5, 9]);
    c.beginPath();
    c.moveTo(EDGE, SIZE / 2);
    c.lineTo(SIZE - EDGE, SIZE / 2);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(SIZE / 2, SIZE / 2, 84, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#d8dad3';
    c.font = '800 18px Inter,sans-serif';
    c.textAlign = 'center';
    c.fillText('JUST PHYSICS.', SIZE / 2, SIZE / 2 + 7);
    c.strokeStyle = '#15171a';
    c.lineWidth = 5;
    c.strokeRect(EDGE, EDGE, SIZE - EDGE * 2, SIZE - EDGE * 2);
    for (const [x, y] of [
      [13, 13],
      [SIZE - 13, 13],
      [13, SIZE - 13],
      [SIZE - 13, SIZE - 13],
    ]) {
      c.fillStyle = '#555b5b';
      c.beginPath();
      c.arc(x, y, 3, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#e1e4dd';
    c.font = '700 10px Inter,sans-serif';
    c.textAlign = 'left';
    c.fillText('01 / BLUE CORNER', 42, 18);
    c.textAlign = 'right';
    c.fillText('02 / ORANGE CORNER', SIZE - 42, SIZE - 10);
    if (world.phase === 'ready') {
      world.discs.forEach((disc, i) => {
        const v = direction(angles[i], 190),
          ex = disc.x + v.vx,
          ey = disc.y + v.vy;
        c.save();
        c.strokeStyle = i === 0 ? '#4f78bb' : '#ce8057';
        c.lineWidth = 2.5;
        c.setLineDash([7, 7]);
        c.beginPath();
        c.moveTo(disc.x, disc.y);
        c.lineTo(ex, ey);
        c.stroke();
        c.setLineDash([]);
        const a = (angles[i] * Math.PI) / 180;
        c.beginPath();
        c.moveTo(ex - 14 * Math.cos(a - 0.45), ey - 14 * Math.sin(a - 0.45));
        c.lineTo(ex, ey);
        c.lineTo(ex - 14 * Math.cos(a + 0.45), ey - 14 * Math.sin(a + 0.45));
        c.stroke();
        if (i === active) {
          c.strokeStyle = i === 0 ? '#6f9bea' : '#e69e75';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(disc.x, disc.y, RADIUS + 12, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      });
    }
    const newFrame = world.time !== this.lastTime;
    if (newFrame && world.phase !== 'ready')
      world.discs.forEach((disc, i) => {
        this.history[i].push({ x: disc.x, y: disc.y, time: world.time });
        this.history[i] = this.history[i].filter((p) => world.time - p.time < 0.24).slice(-28);
      });
    this.lastTime = world.time;
    if (trails && !reducedMotion)
      world.discs.forEach((_, i) => {
        c.save();
        c.strokeStyle = i === 0 ? '#6b94d9' : '#e19b70';
        c.lineCap = 'round';
        const points = this.history[i];
        for (let j = 1; j < points.length; j++) {
          c.globalAlpha = (j / points.length) * 0.24;
          c.lineWidth = (12 * j) / points.length;
          c.beginPath();
          c.moveTo(points[j - 1].x, points[j - 1].y);
          c.lineTo(points[j].x, points[j].y);
          c.stroke();
        }
        c.restore();
      });
    for (const hit of world.impacts) {
      const progress = (world.time - hit.time) / 0.55;
      c.save();
      c.globalAlpha = (1 - progress) * 0.65;
      c.strokeStyle = hit.kind === 'ball' ? '#c17c48' : '#889789';
      c.lineWidth = 2;
      if (!reducedMotion) {
        c.beginPath();
        c.arc(hit.x, hit.y, 12 + progress * 45, 0, Math.PI * 2);
        c.stroke();
      }
      if (hit.kind === 'ball') {
        c.fillStyle = '#393f42';
        c.font = '700 10px Inter,sans-serif';
        c.textAlign = 'center';
        c.fillText(
          `${Math.round(hit.speed)} px/s`,
          hit.x,
          hit.y - 55 - (reducedMotion ? 0 : progress * 16),
        );
      }
      c.restore();
    }
    world.discs.forEach((disc, i) => {
      const skin = skins[i],
        image = this.images.get(skin.id);
      c.save();
      c.shadowColor = '#17201e28';
      c.shadowBlur = 14;
      c.shadowOffsetY = 7;
      c.fillStyle = '#dedfd7';
      c.beginPath();
      c.arc(disc.x, disc.y, RADIUS, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.save();
      c.translate(disc.x, disc.y);
      c.rotate(disc.angle);
      c.beginPath();
      c.arc(0, 0, RADIUS, 0, Math.PI * 2);
      c.clip();
      c.fillStyle = skin.color;
      c.fillRect(-RADIUS, -RADIUS, RADIUS * 2, RADIUS * 2);
      if (image?.complete && image.naturalWidth)
        c.drawImage(image, -RADIUS, -RADIUS, RADIUS * 2, RADIUS * 2);
      const shine = c.createRadialGradient(-15, -19, 2, 0, 0, RADIUS);
      shine.addColorStop(0, '#ffffff36');
      shine.addColorStop(0.65, '#ffffff00');
      shine.addColorStop(1, '#10162035');
      c.fillStyle = shine;
      c.fillRect(-RADIUS, -RADIUS, RADIUS * 2, RADIUS * 2);
      c.restore();
      c.strokeStyle = i === 0 ? '#658acb' : '#d79066';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(disc.x, disc.y, RADIUS, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#3d474a';
      c.font = '700 11px Inter,sans-serif';
      c.textAlign = 'center';
      c.fillText(skin.name.toUpperCase(), disc.x, disc.y - RADIUS - 14);
    });
    if (world.phase === 'paused') {
      c.fillStyle = '#e9ece2ba';
      c.fillRect(240, 310, 240, 100);
      c.fillStyle = '#343e3f';
      c.font = '800 26px Inter,sans-serif';
      c.textAlign = 'center';
      c.fillText('PAUSED', SIZE / 2, 356);
      c.font = '12px Inter,sans-serif';
      c.fillText('Resume when you’re ready.', SIZE / 2, 383);
    }
  }
}
