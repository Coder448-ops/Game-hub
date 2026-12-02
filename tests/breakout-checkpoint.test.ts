import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame } from '../src/games/BreakoutGame';
import { parseBreakoutCheckpoint } from '../src/games/breakout/checkpoint';
import { abilityDatabase } from '../src/database/catalog';
import { emptyFrame } from '../src/input/InputState';
const snapshot = (g = new BreakoutGame('gojo')) => JSON.parse(JSON.stringify(g));

test('Breakout checkpoint restores deterministic physics and random state, never methods', () => {
  const g = new BreakoutGame('gojo');
  g.launch();
  for (let i = 0; i < 90; i++) g.update(1 / 60, emptyFrame());
  const raw = snapshot(g);
  raw.random = 'corrupt method';
  raw.update = null;
  raw.constructor = 'bad';
  const parsed = parseBreakoutCheckpoint(raw, 'gojo');
  assert.ok(parsed);
  assert.equal(Object.hasOwn(parsed, 'random'), false);
  assert.equal(Object.hasOwn(parsed, 'update'), false);
  const h = new BreakoutGame('gojo');
  Object.assign(h, parsed);
  for (let i = 0; i < 200; i++) {
    g.update(1 / 60, emptyFrame());
    h.update(1 / 60, emptyFrame());
  }
  assert.deepEqual(h.balls, g.balls);
  assert.deepEqual(h.bricks, g.bricks);
  assert.equal(h.score, g.score);
  assert.equal(h.random(), g.random());
});

test('old Breakout checkpoints receive bounded resource/entity defaults', () => {
  const raw = snapshot();
  for (const k of [
    'delayedImpacts',
    'remnants',
    'bloodSupplies',
    'bloodReserve',
    'techniqueShots',
    'flowSequences',
    'telekinesis',
  ])
    delete raw[k];
  const restored = parseBreakoutCheckpoint(raw, 'gojo');
  assert.ok(restored);
  assert.deepEqual(restored.techniqueShots, []);
  assert.deepEqual(restored.remnants, []);
  assert.equal(restored.bloodReserve, 30);
  assert.equal(restored.telekinesis, null);
  raw.paddle.x = 700;
  assert.notEqual(restored.paddle!.x, 700);
});

test('new authored projectile and flow state survives a detached checkpoint roundtrip', () => {
  const g = new BreakoutGame('gojo');
  g.launch();
  for (const id of [
    'naruto:rasenshuriken',
    'piccolo:hellzone-grenade',
    'tanjiro:water-breathing-constant-flux',
    'jinwoo:ruler-s-authority',
  ])
    g.applyAbility(abilityDatabase[id]);
  const restored = parseBreakoutCheckpoint(snapshot(g), 'gojo');
  assert.ok(restored);
  assert.deepEqual(restored.techniqueShots, g.techniqueShots);
  assert.deepEqual(restored.flowSequences, g.flowSequences);
  assert.deepEqual(restored.telekinesis, g.telekinesis);
});

for (const [label, mutate] of Object.entries<Record<string, (raw: any) => void>[string]>({
  'unknown character': (r) => (r.character = 'not-a-character'),
  'wrong slot count': (r) => (r.cooldowns = []),
  'NaN velocity': (r) => (r.balls[0].vy = NaN),
  'infinite resource': (r) => (r.bloodReserve = Infinity),
  'negative hit points': (r) => (r.bricks[0].hp = -1),
  'duplicate brick IDs': (r) => (r.bricks[1].id = r.bricks[0].id),
  'unsafe next ID': (r) => (r.nextId = 1),
  'unknown ability': (r) => (r.drops = [{ x: 1, y: 2, ability: 'gojo:fake' }]),
  'unknown status': (r) => (r.statuses.immortal = 1),
  'bad zone': (r) => (r.zones = [{ x: 1, y: 2, ability: 'gojo:blue' }]),
  'unbounded entity list': (r) =>
    (r.bloodSupplies = Array.from({ length: 33 }, () => ({ x: 1, y: 1, amount: 2, life: 8 }))),
  'bad projectile': (r) => (r.techniqueShots = [{ id: 1, ability: 'gojo:blue' }]),
  'invalid weights': (r) => (r.dropWeights.Secret = -1),
  'expired remnant': (r) => (r.remnants = [{ id: 800, x: 1, y: 2, life: -2 }]),
  'oversized message': (r) => (r.message = 'x'.repeat(501)),
  'nested telekinesis': (r) => (r.telekinesis = { x: [], y: 2, life: 2 }),
}))
  test(`Breakout checkpoint rejects ${label}`, () => {
    const raw = snapshot();
    mutate(raw);
    assert.equal(parseBreakoutCheckpoint(raw, 'gojo'), null);
  });

test('non-record checkpoint inputs and identity mismatches are rejected', () => {
  for (const input of [null, [], true, 'save', 1, {}, snapshot()])
    assert.equal(parseBreakoutCheckpoint(input, 'goku'), null);
});
