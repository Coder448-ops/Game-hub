/** Tiny synthesized contact sound. No downloads, no music and no audio dependency. */
export class ContactAudio {
  private context: AudioContext | null = null;
  private last = -1;
  enabled = false;
  unlock() {
    if (!this.enabled) return;
    try {
      this.context ??= new AudioContext();
      void this.context.resume().catch(() => {});
    } catch {
      /* Optional audio. */
    }
  }
  play(speed: number, ball: boolean) {
    const ctx = this.context;
    if (!this.enabled || !ctx || ctx.state !== 'running' || ctx.currentTime - this.last < 0.045)
      return;
    this.last = ctx.currentTime;
    try {
      const oscillator = ctx.createOscillator(),
        gain = ctx.createGain(),
        now = ctx.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(ball ? 210 : 420, now);
      oscillator.frequency.exponentialRampToValueAtTime(ball ? 75 : 180, now + 0.09);
      gain.gain.setValueAtTime(Math.min(0.08, speed / 9000), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.11);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    } catch {
      /* Audio failure must never interrupt physics. */
    }
  }
}
