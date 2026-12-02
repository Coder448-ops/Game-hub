import {
  EDGE,
  SIZE,
  STEP,
  MAX_SPEED,
  configurationErrors,
  massOf,
  type Configuration,
  type BallSetup,
} from './config';
export { EDGE, SIZE, STEP, MAX_SPEED };
export interface Body {
  id: number;
  skin: string;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  density: number;
  restitution: number;
  friction: number;
  omega: number;
  rotation: number;
  previousRotation: number;
  active: boolean;
  sleeping: boolean;
  distance: number;
  walls: number;
}
export interface Impact {
  serial: number;
  x: number;
  y: number;
  speed: number;
  time: number;
  kind: 'ball' | 'wall' | 'exit';
}
export function kineticEnergy(b: Body) {
  return (
    0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy) +
    0.25 * b.mass * b.radius * b.radius * b.omega * b.omega
  );
}
export function createBody(b: BallSetup, id: number): Body {
  const a = (b.angle * Math.PI) / 180;
  return {
    id,
    skin: b.skin,
    x: b.x,
    y: b.y,
    px: b.x,
    py: b.y,
    vx: Math.cos(a) * b.speed,
    vy: Math.sin(a) * b.speed,
    radius: b.radius,
    mass: massOf(b),
    density: b.density,
    restitution: b.restitution,
    friction: b.friction,
    omega: b.spin,
    rotation: 0,
    previousRotation: 0,
    active: true,
    sleeping: false,
    distance: 0,
    walls: 0,
  };
}
export class PhysicsWorld {
  readonly discs: Body[];
  phase: 'ready' | 'running' | 'paused' | 'finished' = 'ready';
  time = 0;
  contacts = 0;
  peakImpact = 0;
  wallCount = 0;
  serial = 0;
  // Fixed-capacity impact ring: event production never grows with match length.
  readonly impacts: Impact[] = Array.from({ length: 64 }, () => ({
    serial: 0,
    x: 0,
    y: 0,
    speed: 0,
    time: -10,
    kind: 'wall',
  }));
  constructor(readonly config: Configuration) {
    const errors = configurationErrors(config);
    if (errors.length) throw new Error(errors.join(' '));
    this.discs = config.balls.map(createBody);
  }
  get safeInset() {
    return this.config.mode === 'last'
      ? EDGE + Math.min(1, this.time / this.config.duration) * (SIZE / 2 - EDGE)
      : EDGE;
  }
  launch() {
    if (this.phase !== 'ready') return false;
    this.phase = 'running';
    return true;
  }
  togglePause() {
    if (this.phase === 'running') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'running';
  }
  get activeCount() {
    let n = 0;
    for (const b of this.discs) if (b.active) n++;
    return n;
  }
  private emit(x: number, y: number, speed: number, kind: Impact['kind']) {
    this.serial++;
    const e = this.impacts[(this.serial - 1) % 64];
    e.serial = this.serial;
    e.x = x;
    e.y = y;
    e.speed = speed;
    e.time = this.time;
    e.kind = kind;
  }
  step() {
    if (this.phase !== 'running') return;
    this.time += STEP;
    for (const b of this.discs) {
      b.px = b.x;
      b.py = b.y;
      b.previousRotation = b.rotation;
      if (!b.active || b.sleeping) continue;
      const speed = Math.hypot(b.vx, b.vy),
        floor = this.config.floorFriction * 20;
      const next = Math.max(0, speed - floor * STEP) * Math.exp(-this.config.linearDamping * STEP);
      if (speed > 0) {
        b.vx *= next / speed;
        b.vy *= next / speed;
      }
      b.omega *= Math.exp(-this.config.angularDamping * STEP);
      b.omega = Math.max(-30, Math.min(30, b.omega));
      this.limit(b);
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      b.rotation += b.omega * STEP;
    }
    // Sub-step displacement < 6px at the speed limit, below the smallest 36px diameter.
    for (let i = 0; i < this.discs.length; i++) {
      const a = this.discs[i];
      if (!a.active) continue;
      for (let j = i + 1; j < this.discs.length; j++) {
        const b = this.discs[j];
        if (b.active) this.collide(a, b);
      }
    }
    for (const b of this.discs) {
      if (!b.active) continue;
      this.walls(b);
      this.limit(b);
      b.distance += Math.hypot(b.x - b.px, b.y - b.py);
      if (
        Math.hypot(b.vx, b.vy) < 0.7 &&
        Math.abs(b.omega) < 0.035 &&
        (this.config.linearDamping > 0 || this.config.floorFriction > 0)
      ) {
        b.vx = 0;
        b.vy = 0;
        b.omega = 0;
        b.sleeping = true;
      }
      if (
        this.config.mode === 'last' &&
        (b.x - b.radius < this.safeInset ||
          b.x + b.radius > SIZE - this.safeInset ||
          b.y - b.radius < this.safeInset ||
          b.y + b.radius > SIZE - this.safeInset)
      ) {
        b.active = false;
        b.vx = 0;
        b.vy = 0;
        b.omega = 0;
        this.emit(b.x, b.y, 100, 'exit');
      }
    }
    // Iterative position-only correction removes wall-adjacent residual penetration.
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < this.discs.length; i++)
        for (let j = i + 1; j < this.discs.length; j++) {
          const a = this.discs[i],
            b = this.discs[j];
          if (a.active && b.active) this.separate(a, b);
        }
      for (const b of this.discs) if (b.active) this.clamp(b);
    }
  }
  private limit(b: Body) {
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > MAX_SPEED) {
      b.vx *= MAX_SPEED / speed;
      b.vy *= MAX_SPEED / speed;
    }
  }
  private clamp(b: Body) {
    b.x = Math.max(EDGE + b.radius, Math.min(SIZE - EDGE - b.radius, b.x));
    b.y = Math.max(EDGE + b.radius, Math.min(SIZE - EDGE - b.radius, b.y));
  }
  private separate(a: Body, b: Body) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy),
      overlap = a.radius + b.radius - d;
    if (overlap <= 0.00001) return;
    const nx = d > 1e-9 ? dx / d : 1,
      ny = d > 1e-9 ? dy / d : 0,
      ia = 1 / a.mass,
      ib = 1 / b.mass,
      correction = Math.max(0, overlap - 0.00001) / (ia + ib);
    a.x -= nx * correction * ia;
    a.y -= ny * correction * ia;
    b.x += nx * correction * ib;
    b.y += ny * correction * ib;
  }
  private collide(a: Body, b: Body) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.hypot(dx, dy);
    if (d > a.radius + b.radius) return;
    const nx = d > 1e-9 ? dx / d : 1,
      ny = d > 1e-9 ? dy / d : 0;
    this.separate(a, b);
    const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (relative >= -1e-8) return;
    const ia = 1 / a.mass,
      ib = 1 / b.mass,
      e = Math.min(a.restitution, b.restitution),
      impulse = (-(1 + e) * relative) / (ia + ib);
    a.vx -= impulse * nx * ia;
    a.vy -= impulse * ny * ia;
    b.vx += impulse * nx * ib;
    b.vy += impulse * ny * ib;
    const tx = -ny,
      ty = nx,
      slip = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty - b.omega * b.radius - a.omega * a.radius;
    const tangent = Math.max(
      -Math.sqrt(a.friction * b.friction) * impulse,
      Math.min(Math.sqrt(a.friction * b.friction) * impulse, -slip / (3 * (ia + ib))),
    );
    a.vx -= tangent * tx * ia;
    a.vy -= tangent * ty * ia;
    b.vx += tangent * tx * ib;
    b.vy += tangent * ty * ib;
    a.omega -= (2 * tangent * ia) / a.radius;
    b.omega -= (2 * tangent * ib) / b.radius;
    a.sleeping = b.sleeping = false;
    this.contacts++;
    this.peakImpact = Math.max(this.peakImpact, -relative);
    this.emit((a.x + b.x) / 2, (a.y + b.y) / 2, -relative, 'ball');
  }
  private walls(b: Body) {
    const lo = EDGE + b.radius,
      hi = SIZE - EDGE - b.radius;
    let nx = 0,
      ny = 0;
    if (b.x < lo && b.vx < 0) nx = 1;
    else if (b.x > hi && b.vx > 0) nx = -1;
    if (nx) this.wallImpulse(b, nx, 0);
    if (b.y < lo && b.vy < 0) ny = 1;
    else if (b.y > hi && b.vy > 0) ny = -1;
    if (ny) this.wallImpulse(b, 0, ny);
    this.clamp(b);
  }
  private wallImpulse(b: Body, nx: number, ny: number) {
    const speed = -(b.vx * nx + b.vy * ny),
      impulse = (1 + b.restitution) * speed * b.mass;
    b.vx += (impulse * nx) / b.mass;
    b.vy += (impulse * ny) / b.mass;
    const tx = -ny,
      ty = nx,
      slip = b.vx * tx + b.vy * ty - b.omega * b.radius,
      tangent = Math.max(
        -b.friction * impulse,
        Math.min(b.friction * impulse, (-slip * b.mass) / 3),
      );
    b.vx += (tangent * tx) / b.mass;
    b.vy += (tangent * ty) / b.mass;
    b.omega -= (2 * tangent) / (b.mass * b.radius);
    b.walls++;
    this.wallCount++;
    this.peakImpact = Math.max(this.peakImpact, speed);
    this.emit(b.x - nx * b.radius, b.y - ny * b.radius, speed, 'wall');
  }
}
export class FixedRunner {
  private accumulator = 0;
  alpha = 0;
  advance(world: PhysicsWorld, elapsed: number, rate = 1, onStep?: () => void) {
    if (world.phase !== 'running') {
      this.reset();
      return 0;
    }
    const safeRate = [0.5, 1, 2].includes(rate) ? rate : 1;
    this.accumulator +=
      Math.max(0, Math.min(0.05, Number.isFinite(elapsed) ? elapsed : 0)) * safeRate;
    let steps = 0;
    while (this.accumulator + 1e-10 >= STEP && steps < 12 && world.phase === 'running') {
      world.step();
      this.accumulator = Math.max(0, this.accumulator - STEP);
      steps++;
      onStep?.();
    }
    this.alpha = this.accumulator / STEP;
    return steps;
  }
  reset() {
    this.accumulator = 0;
    this.alpha = 1;
  }
}
