import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultPreferences, loadPreferences, savePreferences, balls } from '../src/roster';
import {
  defaultConfig,
  configurationErrors,
  setCount,
  randomize,
  loadConfiguration,
  saveConfiguration,
  applyPreset,
  massOf,
} from '../src/config';
function mockStorage(t: { after: (f: () => void) => void }, throwing = false) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (throwing) throw new Error('denied');
      return {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      };
    },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return store;
}
test('valid configuration and independent audio/display settings round trip without simulation state', (t) => {
  mockStorage(t);
  const c = defaultConfig();
  c.mode = 'sandbox';
  assert.equal(saveConfiguration(c), true);
  assert.deepEqual(loadConfiguration(), c);
  const p = defaultPreferences();
  p.uiVolume = 0.1;
  p.effectsVolume = 0.9;
  p.muted = true;
  savePreferences(p);
  assert.deepEqual(loadPreferences(), p);
});
test('denied storage leaves playable defaults and honest save failure', (t) => {
  mockStorage(t, true);
  assert.deepEqual(loadPreferences(), defaultPreferences());
  assert.equal(loadConfiguration(), null);
  assert.equal(saveConfiguration(defaultConfig()), false);
  savePreferences(defaultPreferences());
});
test('corrupt saved data safely rejected', (t) => {
  const s = mockStorage(t);
  s.set('anime-lab-configuration-v2', '{bad');
  s.set('anime-lab-settings-v2', 'null');
  assert.equal(loadConfiguration(), null);
  assert.deepEqual(loadPreferences(), defaultPreferences());
});
test('validator rejects malformed, non-finite, out-of-bounds, overlapping and excessive configurations', () => {
  for (const c of [
    null,
    {},
    'text',
    { version: 2, mode: 'free', theme: 'neon', balls: [null, null] },
  ])
    assert.ok(configurationErrors(c).length);
  for (const mutate of [
    (c: ReturnType<typeof defaultConfig>) => {
      c.balls[0].x = -2;
    },
    (c: ReturnType<typeof defaultConfig>) => {
      c.balls[0].x = c.balls[1].x;
      c.balls[0].y = c.balls[1].y;
    },
    (c: ReturnType<typeof defaultConfig>) => {
      c.balls[0].density = NaN;
    },
    (c: ReturnType<typeof defaultConfig>) => {
      c.duration = 1;
    },
    (c: ReturnType<typeof defaultConfig>) => {
      c.balls[0].skin = 'unknown';
    },
  ]) {
    const c = defaultConfig();
    mutate(c);
    assert.ok(configurationErrors(c).length);
  }
});
test('all six original materials have artwork and distinct mass/bounce properties', () => {
  assert.equal(balls.length, 6);
  assert.equal(new Set(balls.map((b) => b.image)).size, 6);
  assert.equal(new Set(balls.map(massOf)).size, 6);
  assert.ok(new Set(balls.map((b) => b.restitution)).size > 3);
});
test('all supported counts and randomized configurations start non-overlapping', () => {
  for (let n = 2; n <= 8; n++) {
    const c = defaultConfig();
    setCount(c, n);
    for (let i = 0; i < 100; i++) {
      randomize(c);
      assert.equal(c.balls.length, n);
      assert.deepEqual(configurationErrors(c), []);
    }
  }
});
test('presets configure physical losses and velocities without adding forces', () => {
  const c = defaultConfig();
  applyPreset(c, 'ideal');
  assert.equal(c.linearDamping, 0);
  assert.equal(c.floorFriction, 0);
  assert.ok(c.balls.every((b) => b.restitution === 1 && b.friction === 0));
  applyPreset(c, 'calm');
  assert.ok(c.balls.every((b) => b.speed === 160));
  assert.ok(c.linearDamping > 0);
});

test('preceding physics-only sound/trail choices migrate without overwriting newer volume settings', (t) => {
  const s = mockStorage(t);
  s.set('anime-ball-physics-v1', JSON.stringify({ sound: false, trails: false }));
  assert.equal(loadPreferences().muted, true);
  assert.equal(loadPreferences().trails, false);
  const p = defaultPreferences();
  p.muted = false;
  p.effectsVolume = 0.7;
  savePreferences(p);
  assert.deepEqual(loadPreferences(), p);
  assert.ok(s.has('anime-ball-physics-v1'));
});
