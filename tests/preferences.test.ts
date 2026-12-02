import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, loadPreferences, savePreferences } from '../src/roster';
function storage(raw: string | null) {
  let value = raw;
  return {
    getItem: () => value,
    setItem: (_key: string, v: string) => {
      value = v;
    },
    get value() {
      return value;
    },
  };
}
test('validated skin/aim preferences roundtrip without saving simulation or combat state', (t) => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    store = storage(null);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const p = defaults();
  p.picks = ['naruto', 'luffy'];
  p.angles = [90, 270];
  p.sound = true;
  savePreferences(p);
  assert.deepEqual(loadPreferences(), p);
  assert.equal(Object.hasOwn(JSON.parse(store.value!), 'hp'), false);
});
test('corrupt/duplicate picks, invalid angles and denied storage recover to playable defaults', (t) => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  for (const raw of [
    '{broken',
    JSON.stringify({ picks: ['gojo', 'gojo'], angles: [Infinity, -3] }),
    JSON.stringify({ picks: ['missing', 'goku'], angles: [0] }),
  ]) {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage(raw) });
    assert.deepEqual(loadPreferences(), defaults());
  }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('Denied');
    },
  });
  assert.deepEqual(loadPreferences(), defaults());
  savePreferences(defaults());
});
