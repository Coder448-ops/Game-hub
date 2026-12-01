import { saves } from './SaveStore';
type Cue = 'cast' | 'hit' | 'win' | 'return' | 'perfect' | 'bounce';
class Sound {
  private ctx: AudioContext | null = null;
  private recent = new Map<Cue, number>();
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    } catch {
      /* Audio is optional, never a gameplay dependency. */
    }
  }
  play(type: Cue, color = '') {
    if (!this.ctx || !saves.data.settings.volume) return;
    const now = this.ctx.currentTime;
    if (now - (this.recent.get(type) ?? -1) < (type === 'bounce' ? 0.045 : 0.025)) return;
    this.recent.set(type, now);
    const base =
      type === 'hit'
        ? 110
        : type === 'win'
          ? 523
          : type === 'return'
            ? 460
            : type === 'perfect'
              ? 740
              : type === 'bounce'
                ? 300 + Number(color || 0) * 25
                : 330 + ([...color].reduce((s, c) => s + c.charCodeAt(0), 0) % 400);
    const notes = type === 'win' ? [1, 1.25, 1.5, 2] : type === 'perfect' ? [1, 1.5] : [1];
    notes.forEach((ratio, index) => {
      const oscillator = this.ctx!.createOscillator(),
        gain = this.ctx!.createGain(),
        start = now + index * 0.07,
        end = start + (type === 'hit' ? 0.13 : 0.2);
      oscillator.type = type === 'hit' ? 'sawtooth' : 'sine';
      oscillator.frequency.setValueAtTime(base * ratio, start);
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(50, base * ratio * (type === 'return' ? 1.5 : 0.65)),
        end,
      );
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(
        (saves.data.settings.volume / 100) * 0.08,
        start + 0.006,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain);
      gain.connect(this.ctx!.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.01);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    });
  }
}
export const sound = new Sound();
