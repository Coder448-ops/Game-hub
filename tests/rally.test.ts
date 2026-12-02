import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame } from '../src/games/BreakoutGame';
import { serveVelocity } from '../src/games/breakout/rally';
import { emptyFrame } from '../src/input/InputState';
import { parseBreakoutCheckpoint } from '../src/games/breakout/checkpoint';
function game() {
  const g = new BreakoutGame('gojo');
  g.bricks = [{ id: 10001, x: 500, y: 200, w: 74, h: 23, hp: 1000, maxHp: 1000, row: 0 }];
  g.balls = [{ id: 20001, x: 560, y: 540, vx: 0, vy: 350, life: -1 }];
  g.launched = true;
  return g;
}
function returnBall(g: BreakoutGame) {
  Object.assign(g.balls[0], { x: g.paddle.x, y: 540, vx: 0, vy: 350 });
  g.update(1 / 60, emptyFrame());
}

test('precision serve has constant speed, bounded upward angles and actual mirrored launch trajectories', () => {
  for (const aim of [-1, -0.5, 0, 0.5, 1]) {
    const g = game();
    g.launched = false;
    g.serveAim = aim;
    g.launch();
    const v = serveVelocity(aim);
    assert.equal(g.balls[0].vx, v.vx);
    assert.equal(g.balls[0].vy, v.vy);
    assert.ok(Math.abs(Math.hypot(v.vx, v.vy) - 385) < 1e-9);
    assert.ok(v.vy < -200);
    const x = g.balls[0].x;
    g.update(1 / 60, emptyFrame());
    assert.ok(Math.abs(g.balls[0].x - x - v.vx / 60) < 1e-8);
  }
  assert.deepEqual(serveVelocity(Infinity), serveVelocity(0.4));
  assert.deepEqual(serveVelocity(200), serveVelocity(1));
  assert.equal(serveVelocity(-0.5).vx, -serveVelocity(0.5).vx);
});

test('five genuine primary-ball paddle returns charge exactly one rescue without energy or technique costs', () => {
  const g = game();
  for (let i = 1; i <= 5; i++) {
    returnBall(g);
    assert.equal(g.rally, i);
    assert.equal(g.paddleReturns, i);
    assert.equal(g.rescueReady, i === 5);
    assert.ok(g.balls[0].vy < 0);
  }
  returnBall(g);
  assert.equal(g.rally, 5);
  assert.equal(g.paddleReturns, 6);
  assert.equal(g.energy, 100);
  assert.equal(g.casts.length, 0);
  assert.ok(g.cooldowns.every((cd) => cd === 0));
});

test('floor rescue reverses a missed primary ball once, preserves life and can be re-earned, not reused free', () => {
  const g = game();
  for (let i = 0; i < 5; i++) returnBall(g);
  Object.assign(g.balls[0], { x: 950, y: 612, vy: 400 });
  g.update(1 / 60, emptyFrame());
  assert.equal(g.lives, 3);
  assert.equal(g.rescues, 1);
  assert.equal(g.rescueReady, false);
  assert.equal(g.rally, 0);
  assert.ok(g.balls[0].vy <= -300);
  assert.ok(g.balls[0].y < 600);
  Object.assign(g.balls[0], { x: 950, y: 634, vy: 400 });
  g.update(1 / 60, emptyFrame());
  assert.equal(g.lives, 2);
  assert.equal(g.launched, false);
  assert.equal(g.rescues, 1);
  g.launch();
  for (let i = 0; i < 5; i++) returnBall(g);
  assert.equal(g.rescueReady, true);
});

test('temporary companions cannot farm rally charge or consume a reserved rescue', () => {
  const g = game();
  g.balls[0].life = 4;
  for (let i = 0; i < 6; i++) returnBall(g);
  assert.equal(g.rally, 0);
  assert.equal(g.paddleReturns, 0);
  g.rally = 5;
  g.rescueReady = true;
  g.balls.push({ id: 20002, x: 300, y: 450, vx: 0, vy: -110, life: -1 });
  Object.assign(g.balls[0], { x: 950, y: 634, vy: 400 });
  g.update(1 / 60, emptyFrame());
  assert.deepEqual(
    g.balls.map((b) => b.id),
    [20002],
  );
  assert.equal(g.rescueReady, true);
  assert.equal(g.rescues, 0);
});

test('ordinary misses reset the rally and the barrier does not waste the earned rescue', () => {
  const g = game();
  returnBall(g);
  Object.assign(g.balls[0], { x: 950, y: 634, vy: 400 });
  g.update(1 / 60, emptyFrame());
  assert.equal(g.rally, 0);
  g.launch();
  for (let i = 0; i < 5; i++) returnBall(g);
  g.statuses.barrier = 3;
  Object.assign(g.balls[0], { x: 950, y: 596, vy: 400 });
  g.update(1 / 60, emptyFrame());
  assert.equal(g.rescueReady, true);
  assert.equal(g.rescues, 0);
  assert.ok(g.balls[0].vy < 0);
});

test('precision serve is idempotent: repeated serves cannot redirect a live ball', () => {
  const g = game();
  const before = structuredClone(g.balls);
  g.serveAim = -1;
  g.launch();
  assert.deepEqual(g.balls, before);
});

test('rally/aim checkpoints migrate safely and reject corrupt rewards, counters and nonfinite angles', () => {
  const g = new BreakoutGame('gojo');
  g.rally = 5;
  g.rescueReady = true;
  g.serveAim = -0.75;
  g.paddleReturns = 7;
  g.rescues = 2;
  const raw = JSON.parse(JSON.stringify(g));
  const restored = parseBreakoutCheckpoint(raw, 'gojo');
  assert.ok(restored);
  assert.equal(restored.serveAim, -0.75);
  assert.equal(restored.rescueReady, true);
  assert.equal(restored.paddleReturns, 7);
  assert.equal(restored.rescues, 2);
  for (const [key, value] of [
    ['serveAim', NaN],
    ['serveAim', 2],
    ['rally', 6],
    ['rally', 1.5],
    ['rescueReady', false],
    ['paddleReturns', -1],
    ['rescues', '2'],
  ] as const) {
    assert.equal(parseBreakoutCheckpoint({ ...raw, [key]: value }, 'gojo'), null, key);
  }
  for (const key of ['serveAim', 'rally', 'rescueReady', 'paddleReturns', 'rescues'])
    delete raw[key];
  const legacy = parseBreakoutCheckpoint(raw, 'gojo');
  assert.ok(legacy);
  assert.equal(legacy.serveAim, 0.4);
  assert.equal(legacy.rally, 0);
  assert.equal(legacy.rescueReady, false);
});
