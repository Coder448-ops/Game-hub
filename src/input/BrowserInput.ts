import { InputState, type InputFrame } from './InputState';
import type { Bindings } from './bindings';
export class BrowserInput {
  state: InputState;
  private disposers: (() => void)[] = [];
  private pointerX: number | undefined;
  private pointerPress = false;
  private padPrevious = new Map<number, boolean[]>();
  constructor(
    private canvas: HTMLCanvasElement,
    bindings: Bindings,
    pause: () => void,
    pointerPaddle = false,
  ) {
    this.state = new InputState(bindings);
    canvas.tabIndex = 0;
    canvas.focus({ preventScroll: true });
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (!e.repeat) pause();
        e.preventDefault();
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (pointerPaddle && e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.pointerPress = true;
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey || this.isGameKey(e.code)) e.preventDefault();
      this.state.keyDown(e.code, performance.now() / 1000);
    };
    const up = (e: KeyboardEvent) => {
      this.state.keyUp(e.code);
    };
    const blur = () => {
      this.state.clear();
    };
    const focus = () => canvas.focus({ preventScroll: true });
    const point = (e: PointerEvent) => {
      if (!pointerPaddle) return;
      const r = canvas.getBoundingClientRect();
      this.pointerX = ((e.clientX - r.left) / r.width) * 1120;
      if (e.pointerType !== 'mouse') e.preventDefault();
    };
    const press = (e: PointerEvent) => {
      focus();
      if (pointerPaddle) {
        point(e);
        this.pointerPress = true;
        if (e.pointerType !== 'mouse') canvas.setPointerCapture?.(e.pointerId);
      }
    };
    canvas.style.touchAction = pointerPaddle ? 'none' : 'auto';
    canvas.addEventListener('pointermove', point);
    window.addEventListener('keydown', down, { capture: true });
    window.addEventListener('keyup', up, { capture: true });
    window.addEventListener('blur', blur);
    canvas.addEventListener('pointerdown', press);
    this.disposers = [
      () => window.removeEventListener('keydown', down, { capture: true }),
      () => window.removeEventListener('keyup', up, { capture: true }),
      () => window.removeEventListener('blur', blur),
      () => canvas.removeEventListener('pointerdown', press),
      () => canvas.removeEventListener('pointermove', point),
    ];
  }
  private isGameKey(code: string) {
    return this.state.bindings.some((b) => [...Object.values(b.move), ...b.slots].includes(code));
  }
  frame(player: number): InputFrame {
    const f = this.state.sample(player);
    if (player === 0) {
      if (f.x) this.pointerX = undefined;
      f.pointerX = this.pointerX;
      if (this.pointerPress) f.launch = true;
    }
    const pads = Array.from(navigator.getGamepads?.() || []).filter(
        (p): p is Gamepad => p !== null,
      ),
      pad = pads[player];
    if (pad) {
      if (Math.abs(pad.axes[0] || 0) > 0.2) f.x = pad.axes[0];
      if (Math.abs(pad.axes[1] || 0) > 0.2) f.y = pad.axes[1];
      const old = this.padPrevious.get(player) || [];
      const buttonOrder = [0, 2, 3, 1, 4, 5, 6, 7];
      for (let i = 0; i < 8; i++)
        f.slots[i] ||= !!pad.buttons[buttonOrder[i]]?.pressed && !old[buttonOrder[i]];
      this.padPrevious.set(
        player,
        pad.buttons.map((b) => b.pressed),
      );
    }
    if (player === 0 && f.x) {
      this.pointerX = undefined;
      f.pointerX = undefined;
    }
    return f;
  }
  endFrame() {
    this.state.endFrame();
    this.pointerPress = false;
  }
  focus() {
    this.canvas.focus({ preventScroll: true });
  }
  clear() {
    this.pointerPress = false;
    this.pointerX = undefined;
    this.state.clear();
  }
  destroy() {
    this.disposers.forEach((f) => f());
    this.state.clear();
    this.padPrevious.clear();
  }
}
