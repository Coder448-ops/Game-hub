/** Bounded fixed-step simulation: render rate never changes physics or input frequency. */
export class FixedClock {
  readonly step = 1 / 60;
  private accumulator = 0;
  advance(elapsed: number): number {
    this.accumulator += Math.max(0, Math.min(0.1, Number.isFinite(elapsed) ? elapsed : 0));
    const steps = Math.min(6, Math.floor((this.accumulator + 1e-9) / this.step));
    this.accumulator -= steps * this.step;
    return steps;
  }
  reset() {
    this.accumulator = 0;
  }
}
