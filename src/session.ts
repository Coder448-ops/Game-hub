import { cloneConfig, type Configuration } from './config';
import { PhysicsWorld, FixedRunner } from './physics';
export interface TrialResult {
  duration: number;
  walls: number;
  contacts: number;
  peak: number;
  distance: number;
  positions: {
    id: number;
    skin: string;
    x: number;
    y: number;
    distance: number;
    active: boolean;
  }[];
  winners: number[];
  reason: string;
}
export class Session {
  readonly original: Configuration;
  world: PhysicsWorld;
  readonly runner = new FixedRunner();
  results: TrialResult[] = [];
  trial = 0;
  completed = false;
  constructor(config: Configuration) {
    this.original = cloneConfig(config);
    this.world = new PhysicsWorld(cloneConfig(config));
  }
  launch() {
    this.world.launch();
  }
  advance(elapsed: number, rate = 1) {
    if (this.completed) return;
    this.runner.advance(this.world, elapsed, rate, () => this.checkEnd());
  }
  private checkEnd() {
    const mode = this.original.mode;
    if (mode === 'last' && this.world.activeCount <= 1) this.finishTrial('Safe-zone elimination');
    else if (
      (mode === 'time' || mode === 'tournament' || mode === 'last') &&
      this.world.time + 1e-8 >= this.original.duration
    )
      this.finishTrial('Time limit reached');
  }
  end() {
    if (!this.completed) this.finishTrial('Ended by observer', true);
  }
  private finishTrial(reason: string, manual = false) {
    const w = this.world;
    w.phase = 'finished';
    const positions = w.discs.map((b) => ({
      id: b.id,
      skin: b.skin,
      x: b.x,
      y: b.y,
      distance: b.distance,
      active: b.active,
    }));
    let winners: number[] = [];
    if (this.original.mode === 'last') winners = positions.filter((b) => b.active).map((b) => b.id);
    if (this.original.mode === 'tournament') {
      const max = Math.max(...positions.map((b) => b.distance));
      if (max > 0)
        winners = positions.filter((b) => Math.abs(b.distance - max) < 0.01).map((b) => b.id);
    }
    this.results.push({
      duration: w.time,
      walls: w.wallCount,
      contacts: w.contacts,
      peak: w.peakImpact,
      distance: positions.reduce((a, b) => a + b.distance, 0),
      positions,
      winners,
      reason,
    });
    if (this.original.mode === 'tournament' && this.trial < 2 && !manual) {
      this.trial++;
      const config = cloneConfig(this.original);
      config.balls.forEach((b) => {
        b.angle = (b.angle + this.trial * 47) % 360;
      });
      this.world = new PhysicsWorld(config);
      this.runner.reset();
      this.world.launch();
    } else this.completed = true;
  }
  get points() {
    const points = this.original.balls.map(() => 0);
    for (const r of this.results) for (const id of r.winners) points[id]++;
    return points;
  }
  get winners() {
    if (this.original.mode === 'last') return this.results.at(-1)?.winners ?? [];
    if (this.original.mode === 'tournament') {
      const p = this.points,
        max = Math.max(...p);
      return max > 0 ? p.flatMap((v, i) => (v === max ? [i] : [])) : [];
    }
    return [];
  }
}
