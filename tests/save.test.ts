import test from 'node:test';
import assert from 'node:assert/strict';
import { SaveStore } from '../src/platform/SaveStore';
import { cloneBindings, validateBindings, type Bindings } from '../src/input/bindings';
function storage(value: unknown, denied = false) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => (typeof value === 'string' ? value : JSON.stringify(value)),
      setItem: () => {
        if (denied) throw Error('Denied');
      },
    },
  });
}
test('corrupt or malformed storage falls back to usable defaults', () => {
  for (const raw of [
    '{bad json',
    null,
    {
      version: 2,
      selection: ['not-real', 'goku'],
      favorites: null,
      settings: { bindings: null, volume: 'loud' },
    },
    {
      version: 2,
      selection: ['gojo', 'gojo'],
      records: { 'anime-ball': { score: -12, matches: 'bad' } },
    },
  ]) {
    storage(raw);
    const s = new SaveStore();
    assert.deepEqual(s.data.selection, ['gojo', 'goku']);
    assert.equal(s.data.settings.volume, 35);
    assert.equal(validateBindings(s.data.settings.bindings).length, 0);
    assert.ok(Array.isArray(s.data.favorites));
  }
});
test('valid records, preferences and bindings survive reload; storage denial cannot break gameplay', () => {
  const b = cloneBindings();
  b[0].slots[0] = 'KeyT';
  storage({
    version: 2,
    selection: ['naruto', 'goku'],
    favorites: ['anime-ball', 'invalid'],
    settings: { volume: 175, difficulty: 'Expert', bindings: b },
    records: { 'anime-ball': { score: 12, matches: 3, wins: 2, stage: 1 } },
  });
  const s = new SaveStore();
  assert.deepEqual(s.data.selection, ['naruto', 'goku']);
  assert.equal(s.data.settings.volume, 100);
  assert.equal(s.data.settings.bindings[0].slots[0], 'KeyT');
  assert.deepEqual(s.data.favorites, ['anime-ball']);
  assert.equal(s.data.records['anime-ball'].matches, 3);
  storage(null, true);
  s.result('anime-ball', 30, true);
  assert.equal(s.available, false);
  assert.equal(s.data.records['anime-ball'].score, 30);
});
test('binding validation rejects malformed movement objects and absent arrays', () => {
  for (const value of [
    null,
    {},
    [],
    [{}, {}],
    [{ move: { up: 'KeyW' }, slots: cloneBindings()[0].slots }, cloneBindings()[1]],
  ])
    assert.ok(validateBindings(value as Bindings).length);
});
