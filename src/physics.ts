export const SIZE = 720;
export const EDGE = 28;
export const RADIUS = 42;
export const STEP = 1 / 120;
export const INITIAL_SPEED = 310;
export interface Disc {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  distance: number;
  walls: number;
}
export interface Impact {
  x: number;
  y: number;
  speed: number;
  time: number;
  kind: 'ball' | 'wall';
}
export type Phase = 'ready' | 'running' | 'paused';
export function direction(degrees: number, speed = INITIAL_SPEED) {
  const safe = Number.isFinite(degrees) ? degrees : 0;
  const radians = (safe * Math.PI) / 180;
  return { vx: Math.cos(radians) * speed, vy: Math.sin(radians) * speed };
}
const createDisc = (x: number, y: number): Disc => ({
  x,
  y,
  vx: 0,
  vy: 0,
  angle: 0,
  distance: 0,
  walls: 0,
});
/** Equal-mass, perfectly elastic discs. No gravity, steering, target seeking,
 * damage, skills, random forces or scripted collisions. Positions are pixels;
 * velocities are pixels/second. All motion uses fixed 120 Hz steps. */
export class PhysicsWorld {
  phase: Phase = 'ready';
  discs: [Disc, Disc] = [createDisc(190, 280), createDisc(530, 440)];
  time = 0;
  contacts = 0;
  impacts: Impact[] = [];
  peakImpact = 0;
  private touching = false;
  launch(angles: [number, number]) {
    if (this.phase !== 'ready') return false;
    this.discs.forEach((disc, i) => Object.assign(disc, direction(angles[i])));
    this.phase = 'running';
    return true;
  }
  togglePause() {
    if (this.phase === 'ready') return;
    this.phase = this.phase === 'running' ? 'paused' : 'running';
  }
  get energy() {
    return this.discs.reduce((sum, d) => sum + (d.vx * d.vx + d.vy * d.vy) / 2, 0);
  }
  step() {
    if (this.phase !== 'running') return;
    this.time += STEP;
    for (const disc of this.discs) {
      disc.x += disc.vx * STEP;
      disc.y += disc.vy * STEP;
      disc.distance += Math.hypot(disc.vx, disc.vy) * STEP;
      // Texture roll follows actual translation, not an attack animation.
      disc.angle += (disc.vx * STEP) / RADIUS;
      this.walls(disc);
    }
    this.collide();
    // Separating a contact beside a wall can push a disc outside the square.
    for (const disc of this.discs) this.walls(disc);
    this.impacts = this.impacts.filter((hit) => this.time - hit.time < 0.55).slice(-16);
  }
  private walls(disc: Disc) {
    const lo = EDGE + RADIUS,
      hi = SIZE - lo;
    let hit = false,
      speed = 0;
    if (disc.x < lo) {
      disc.x = lo;
      if (disc.vx < 0) {
        speed = Math.abs(disc.vx);
        disc.vx = -disc.vx;
        hit = true;
      }
    }
    if (disc.x > hi) {
      disc.x = hi;
      if (disc.vx > 0) {
        speed = Math.abs(disc.vx);
        disc.vx = -disc.vx;
        hit = true;
      }
    }
    if (disc.y < lo) {
      disc.y = lo;
      if (disc.vy < 0) {
        speed = Math.max(speed, Math.abs(disc.vy));
        disc.vy = -disc.vy;
        hit = true;
      }
    }
    if (disc.y > hi) {
      disc.y = hi;
      if (disc.vy > 0) {
        speed = Math.max(speed, Math.abs(disc.vy));
        disc.vy = -disc.vy;
        hit = true;
      }
    }
    if (hit) {
      disc.walls++;
      this.impacts.push({ x: disc.x, y: disc.y, speed, time: this.time, kind: 'wall' });
    }
  }
  private collide() {
    const [a, b] = this.discs;
    const dx = b.x - a.x,
      dy = b.y - a.y,
      distance = Math.hypot(dx, dy);
    if (distance > RADIUS * 2 + 0.01) {
      this.touching = false;
      return;
    }
    if (distance > RADIUS * 2) return;
    // A deterministic normal also repairs coincident centers without NaN.
    const nx = distance > 1e-8 ? dx / distance : 1,
      ny = distance > 1e-8 ? dy / distance : 0;
    const penetration = RADIUS * 2 - distance;
    a.x -= (nx * penetration) / 2;
    a.y -= (ny * penetration) / 2;
    b.x += (nx * penetration) / 2;
    b.y += (ny * penetration) / 2;
    const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (relative >= 0) return; // Never bounce an already-separating pair twice.
    a.vx += relative * nx;
    a.vy += relative * ny;
    b.vx -= relative * nx;
    b.vy -= relative * ny;
    if (!this.touching) {
      this.contacts++;
      this.peakImpact = Math.max(this.peakImpact, -relative);
      this.impacts.push({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        speed: -relative,
        time: this.time,
        kind: 'ball',
      });
    }
    this.touching = true;
  }
}

/** Changing playback scales elapsed time, never the integrator's time step.
 * Catch-up is bounded to avoid a background tab simulating minutes on focus. */
export class FixedRunner {
  private accumulator = 0;
  advance(world: PhysicsWorld, elapsed: number, rate = 1) {
    if (world.phase !== 'running') {
      this.accumulator = 0;
      return 0;
    }
    const safeRate = [0.5, 1, 2].includes(rate) ? rate : 1;
    this.accumulator +=
      Math.max(0, Math.min(0.05, Number.isFinite(elapsed) ? elapsed : 0)) * safeRate;
    let steps = 0;
    while (this.accumulator + 1e-10 >= STEP && steps < 12) {
      world.step();
      this.accumulator -= STEP;
      steps++;
    }
    return steps;
  }
  reset() {
    this.accumulator = 0;
  }
}
