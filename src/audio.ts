import type { Preferences } from './roster';
/** Original WebAudio synthesis only. Short-lived nodes disconnect after playback. */
export class ContactAudio {
  private context: AudioContext | null = null;
  private last = -1;
  constructor(public prefs: Preferences) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      void this.context.resume().catch(() => {});
    } catch {}
  }
  play(kind: 'ball' | 'wall' | 'exit' | 'start' | 'end' | 'ui', speed = 200) {
    const ctx = this.context,
      volume = kind === 'ui' ? this.prefs.uiVolume : this.prefs.effectsVolume;
    if (this.prefs.muted || !ctx || ctx.state !== 'running' || volume <= 0) return;
    if ((kind === 'ball' || kind === 'wall') && ctx.currentTime - this.last < 0.035) return;
    this.last = ctx.currentTime;
    const now = ctx.currentTime,
      o = ctx.createOscillator(),
      g = ctx.createGain(),
      frequencies = {
        ball: speed > 380 ? 130 : 270,
        wall: 440,
        exit: 180,
        start: 450,
        end: 600,
        ui: 800,
      };
    o.type = kind === 'wall' ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(frequencies[kind], now);
    o.frequency.exponentialRampToValueAtTime(
      kind === 'start' ? 880 : kind === 'end' ? 320 : kind === 'ui' ? 600 : 65,
      now + 0.12,
    );
    g.gain.setValueAtTime(volume * (kind === 'ui' ? 0.05 : 0.1) * Math.min(1, speed / 350), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.18);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  dispose() {
    if (this.context) {
      void this.context.close().catch(() => {});
      this.context = null;
    }
  }
}
