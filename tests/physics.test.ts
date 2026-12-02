import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PhysicsWorld,
  FixedRunner,
  STEP,
  EDGE,
  SIZE,
  RADIUS,
  INITIAL_SPEED,
  direction,
} from '../src/physics';
const near = (a: number, b: number, tolerance = 1e-7) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
function advance(w: PhysicsWorld, seconds: number) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) w.step();
}

test('ready state stays frozen until one aim lock; launch cannot be re-aimed mid-run', () => {
  const w = new PhysicsWorld(),
    before = structuredClone(w.discs);
  advance(w, 2);
  assert.deepEqual(w.discs, before);
  assert.equal(w.time, 0);
  assert.equal(w.launch([25, 205]), true);
  assert.equal(w.launch([90, 90]), false);
  near(w.discs[0].vx, direction(25).vx);
  near(w.discs[1].vy, direction(205).vy);
  advance(w, 0.5);
  assert.notDeepEqual(w.discs, before);
  near(w.energy, INITIAL_SPEED ** 2);
});

test('head-on physical collision exchanges normal velocity and counts only one contact', () => {
  const w = new PhysicsWorld();
  w.launch([0, 180]);
  Object.assign(w.discs[0], { x: 310, y: 360, vx: 200, vy: 0 });
  Object.assign(w.discs[1], { x: 390, y: 360, vx: -100, vy: 0 });
  const energy = w.energy;
  w.step();
  near(w.discs[0].vx, -100);
  near(w.discs[1].vx, 200);
  near(w.energy, energy);
  assert.equal(w.contacts, 1);
  near(w.peakImpact, 300);
  advance(w, 0.2);
  assert.equal(w.contacts, 1);
  assert.ok(w.discs[0].x < w.discs[1].x - RADIUS * 2);
});

test('glancing collision conserves both momentum components and kinetic energy, and changes both directions', () => {
  const w = new PhysicsWorld();
  w.launch([0, 180]);
  const [a, b] = w.discs;
  Object.assign(a, { x: 320, y: 340, vx: 250, vy: 60 });
  Object.assign(b, { x: 399, y: 360, vx: -180, vy: -40 });
  const px = a.vx + b.vx,
    py = a.vy + b.vy,
    energy = w.energy;
  w.step();
  near(a.vx + b.vx, px);
  near(a.vy + b.vy, py);
  near(w.energy, energy);
  assert.notEqual(a.vy, 60);
  assert.notEqual(b.vy, -40);
  assert.equal(w.contacts, 1);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 2 * RADIUS - 1e-7);
});

test('separating overlaps repair geometry without another impulse, damage or contact', () => {
  const w = new PhysicsWorld();
  w.launch([0, 180]);
  const [a, b] = w.discs;
  Object.assign(a, { x: 320, y: 340, vx: -100, vy: 0 });
  Object.assign(b, { x: 399, y: 340, vx: 100, vy: 0 });
  w.step();
  assert.equal(w.contacts, 0);
  near(a.vx, -100);
  near(b.vx, 100);
  near(Math.hypot(b.x - a.x, b.y - a.y), 84);
});

test('coincident centers recover finite positions rather than NaN', () => {
  const w = new PhysicsWorld();
  w.launch([0, 180]);
  Object.assign(w.discs[0], { x: 360, y: 360, vx: 0, vy: 0 });
  Object.assign(w.discs[1], { x: 360, y: 360, vx: 0, vy: 0 });
  w.step();
  assert.deepEqual(
    w.discs.map((d) => [d.x, d.y]),
    [
      [318, 360],
      [402, 360],
    ],
  );
  assert.equal(w.contacts, 0);
});

for (const [axis, position, velocity] of [
  ['x', EDGE + RADIUS + 1, -310],
  ['x', SIZE - EDGE - RADIUS - 1, 310],
  ['y', EDGE + RADIUS + 1, -310],
  ['y', SIZE - EDGE - RADIUS - 1, 310],
] as const)
  test(`${axis} wall at ${position}: reflects only the incoming component without losing speed`, () => {
    const w = new PhysicsWorld();
    w.launch([0, 180]);
    const disc = w.discs[0];
    disc.x = 180;
    disc.y = 180;
    disc.vx = 0;
    disc.vy = 0;
    disc[axis] = position;
    disc[axis === 'x' ? 'vx' : 'vy'] = velocity;
    const energy = w.energy;
    w.step();
    near(disc[axis === 'x' ? 'vx' : 'vy'], -velocity);
    assert.equal(disc.walls, 1);
    near(w.energy, energy);
    assert.ok(disc.x >= EDGE + RADIUS && disc.x <= SIZE - EDGE - RADIUS);
    assert.ok(disc.y >= EDGE + RADIUS && disc.y <= SIZE - EDGE - RADIUS);
  });

test('default directions produce actual ball contact, wall bounces and ongoing motion without a winner', () => {
  const w = new PhysicsWorld();
  w.launch([25, 205]);
  advance(w, 8);
  assert.ok(w.contacts > 0);
  assert.ok(w.discs.every((d) => d.walls > 0));
  assert.equal(w.phase, 'running');
  assert.ok(w.discs.every((d) => d.distance > 1000));
  near(w.energy, INITIAL_SPEED ** 2);
});

for (const angles of [
  [0, 180],
  [25, 205],
  [90, 270],
  [38, 160],
  [230, 325],
  [359, 2],
] as [number, number][])
  test(`five-minute soak ${angles}: finite bounded discs, conserved energy and bounded visual history`, () => {
    const w = new PhysicsWorld();
    w.launch(angles);
    const energy = w.energy;
    advance(w, 300);
    for (const d of w.discs) {
      assert.ok([d.x, d.y, d.vx, d.vy, d.angle].every(Number.isFinite));
      assert.ok(d.x >= EDGE + RADIUS && d.x <= SIZE - EDGE - RADIUS);
      assert.ok(d.y >= EDGE + RADIUS && d.y <= SIZE - EDGE - RADIUS);
    }
    near(w.energy, energy, 1e-5);
    assert.ok(w.impacts.length <= 16);
    assert.equal(w.phase, 'running');
  });

test('pause freezes positions, counts and elapsed time; resume continues from the same state', () => {
  const w = new PhysicsWorld();
  w.launch([25, 205]);
  advance(w, 2);
  w.togglePause();
  const before = JSON.stringify(w);
  advance(w, 3);
  assert.equal(JSON.stringify(w), before);
  w.togglePause();
  advance(w, 0.2);
  assert.ok(w.time > 2.1);
  assert.notEqual(JSON.stringify(w), before);
});

test('render cadence never changes physics: identical fixed-step states at 30, 60 and 144 Hz', () => {
  const results = [30, 60, 144].map((fps) => {
    const w = new PhysicsWorld(),
      runner = new FixedRunner();
    w.launch([25, 205]);
    for (let i = 0; i < fps * 6; i++) runner.advance(w, 1 / fps);
    return w;
  });
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[1], results[2]);
});

test('playback changes step count rather than the physical velocities and bounds background catch-up', () => {
  for (const rate of [0.5, 1, 2]) {
    const w = new PhysicsWorld(),
      runner = new FixedRunner();
    w.launch([25, 205]);
    for (let i = 0; i < 60; i++) runner.advance(w, 1 / 60, rate);
    near(w.time, rate);
    near(w.energy, INITIAL_SPEED ** 2);
  }
  const w = new PhysicsWorld(),
    runner = new FixedRunner();
  w.launch([25, 205]);
  assert.equal(runner.advance(w, 100, 2), 12);
  near(w.time, 0.1);
  assert.equal(runner.advance(w, NaN), 0);
  w.togglePause();
  assert.equal(runner.advance(w, 1), 0);
});

test('initial-aim directions clamp non-finite input without introducing random forces', () => {
  assert.deepEqual(direction(NaN), direction(0));
  near(Math.hypot(...Object.values(direction(245))), INITIAL_SPEED);
});
