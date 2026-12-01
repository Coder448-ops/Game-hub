export function sparks(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  progress: number,
  count = 14,
) {
  c.save();
  c.globalAlpha = Math.max(0, 1 - progress);
  c.strokeStyle = color;
  c.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const angle = (i * Math.PI * 2) / count + 0.37,
      d = r * (0.1 + progress * (0.65 + (i % 3) * 0.2));
    const px = x + Math.cos(angle) * d,
      py = y + Math.sin(angle) * d + progress * progress * 22;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px - Math.cos(angle) * 7 * (1 - progress), py - Math.sin(angle) * 7 * (1 - progress));
    c.stroke();
  }
  c.restore();
}
export class MotionTrails {
  private trails = new Map<number, { x: number; y: number; t: number }[]>();
  draw(
    c: CanvasRenderingContext2D,
    id: number,
    x: number,
    y: number,
    time: number,
    color: string,
    width = 10,
  ) {
    const points = this.trails.get(id) || [];
    if (points.at(-1)?.t !== time) {
      if (points.length && Math.hypot(points.at(-1)!.x - x, points.at(-1)!.y - y) > 200)
        points.length = 0;
      points.push({ x, y, t: time });
    }
    while (points.length > 16 || (points.length && points[0].t < time - 0.22)) points.shift();
    this.trails.set(id, points);
    c.save();
    c.strokeStyle = color;
    c.lineCap = 'round';
    for (let i = 1; i < points.length; i++) {
      c.globalAlpha = (i / points.length) * 0.65;
      c.lineWidth = (width * i) / points.length;
      c.beginPath();
      c.moveTo(points[i - 1].x, points[i - 1].y);
      c.lineTo(points[i].x, points[i].y);
      c.stroke();
    }
    c.restore();
  }
  prune(ids: number[]) {
    for (const id of this.trails.keys()) if (!ids.includes(id)) this.trails.delete(id);
  }
}
