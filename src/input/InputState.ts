import { cloneBindings, normalizeCode, type Bindings } from './bindings';
export interface InputFrame {
  x: number;
  y: number;
  slots: boolean[];
  pointerX?: number;
  launch?: boolean;
  dodge: { x: number; y: number } | null;
}
export const emptyFrame = (): InputFrame => ({
  x: 0,
  y: 0,
  slots: Array(8).fill(false),
  dodge: null,
});
export class InputState {
  down = new Set<string>();
  pressed = new Set<string>();
  private taps = new Map<string, number>();
  private dodges = new Map<number, { x: number; y: number }>();
  constructor(public bindings: Bindings = cloneBindings()) {}
  keyDown(code: string, time: number) {
    if (this.down.has(code)) return;
    this.down.add(code);
    this.pressed.add(normalizeCode(code));
    for (let p = 0; p < 2; p++) {
      const action = Object.entries(this.bindings[p].move).find(
        ([, key]) => normalizeCode(key) === normalizeCode(code),
      )?.[0];
      if (action) {
        const id = `${p}:${action}`,
          last = this.taps.get(id);
        if (last !== undefined && time - last < 0.24 && time - last > 0.025)
          this.dodges.set(p, {
            x: action === 'left' ? -1 : action === 'right' ? 1 : 0,
            y: action === 'up' ? -1 : action === 'down' ? 1 : 0,
          });
        this.taps.set(id, time);
      }
    }
  }
  keyUp(code: string) {
    this.down.delete(code);
  }
  sample(player: number): InputFrame {
    if (player > 1) return emptyFrame();
    const b = this.bindings[player];
    const held = (key: string) =>
      [...this.down].some((c) => normalizeCode(c) === normalizeCode(key));
    return {
      x: +held(b.move.right) - +held(b.move.left),
      y: +held(b.move.down) - +held(b.move.up),
      slots: b.slots.map((key) => this.pressed.has(normalizeCode(key))),
      dodge: this.dodges.get(player) || null,
    };
  }
  endFrame() {
    this.pressed.clear();
    this.dodges.clear();
  }
  clear() {
    this.down.clear();
    this.pressed.clear();
    this.dodges.clear();
    this.taps.clear();
  }
}
