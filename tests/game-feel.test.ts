import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimeBallWorld } from '../src/games/AnimeBallWorld';
import { BreakoutGame, type Brick } from '../src/games/BreakoutGame';
import { emptyFrame } from '../src/input/InputState';
import { abilities } from '../src/database/catalog';
import { FixedClock } from '../src/engine/FixedClock';
import { rarityWeights, rollGlobalDrop, validDropWeights } from '../src/database/drops';

test('fixed physics gives 60 ticks per second at 30, 60 and 144Hz', () => {
  for (const hz of [30, 60, 144]) {
    const clock = new FixedClock();
    let ticks = 0;
    for (let i = 0; i < hz; i++) ticks += clock.advance(1 / hz);
    assert.equal(ticks, 60, `${hz}Hz`);
  }
});
test('fixed clock caps background catchup, rejects invalid deltas, and resets', () => {
  const c = new FixedClock();
  assert.equal(c.advance(30), 6);
  assert.equal(c.advance(NaN), 0);
  assert.equal(c.advance(-1), 0);
  c.advance(0.005);
  c.reset();
  assert.equal(c.advance(0.012), 0);
});
test('perfect returns reward actual timing, with return lock against overlapping double bounces', () => {
  const w = new AnimeBallWorld({
    characters: ['gojo', 'goku'],
    mode: 'local',
    difficulty: 'Normal',
    bots: 1,
    seed: 12,
  });
  const [a, b] = w.fighters;
  a.energy = 40;
  Object.assign(w.rally, { x: a.x + 45, y: a.y, wait: 0, target: a.id });
  assert.ok(w.parry(a));
  assert.equal(w.returns[a.id].perfect, 1);
  assert.equal(a.energy, 48);
  assert.equal(w.bestRally, 1);
  b.x = w.rally.x;
  b.y = w.rally.y;
  assert.equal(w.parry(b), false);
  assert.equal(w.rally.chain, 1);
});
test('defensive auto-returns are not awarded perfect timing energy', () => {
  const w = new AnimeBallWorld({
    characters: ['gojo', 'goku'],
    mode: 'local',
    difficulty: 'Normal',
    bots: 1,
  });
  const a = w.fighters[0];
  a.energy = 30;
  Object.assign(w.rally, { x: a.x + 30, y: a.y, wait: 0, target: a.id });
  assert.ok(w.parry(a, true));
  assert.equal(w.returns[a.id].perfect, 0);
  assert.equal(a.energy, 30);
});
const block = (id: number, x: number, kind: Brick['kind'] = 'normal'): Brick => ({
  id,
  x,
  y: 200,
  w: 74,
  h: 23,
  hp: 12,
  maxHp: 12,
  row: 0,
  kind,
});
test('destruction chains earn bounded score multipliers and time out', () => {
  const w = new BreakoutGame('gojo');
  w.bricks = Array.from({ length: 8 }, (_, i) => block(i, 100 + i * 85));
  w.applyAbility({ ...abilities.find((a) => a.effect === 'disc')!, damage: 30 });
  assert.equal(w.combo, 8);
  assert.equal(w.bestCombo, 8);
  assert.equal(w.multiplier, 2);
  assert.equal(w.destroyed, 8);
  w.bricks = [block(100, 100)];
  for (let i = 0; i < 250; i++) w.update(1 / 60, emptyFrame());
  assert.equal(w.combo, 0);
  assert.equal(w.multiplier, 1);
});
test('explosive bricks chain to neighbors and never recurse twice on a dead brick', () => {
  const w = new BreakoutGame('gojo');
  w.bricks = [block(1, 500, 'explosive'), block(2, 581, 'explosive'), block(3, 662), block(4, 900)];
  w.launched = true;
  w.balls[0] = { id: 1, x: 537, y: 233, vx: 0, vy: -350, life: -1 };
  w.update(1 / 60, emptyFrame());
  assert.equal(w.destroyed, 3);
  assert.equal(w.bricks.length, 1);
  assert.equal(w.bricks[0].id, 4);
});
test('new stages introduce armored and explosive bricks without changing selected identity', () => {
  const w = new BreakoutGame('gojo');
  w.bricks = [];
  w.update(1 / 60, emptyFrame());
  assert.equal(w.stage, 2);
  assert.ok(w.bricks.some((b) => b.kind === 'explosive'));
  w.bricks = [];
  w.update(1 / 60, emptyFrame());
  assert.ok(w.bricks.some((b) => b.kind === 'armored'));
});
test('pointer paddle position is clamped to the exact same physical rails', () => {
  const w = new BreakoutGame('goku'),
    f = emptyFrame();
  f.pointerX = -100;
  w.update(1 / 60, f);
  assert.equal(w.paddle.x, 60 + w.paddle.width / 2);
  f.pointerX = 5000;
  w.update(1 / 60, f);
  assert.equal(w.paddle.x, 1060 - w.paddle.width / 2);
});
test('custom rarity odds apply to the global pool and invalid weights cannot produce a drop', () => {
  const weights = { ...rarityWeights };
  for (const k of Object.keys(weights) as (keyof typeof weights)[])
    weights[k] = k === 'Secret' ? 100 : 0;
  assert.ok(validDropWeights(weights));
  for (let i = 0; i < 20; i++) assert.equal(rollGlobalDrop(() => i / 20, weights).rarity, 'Secret');
  for (const bad of [
    {},
    null,
    { ...rarityWeights, Common: -1 },
    Object.fromEntries(Object.keys(weights).map((k) => [k, 0])),
    { ...rarityWeights, Rare: NaN },
  ]) {
    assert.equal(validDropWeights(bad), false);
    assert.throws(() => rollGlobalDrop(Math.random, bad as typeof weights));
  }
});

test('repulsion is a bounded local blast, not an instant whole-board clear', () => {
  const w = new BreakoutGame('gojo');
  const count = w.bricks.length;
  w.applyAbility(abilities.find((a) => a.id === 'gojo:red')!);
  assert.ok(w.bricks.length > count / 2);
  assert.ok(w.bricks.length < count);
});
test('guardian cannot shoot before serve and stacked ball speed remains collidable', () => {
  const w = new BreakoutGame('gojo');
  w.boss = { x: 560, hp: 300, maxHp: 300, fire: 0.01 };
  for (let i = 0; i < 120; i++) w.update(1 / 60, emptyFrame());
  assert.equal(w.bullets.length, 0);
  w.launch();
  w.balls[0].vx = 3000;
  w.balls[0].vy = -3000;
  w.update(1 / 60, emptyFrame());
  assert.ok(Math.hypot(w.balls[0].vx, w.balls[0].vy) <= 1000.0001);
  assert.ok(w.bullets.length > 0);
});
