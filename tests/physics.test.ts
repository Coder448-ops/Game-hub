import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PhysicsWorld,
  FixedRunner,
  STEP,
  EDGE,
  SIZE,
  MAX_SPEED,
  kineticEnergy,
} from '../src/physics';
import {
  defaultConfig,
  setCount,
  applyPreset,
  cloneConfig,
  type Configuration,
} from '../src/config';
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
function config() {
  const c = defaultConfig();
  setCount(c, 2);
  applyPreset(c, 'ideal');
  c.balls.forEach((b) => Object.assign(b, { radius: 30, density: 1, spin: 0, speed: 200 }));
  return c;
}
function run(w: PhysicsWorld, seconds: number) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) w.step();
}
const energy = (w: PhysicsWorld) => w.discs.reduce((s, b) => s + kineticEnergy(b), 0);
function headOn(c = config()) {
  c.balls[0].x = 315;
  c.balls[0].y = 360;
  c.balls[0].angle = 0;
  c.balls[1].x = 405;
  c.balls[1].y = 360;
  c.balls[1].angle = 180;
  const w = new PhysicsWorld(c);
  w.launch();
  return w;
}

test('ready state frozen; launch locks and emits independent physical velocity from configured direction/speed', () => {
  const c = config();
  c.balls[0].angle = 90;
  c.balls[0].speed = 123;
  const w = new PhysicsWorld(c);
  const initial = JSON.stringify(w);
  run(w, 1);
  assert.equal(JSON.stringify(w), initial);
  assert.equal(w.launch(), true);
  assert.equal(w.launch(), false);
  near(w.discs[0].vx, 0);
  near(w.discs[0].vy, 123);
});
test('equal-mass, perfectly elastic head-on contact exchanges velocity and counts once', () => {
  const w = headOn();
  run(w, 0.1);
  const e = energy(w);
  assert.equal(w.contacts, 1);
  near(w.discs[0].vx, -200);
  near(w.discs[1].vx, 200);
  near(energy(w), e);
  run(w, 0.1);
  assert.equal(w.contacts, 1);
});
test('unequal mass follows analytic one-dimensional impulse result and transfers momentum', () => {
  const c = config();
  c.balls[1].density = 3;
  c.balls[1].speed = 0;
  const w = headOn(c),
    [a, b] = w.discs,
    px = a.mass * a.vx + b.mass * b.vx,
    e = energy(w);
  run(w, 0.2);
  near(a.vx, -100);
  near(b.vx, 100);
  near(a.mass * a.vx + b.mass * b.vx, px);
  near(energy(w), e);
});
test('restitution .5 dissipates normal kinetic energy rather than creating it', () => {
  const c = config();
  c.balls.forEach((b) => (b.restitution = 0.5));
  const w = headOn(c),
    initial = energy(w);
  run(w, 0.1);
  near(w.discs[0].vx, -100);
  near(w.discs[1].vx, 100);
  near(energy(w), initial * 0.25);
});
test('glancing impact conserves both linear momentum components and kinetic energy without friction', () => {
  const w = headOn();
  Object.assign(w.discs[0], { x: 333, y: 350, vx: 250, vy: 40 });
  Object.assign(w.discs[1], { x: 387, y: 370, vx: -150, vy: -30 });
  const [a, b] = w.discs,
    px = a.mass * a.vx + b.mass * b.vx,
    py = a.mass * a.vy + b.mass * b.vy,
    e = energy(w);
  w.step();
  near(a.mass * a.vx + b.mass * b.vx, px);
  near(a.mass * a.vy + b.mass * b.vy, py);
  near(energy(w), e);
  assert.notEqual(a.vy, 40);
  assert.equal(w.contacts, 1);
});
test('surface friction exchanges tangential velocity and spin without increasing total kinetic energy', () => {
  const w = headOn();
  w.discs.forEach((b) => (b.friction = 0.4));
  Object.assign(w.discs[0], { x: 333, y: 350, vx: 250, vy: 100 });
  Object.assign(w.discs[1], { x: 387, y: 370, vx: -150, vy: -30 });
  const e = energy(w);
  w.step();
  assert.ok(Math.abs(w.discs[0].omega) > 0.001);
  assert.ok(energy(w) <= e + 1e-6);
});
test('separating overlaps receive geometry correction, not a repeated bounce', () => {
  const w = headOn();
  Object.assign(w.discs[0], { x: 335, y: 360, vx: -100, vy: 0 });
  Object.assign(w.discs[1], { x: 385, y: 360, vx: 100, vy: 0 });
  w.step();
  near(w.discs[0].vx, -100);
  near(w.discs[1].vx, 100);
  assert.equal(w.contacts, 0);
  assert.ok(w.discs[1].x - w.discs[0].x >= 59.999);
});
test('coincident centers resolve deterministically to finite, separated circles', () => {
  const w = headOn();
  w.discs.forEach((b) => Object.assign(b, { x: 360, y: 360, vx: 0, vy: 0 }));
  w.step();
  near(w.discs[0].x, 330, 0.001);
  near(w.discs[1].x, 390, 0.001);
  assert.equal(w.contacts, 0);
});
for (const [axis, position, velocity] of [
  ['x', 61, -300],
  ['x', 659, 300],
  ['y', 61, -300],
  ['y', 659, 300],
] as const)
  test(`${axis} wall ${position}: reflects incoming normal component and keeps circle inside`, () => {
    const w = headOn(),
      a = w.discs[0];
    Object.assign(a, { x: 200, y: 200, vx: 0, vy: 0 });
    a[axis] = position;
    a[axis === 'x' ? 'vx' : 'vy'] = velocity;
    w.step();
    near(a[axis === 'x' ? 'vx' : 'vy'], -velocity);
    assert.equal(a.walls, 1);
    assert.equal(w.wallCount, 1);
    assert.ok(a.x >= 60 && a.x <= 660 && a.y >= 60 && a.y <= 660);
  });
test('corner impact reflects both axes and records each wall', () => {
  const w = headOn(),
    a = w.discs[0];
  Object.assign(a, { x: 61, y: 61, vx: -300, vy: -300 });
  w.step();
  near(a.vx, 300);
  near(a.vy, 300);
  assert.equal(a.walls, 2);
});
test('linear drag and floor friction reduce speed; angular damping reduces spin', () => {
  const c = config();
  c.linearDamping = 0.2;
  c.angularDamping = 0.7;
  c.floorFriction = 0.1;
  c.balls[0].spin = 3;
  const w = new PhysicsWorld(c);
  w.launch();
  const initial = energy(w);
  run(w, 0.1);
  assert.ok(Math.hypot(w.discs[0].vx, w.discs[0].vy) < 200);
  assert.ok(w.discs[0].omega < 3);
  assert.ok(energy(w) < initial);
});
test('rest threshold sleeps slow bodies; a moving contact wakes the resting ball', () => {
  const c = config();
  c.floorFriction = 0.5;
  c.balls.forEach((b) => {
    b.speed = 0.1;
    b.spin = 0;
  });
  const w = headOn(c);
  w.step();
  assert.ok(w.discs.every((b) => b.sleeping));
  Object.assign(w.discs[0], { x: 339, y: 360, vx: 200, vy: 0, sleeping: false });
  Object.assign(w.discs[1], { x: 399, y: 360 });
  w.step();
  assert.equal(w.discs[1].sleeping, false);
  assert.ok(w.discs[1].vx > 100);
});
test('numerical limits handle excessive internal velocity without wall tunneling', () => {
  const w = headOn(),
    b = w.discs[0];
  Object.assign(b, { vx: 1e6, vy: 0, omega: 1000 });
  w.step();
  assert.ok(Math.hypot(b.vx, b.vy) <= MAX_SPEED + 1e-6);
  assert.ok(b.omega <= 30);
  assert.ok(b.x <= SIZE - EDGE - b.radius);
});
test('pause freezes all positions, counters and event state; resume continues', () => {
  const w = headOn();
  run(w, 0.2);
  w.togglePause();
  const before = JSON.stringify(w);
  run(w, 3);
  assert.equal(JSON.stringify(w), before);
  w.togglePause();
  run(w, 0.2);
  assert.ok(w.time > 0.3);
});
test('30, 60 and 144 Hz render deltas produce identical fixed-step body positions', () => {
  const results = [30, 60, 144].map((fps) => {
    const w = new PhysicsWorld(config()),
      r = new FixedRunner();
    w.launch();
    for (let i = 0; i < fps * 6; i++) r.advance(w, 1 / fps);
    return w.discs;
  });
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[1], results[2]);
});
test('interpolation alpha stays in [0,1] and playback scales step count, not physics velocity', () => {
  for (const rate of [0.5, 1, 2]) {
    const w = headOn(),
      r = new FixedRunner();
    for (let i = 0; i < 60; i++) {
      r.advance(w, 1 / 60, rate);
      assert.ok(r.alpha >= 0 && r.alpha < 1.00001);
    }
    near(w.time, rate);
    near(Math.hypot(w.discs[0].vx, w.discs[0].vy), 200);
  }
});
test('background catch-up, invalid deltas and paused accumulator are bounded', () => {
  const w = headOn(),
    r = new FixedRunner();
  assert.equal(r.advance(w, 100, 2), 12);
  near(w.time, 0.1);
  assert.equal(r.advance(w, NaN), 0);
  w.togglePause();
  assert.equal(r.advance(w, 1), 0);
});
for (const preset of ['balanced', 'ideal', 'pinball', 'calm'])
  test(`eight-body five-minute soak / ${preset}: bounded finite discs, no sustained overlaps or energy growth, pooled impacts`, () => {
    const c = defaultConfig();
    setCount(c, 8);
    applyPreset(c, preset);
    if (preset === 'ideal')
      c.balls.forEach((b, i) => {
        b.radius = i % 2 ? 18 : 48;
        b.density = i % 2 ? 0.4 : 5;
        b.speed = i % 2 ? 650 : 400;
      });
    const w = new PhysicsWorld(cloneConfig(c));
    w.launch();
    let e = energy(w);
    for (let n = 0; n < 300 / STEP; n++) {
      w.step();
      if (n % 120 === 0) {
        const next = energy(w);
        assert.ok(next <= e + 1e-4, `energy grew ${next - e}`);
        e = next;
        for (const b of w.discs) {
          assert.ok([b.x, b.y, b.vx, b.vy, b.rotation, b.omega].every(Number.isFinite));
          assert.ok(
            b.x >= EDGE + b.radius - 1e-6 &&
              b.x <= SIZE - EDGE - b.radius + 1e-6 &&
              b.y >= EDGE + b.radius - 1e-6 &&
              b.y <= SIZE - EDGE - b.radius + 1e-6,
          );
        }
        for (let i = 0; i < 8; i++)
          for (let j = i + 1; j < 8; j++) {
            const a = w.discs[i],
              b = w.discs[j];
            assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.radius + b.radius - 0.1);
          }
      }
    }
    assert.equal(w.impacts.length, 64);
    assert.ok(w.wallCount > 0);
    assert.ok(w.contacts > 0);
  });
