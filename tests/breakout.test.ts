import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame } from '../src/games/BreakoutGame';
import { abilities, characters } from '../src/database/catalog';
import { emptyFrame } from '../src/input/InputState';
for (const a of abilities)
  test(`Breakout global adapter — ${a.owner}: ${a.name}`, () => {
    const game = new BreakoutGame(a.owner === 'gojo' ? 'goku' : 'gojo');
    game.launched = true;
    game.lives = 2;
    game.balls[0].y = 570;
    game.boss = { x: 560, hp: 300, maxHp: 300, fire: 2 };
    game.bullets = [{ x: 500, y: 400, vx: 0, vy: 100 }];
    game.paddle.x = game.bricks[0].x + 37;
    const hp = game.bricks.reduce((s, b) => s + b.hp, 0),
      beforeX = game.balls[0].x,
      beforeY = game.balls[0].y;
    game.applyAbility(a);
    const changed =
      game.bricks.reduce((s, b) => s + b.hp, 0) < hp ||
      game.boss.hp < 300 ||
      Object.values(game.statuses).some((v) => v > 0) ||
      game.balls.length > 1 ||
      game.lives > 2 ||
      game.balls[0].x !== beforeX ||
      game.balls[0].y !== beforeY ||
      game.zones.length > 0 ||
      game.bullets.length === 0;
    assert.ok(changed, 'Drop must change actual simulation state');
    assert.equal(game.lastAbility, a.id);
    assert.ok(game.effects.length > 0);
  });
test('every character can use the same global pool; passives only change handling', () => {
  for (const c of characters) {
    const g = new BreakoutGame(c.id, 3);
    g.applyAbility(abilities.find((a) => a.id === 'gojo:hollow-purple')!);
    assert.equal(g.lastAbility, 'gojo:hollow-purple');
    g.applyAbility(abilities.find((a) => a.id === 'goku:kamehameha')!);
    assert.equal(g.lastAbility, 'goku:kamehameha');
  }
});
test('launching, real block collisions, progression, bosses and failure', () => {
  const g = new BreakoutGame('gojo', 123);
  g.launch();
  const b = g.bricks[0];
  g.balls[0].x = b.x + 30;
  g.balls[0].y = b.y + b.h + 10;
  g.balls[0].vy = -350;
  for (let i = 0; i < 10; i++) g.update(0.016, emptyFrame());
  assert.ok(g.score > 0);
  g.bricks = [];
  g.update(0.016, emptyFrame());
  assert.equal(g.stage, 2);
  g.bricks = [];
  g.update(0.016, emptyFrame());
  assert.equal(g.stage, 3);
  assert.ok(g.boss.hp > 0);
  g.lives = 1;
  g.launched = true;
  g.balls.forEach((b) => (b.y = 700));
  g.update(0.016, emptyFrame());
  assert.equal(g.phase, 'ended');
});
test('own active slots enforce energy, cooldown, and absent slots stay inactive', () => {
  const g = new BreakoutGame('goku');
  assert.ok(g.tryCast(0));
  assert.equal(g.tryCast(0), false);
  assert.equal(g.tryCast(7), false);
  g.energy = 0;
  assert.equal(g.tryCast(1), false);
});
test('temporary balls, zones, drops and boss bullets expire with bounded effects', () => {
  const g = new BreakoutGame('gojo');
  g.applyAbility(abilities.find((a) => a.effect === 'summon')!);
  g.launch();
  for (let i = 0; i < 1200 && g.phase === 'playing'; i++) g.update(0.016, emptyFrame());
  assert.ok(g.balls.length <= 9 && g.effects.length <= 100);
});
test('ordinary brick contact reflects the ball; erase alone enables piercing', () => {
  for (const erase of [false, true]) {
    const g = new BreakoutGame('gojo', 123);
    g.launch();
    const brick = { id: 999, x: 500, y: 200, w: 74, h: 23, hp: 100, maxHp: 100, row: 0 };
    g.bricks = [brick];
    g.balls[0] = { id: 1, x: 537, y: 232, vx: 0, vy: -350, life: -1 };
    if (erase) g.statuses.erase = 3;
    g.update(1 / 60, emptyFrame());
    assert.ok(brick.hp < 100);
    assert.equal(g.balls[0].vy > 0, !erase);
  }
});
