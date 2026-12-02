import { MatchJournal } from './MatchJournal';
import type { AnimeBallWorld } from './AnimeBallWorld';
import { FixedClock } from '../engine/FixedClock';
import type { BreakoutGame } from './BreakoutGame';
import type { MatchConfig } from '../engine/types';
import type { Game } from './registry';
import { BrowserInput } from '../input/BrowserInput';
import { saves } from '../platform/SaveStore';
import { checkpoints } from '../platform/Checkpoints';
import { sound } from '../platform/Sound';
import { parseBreakoutCheckpoint } from './breakout/checkpoint';
export type World = AnimeBallWorld | BreakoutGame;
export interface SessionOptions {
  game: Game;
  match: MatchConfig;
}
export interface Callbacks {
  pause: (value: boolean) => void;
  end: (won: boolean, title: string) => void;
  hud: () => void;
  notice: (text: string) => void;
}
export class GameSession {
  paused = false;
  readonly journal = new MatchJournal();
  private speed = 1;
  private serveQueued = false;
  get playbackRate() {
    return this.speed;
  }
  setPlaybackRate(value: number) {
    if ('fighters' in this.world && [0.5, 1, 2].includes(value)) this.speed = value;
  }
  serve() {
    if (!this.paused && !this.finished && !('fighters' in this.world)) this.serveQueued = true;
  }
  private frame = 0;
  private clock = new FixedClock();
  private queued = new Map<number, Set<number>>();
  private previous = 0;
  private hudTime = 0;
  private saveTime = 0;
  private finished = false;
  private stopped = false;
  input: BrowserInput;
  private blur: () => void;
  private constructor(
    public world: World,
    private render: () => void,
    public options: SessionOptions,
    private cb: Callbacks,
    canvas: HTMLCanvasElement,
  ) {
    this.input = new BrowserInput(
      canvas,
      saves.data.settings.bindings,
      () => this.toggle(),
      options.game.id === 'anime-breakout',
    );
    this.blur = () => {
      if (!this.paused && !this.finished) this.toggle();
    };
    window.addEventListener('blur', this.blur);
    window.addEventListener('gamepaddisconnected', this.blur);
    sound.unlock();
    this.frame = requestAnimationFrame(this.loop);
  }
  static async create(
    canvas: HTMLCanvasElement,
    options: SessionOptions,
    cb: Callbacks,
    snapshot?: Record<string, unknown>,
  ) {
    let world: World, render: () => void;
    if (options.game.id === 'anime-ball') {
      const [{ AnimeBallWorld }, { AnimeBallRenderer }] = await Promise.all([
        import('./AnimeBallWorld'),
        import('./AnimeBallRenderer'),
      ]);
      const w = new AnimeBallWorld(options.match);
      if (snapshot) w.restore(snapshot);
      const renderer = new AnimeBallRenderer(canvas);
      world = w;
      render = () => renderer.render(w);
    } else {
      const [{ BreakoutGame }, { BreakoutRenderer }] = await Promise.all([
        import('./BreakoutGame'),
        import('./BreakoutRenderer'),
      ]);
      const w = new BreakoutGame(options.match.characters[0], undefined, {
        ...saves.data.settings.dropWeights,
      });
      if (snapshot) {
        const restored = parseBreakoutCheckpoint(snapshot, w.character);
        if (restored) Object.assign(w, restored);
      }
      const renderer = new BreakoutRenderer(canvas);
      world = w;
      render = () => renderer.render(w);
    }
    return new GameSession(world, render, options, cb, canvas);
  }
  private loop = (now: number) => {
    if (this.stopped) return;
    const dt = this.previous ? Math.min(0.1, (now - this.previous) / 1000) : 1 / 60;
    this.previous = now;
    const steps = this.paused || this.finished ? 0 : this.clock.advance(dt * this.speed);
    for (let tick = 0; tick < steps && !this.finished; tick++) {
      const controls = new Map([
        [0, this.input.frame(0)],
        [1, this.input.frame(1)],
      ]);
      for (const [player, slots] of this.queued)
        for (const slot of slots) controls.get(player)!.slots[slot] = true;
      this.queued.clear();
      if (this.serveQueued) {
        controls.get(0)!.launch = true;
        this.serveQueued = false;
      }
      if ('fighters' in this.world) {
        this.world.update(this.clock.step, controls);
        this.journal.record(this.world.time, this.world.events, this.world.fighters);
        for (const e of this.world.events) {
          if (e.type === 'cast') sound.play('cast', e.ability!.color);
          if (e.type === 'hit') sound.play('hit');
          if (e.type === 'bounce') sound.play('bounce');
        }
      } else {
        this.world.update(this.clock.step, controls.get(0)!);
        for (const event of this.world.events) {
          if (event.type === 'brick' || event.type === 'paddle')
            sound.play('bounce', String(event.value || 0));
          else if (event.type === 'drop') sound.play('perfect');
          else if (event.type === 'cast') sound.play('cast');
          else if (event.type === 'life') sound.play('hit');
          else if (event.type === 'boss') sound.play('win');
        }
      }

      this.input.endFrame();
      this.saveTime += this.clock.step;
      if (this.saveTime >= 5) {
        this.saveTime = 0;
        void checkpoints.put(this.options.game.id, this.world);
      }
      if (this.world.phase === 'ended') {
        this.finished = true;
        const won = 'fighters' in this.world && this.world.winner === 0;
        const title =
          'fighters' in this.world
            ? this.world.winner === null
              ? 'DRAW'
              : `${this.world.fighters[this.world.winner].name.toUpperCase()} WINS`
            : 'RUN COMPLETE';
        saves.result(
          this.options.game.id,
          this.world.score,
          won,
          'stage' in this.world ? this.world.stage : 1,
        );
        void checkpoints.remove(this.options.game.id);
        if (won) sound.play('win');
        this.cb.end(won, title);
      }
    }
    this.render();
    this.hudTime += dt;
    if (this.hudTime > 0.1) {
      this.cb.hud();
      this.hudTime = 0;
    }
    this.frame = requestAnimationFrame(this.loop);
  };
  cast(player: number, slot: number) {
    if (this.paused || this.finished || 'fighters' in this.world) return;
    const slots = this.queued.get(player) || new Set<number>();
    slots.add(slot);
    this.queued.set(player, slots);
  }

  toggle() {
    if (this.finished) return;
    this.paused = !this.paused;
    this.input.clear();
    this.queued.clear();
    this.serveQueued = false;
    this.clock.reset();
    if (this.paused) void checkpoints.put(this.options.game.id, this.world);
    else this.input.focus();
    this.cb.pause(this.paused);
  }
  destroy(preserve = true) {
    if (preserve && !this.finished) void checkpoints.put(this.options.game.id, this.world);
    this.stopped = true;
    cancelAnimationFrame(this.frame);
    this.input.destroy();
    if ('fighters' in this.world) this.world.destroy();
    window.removeEventListener('blur', this.blur);
    window.removeEventListener('gamepaddisconnected', this.blur);
  }
}
