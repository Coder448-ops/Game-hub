export interface PlayerBindings {
  move: { up: string; left: string; down: string; right: string };
  slots: string[];
}
export type Bindings = [PlayerBindings, PlayerBindings];
export const defaultBindings: Bindings = [
  {
    move: { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD' },
    slots: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyE', 'KeyQ', 'KeyR', 'KeyZ'],
  },
  {
    move: { up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight' },
    slots: ['ShiftLeft', 'ControlLeft', 'AltLeft', 'Period', 'Comma', 'Enter', 'KeyL'],
  },
];
export const normalizeCode = (code: string) =>
  code === 'ShiftRight'
    ? 'ShiftLeft'
    : code === 'ControlRight'
      ? 'ControlLeft'
      : code === 'AltRight'
        ? 'AltLeft'
        : code;
export const keyLabel = (code: string) =>
  ({
    ShiftLeft: 'Shift',
    ControlLeft: 'Ctrl',
    AltLeft: 'Alt',
    Period: '.',
    Comma: ',',
    Enter: 'Enter',
    ArrowUp: '↑',
    ArrowLeft: '←',
    ArrowDown: '↓',
    ArrowRight: '→',
  })[code] || code.replace('Key', '').replace('Digit', '');
export const cloneBindings = (): Bindings => structuredClone(defaultBindings);
export function validateBindings(bindings: Bindings): string[] {
  const errors: string[] = [];
  if (!Array.isArray(bindings) || bindings.length !== 2) return ['Invalid player bindings'];
  const used = new Map<string, string>();
  for (let p = 0; p < 2; p++) {
    if (
      !bindings[p]?.move ||
      typeof bindings[p].move !== 'object' ||
      Object.keys(bindings[p].move).length !== 4 ||
      !['up', 'left', 'down', 'right'].every((k) => Object.hasOwn(bindings[p].move, k)) ||
      !Array.isArray(bindings[p]?.slots) ||
      bindings[p].slots.length !== (p ? 7 : 8)
    ) {
      errors.push(`Invalid player ${p + 1} bindings`);
      continue;
    }
    for (const [action, raw] of [
      ...Object.entries(bindings[p].move),
      ...bindings[p].slots.map((key, i) => [`slot ${i + 1}`, key]),
    ]) {
      if (
        typeof raw !== 'string' ||
        !raw ||
        ['Escape', 'Tab', 'MetaLeft', 'MetaRight'].includes(raw)
      ) {
        errors.push(`Reserved or invalid key: ${raw}`);
        continue;
      }
      const code = normalizeCode(raw);
      if (used.has(code)) errors.push(`${keyLabel(code)} conflicts with ${used.get(code)}`);
      used.set(code, `P${p + 1} ${action}`);
    }
  }
  return errors;
}
