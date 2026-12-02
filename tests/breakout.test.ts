import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame } from '../src/games/BreakoutGame';
import { abilities, characters } from '../src/database/catalog';
import { emptyFrame } from '../src/input/InputState';
import { abilityFixture, assertAbilityEffect, capture } from './helpers/breakoutAbilityContract';
for (const a of abilities)
  test(`Breakout owned ability — ${a.owner}: ${a.name}: intended effect, exact cost and cooldown`, () => {
    const g = abilityFixture(a),
      before = capture(g);
    const slot = characters.find((c) => c.id === a.owner)!.abilities.indexOf(a.id);
    assert.equal(g.tryCast(slot), true);
    assert.equal(g.energy, 100 - a.cost);
    assert.equal(g.cooldowns[slot], a.cooldown);
    assertAbilityEffect(g, a, before);
    const after = JSON.stringify(g);
    assert.equal(g.tryCast(slot), false);
    assert.equal(JSON.stringify(g), after, 'a cooldown rejection cannot mutate game state');
    const timers = { ...g.statuses };
    g.update(1 / 60, emptyFrame());
    assert.ok(Math.abs(g.cooldowns[slot] - (a.cooldown - 1 / 60)) < 1e-9);
    assert.ok(Math.abs(g.energy - Math.min(100, 100 - a.cost + 7 / 60)) < 1e-9);
    for (const [status, time] of Object.entries(timers))
      assert.ok(
        Math.abs(g.statuses[status] - Math.max(0, time - 1 / 60)) < 1e-9,
        `${a.id}: ${status} timer must tick`,
      );
    // Park the ordinary ball between serves to isolate timer expiry from life loss.
    // All timers still advance through the real update loop; no direct timer reset.
    g.launched = false;
    g.bullets = [];
    const duration = Math.max(a.cooldown, ...Object.values(timers)) + 0.05;
    for (let i = 0; i < Math.ceil(duration * 60); i++) g.update(1 / 60, emptyFrame());
    assert.equal(g.phase, 'playing');
    assert.equal(g.cooldowns[slot], 0);
    for (const status of Object.keys(timers)) assert.equal(g.statuses[status], 0);
  });
for (const a of abilities)
  test(`Breakout resource boundary — ${a.id}: insufficient energy is atomic; exact cost succeeds`, () => {
    const slot = characters.find((c) => c.id === a.owner)!.abilities.indexOf(a.id);
    const poor = abilityFixture(a);
    poor.energy = a.cost - 0.01;
    const snapshot = JSON.stringify(poor);
    assert.equal(poor.tryCast(slot), false);
    assert.equal(
      JSON.stringify(poor),
      snapshot,
      'failed cast must not consume blood, marks, charges, targets or cooldown',
    );
    const exact = abilityFixture(a);
    exact.energy = a.cost;
    const before = capture(exact);
    assert.equal(exact.tryCast(slot), true);
    assert.equal(exact.energy, 0);
    assert.equal(exact.cooldowns[slot], a.cooldown);
    assertAbilityEffect(exact, a, before);
  });

test('every character can use foreign global drops and they deal actual beam damage without slot cost', () => {
  for (const c of characters) {
    for (const id of ['gojo:hollow-purple', 'goku:kamehameha']) {
      const a = abilities.find((a) => a.id === id)!,
        g = abilityFixture(a, c.id),
        before = capture(g);
      assert.equal(g.applyAbility(a), true);
      assertAbilityEffect(g, a, before);
      assert.equal(g.energy, 100);
      assert.ok(g.cooldowns.every((cd) => cd === 0));
    }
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
test('temporary companions, fields and VFX expire at their lifetime boundary; escaped drops and bullets are removed', () => {
  const a = abilities.find((a) => a.id === 'naruto:shadow-clone-jutsu')!,
    g = abilityFixture(a);
  g.bullets = [];
  g.balls[0].x = 1000;
  g.balls[0].vy = -110;
  assert.equal(g.applyAbility(a), true);
  assert.equal(g.balls.length, 3);
  assert.deepEqual(
    g.balls.slice(1).map((b) => b.life),
    [12, 12],
  );
  assert.equal(g.applyAbility(abilities.find((a) => a.id === 'sukuna:malevolent-shrine')!), true);
  assert.equal(g.zones.length, 1);
  assert.ok(g.effects.length > 0);
  // Exercise the precise lifetime boundary without a 12-second incidental rally.
  for (const ball of g.balls.slice(1)) ball.life = 1 / 120;
  g.zones[0].life = 1 / 120;
  for (const fx of g.effects) fx.life = 1 / 120;
  g.update(1 / 240, emptyFrame());
  assert.equal(g.balls.length, 3);
  assert.equal(g.zones.length, 1);
  assert.ok(g.effects.length > 0);
  const hp = g.bricks.map((b) => b.hp);
  // No expired zone may deliver one extra tick while being cleaned up.
  g.zones[0].tick = 0;
  g.drops = [{ x: 950, y: 619, ability: a.id }];
  g.bullets = [{ x: 950, y: 629, vx: 0, vy: 120 }];
  for (const fx of g.effects) fx.life = 1 / 120;
  g.update(1 / 60, emptyFrame());
  assert.deepEqual(
    g.balls.map((b) => b.id),
    [20001],
  );
  assert.equal(g.zones.length, 0);
  assert.equal(g.effects.length, 0);
  assert.equal(g.drops.length, 0);
  assert.equal(g.bullets.length, 0);
  assert.deepEqual(
    g.bricks.map((b) => b.hp),
    hp,
  );
  assert.equal(g.lastDrop, '');
});

test('Hellzone holds all six orbs without movement or damage, then converges and hits exactly once per orb', () => {
  const a = abilities.find((a) => a.id === 'piccolo:hellzone-grenade')!,
    g = abilityFixture(a);
  g.bricks.splice(1, 1);
  g.bullets = [];
  g.balls[0].x = 1000;
  g.balls[0].y = 450;
  g.balls[0].vy = -110;
  assert.equal(g.tryCast(1), true);
  assert.equal(g.techniqueShots.length, 6);
  const positions = g.techniqueShots.map((s) => [s.x, s.y]);
  for (let i = 0; i < 72; i++) g.update(1 / 120, emptyFrame());
  assert.deepEqual(
    g.techniqueShots.map((s) => [s.x, s.y]),
    positions,
  );
  assert.ok(g.techniqueShots.every((s) => Math.abs(s.windup - 0.2) < 1e-9));
  assert.deepEqual(
    g.bricks.map((b) => b.hp),
    [1000, 600],
  );
  for (let i = 0; i < 72; i++) g.update(1 / 120, emptyFrame());
  assert.equal(g.techniqueShots.length, 0);
  assert.deepEqual(
    g.bricks.map((b) => b.hp),
    [1000 - (6 * a.damage) / 2, 600],
  );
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
