import test from 'node:test';
import assert from 'node:assert/strict';
import { InputState } from '../src/input/InputState';
import { defaultBindings, cloneBindings, validateBindings } from '../src/input/bindings';
test('exact mandatory defaults, no action or movement conflicts', () => {
  assert.deepEqual(defaultBindings[0].slots, [
    'Digit1',
    'Digit2',
    'Digit3',
    'Digit4',
    'KeyE',
    'KeyQ',
    'KeyR',
    'KeyZ',
  ]);
  assert.deepEqual(defaultBindings[1].slots, [
    'ShiftLeft',
    'ControlLeft',
    'AltLeft',
    'Period',
    'Comma',
    'Enter',
    'KeyL',
  ]);
  assert.deepEqual(validateBindings(defaultBindings), []);
});
for (let p = 0; p < 2; p++)
  for (let slot = 0; slot < defaultBindings[p].slots.length; slot++)
    test(`P${p + 1} slot ${slot + 1}: press, hold, repeat, release, no cross-player action`, () => {
      const s = new InputState();
      const key = defaultBindings[p].slots[slot];
      s.keyDown(key, 1);
      assert.equal(s.sample(p).slots[slot], true);
      assert.equal(s.sample(1 - p).slots.some(Boolean), false);
      s.endFrame();
      s.keyDown(key, 2);
      assert.equal(s.sample(p).slots.some(Boolean), false);
      s.keyUp(key);
      s.keyDown(key, 3);
      assert.equal(s.sample(p).slots[slot], true);
    });
test('both players move and cast simultaneously including modifier punctuation chords', () => {
  const s = new InputState();
  for (const key of [
    'KeyW',
    'KeyD',
    'Digit1',
    'ArrowLeft',
    'ArrowDown',
    'ShiftLeft',
    'ControlLeft',
    'AltLeft',
    'Period',
    'Comma',
    'Enter',
    'KeyL',
  ])
    s.keyDown(key, 1);
  assert.deepEqual([s.sample(0).x, s.sample(0).y], [1, -1]);
  assert.deepEqual([s.sample(1).x, s.sample(1).y], [-1, 1]);
  assert.ok(s.sample(0).slots[0]);
  assert.ok(s.sample(1).slots.every(Boolean));
});
test('right modifier aliases work without P1 interference', () => {
  const s = new InputState();
  ['ShiftRight', 'ControlRight', 'AltRight'].forEach((k) => s.keyDown(k, 1));
  assert.deepEqual(s.sample(1).slots.slice(0, 3), [true, true, true]);
  assert.ok(!s.sample(0).slots.some(Boolean));
});
test('rebinding rejects reserved and cross-player keys; defaults do not mutate', () => {
  const b = cloneBindings();
  b[0].slots[0] = 'KeyL';
  assert.ok(validateBindings(b).length);
  b[0].slots[0] = 'Escape';
  assert.ok(validateBindings(b).length);
  b[0].slots[0] = 'KeyT';
  assert.deepEqual(validateBindings(b), []);
  assert.equal(defaultBindings[0].slots[0], 'Digit1');
  const s = new InputState(b);
  s.keyDown('KeyT', 1);
  assert.ok(s.sample(0).slots[0]);
  s.clear();
  assert.ok(!s.sample(0).slots.some(Boolean));
});
test('double tap is an independent dodge, not an invented ability in an unused slot', () => {
  const s = new InputState();
  s.keyDown('KeyD', 1);
  s.endFrame();
  s.keyUp('KeyD');
  s.keyDown('KeyD', 1.15);
  assert.deepEqual(s.sample(0).dodge, { x: 1, y: 0 });
  assert.equal(s.sample(1).dodge, null);
  assert.ok(!s.sample(0).slots.some(Boolean));
});
