import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame, type Brick } from '../src/games/BreakoutGame';
import { abilityDatabase, globalCharacterById, characters } from '../src/database/catalog';
import { ballRoster, ballTarget } from '../src/database/ballRoster';
import { requiredFranchises } from '../src/database/franchises';
import { emptyFrame } from '../src/input/InputState';
import { predictLanding } from '../src/games/breakout/prediction';
import { parseBreakoutCheckpoint } from '../src/games/breakout/checkpoint';
const brick = (id: number, x = 300, y = 200): Brick => ({
  id,
  x,
  y,
  w: 74,
  h: 23,
  hp: 100,
  maxHp: 100,
  row: 0,
});
const cast = (g: BreakoutGame, id: string) => g.applyAbility(abilityDatabase[id]);
const advance = (g: BreakoutGame, seconds: number) => {
  for (let i = 0; i < Math.ceil(seconds * 120); i++) g.update(1 / 120, emptyFrame());
};
function fixture(character = 'goku') {
  const g = new BreakoutGame(character);
  g.bricks = [
    brick(10001),
    brick(10002, 382),
    brick(10003, 464),
    brick(10004, 546),
    brick(10005, 628),
    brick(10006, 900),
  ];
  g.balls = [{ id: 9999, x: 1000, y: 440, vx: 0, vy: -110, life: -1 }];
  g.launched = true;
  return g;
}

test('Solo Leveling has five actual distinct playable identities, not forms or research padding', () => {
  const rows = characters.filter((c) => c.franchise === 'Solo Leveling');
  assert.deepEqual(rows.map((c) => c.id).sort(), [
    'baek-yoonho',
    'cha-hae-in',
    'choi-jong-in',
    'igris',
    'jinwoo',
  ]);
  for (const c of rows) {
    assert.ok(c.abilities.length >= 2);
    assert.equal(globalCharacterById[c.id], c);
    for (const id of c.abilities) assert.equal(abilityDatabase[id].owner, c.id);
  }
  for (const id of ['cha-hae-in', 'choi-jong-in', 'baek-yoonho', 'igris']) {
    const c = globalCharacterById[id];
    assert.equal(c.implementation.identity, 'reviewed');
    assert.equal(c.canonAbilities.length, 2);
    for (const a of c.canonAbilities)
      assert.ok(a.gameAbilityIds.every((id) => abilityDatabase[id]?.owner === c.id));
  }
  assert.deepEqual(ballTarget.franchises, requiredFranchises);
  assert.deepEqual(
    ballRoster.map((c) => c.character),
    ['gojo', 'goku'],
  );
});

test('Sword Dance is a fast four-hit equal-damage sequence, not Constant Flux momentum', () => {
  const g = fixture();
  cast(g, 'cha-hae-in:sword-dance');
  assert.ok(g.bricks.every((b) => b.hp === 100));
  advance(g, 0.5);
  assert.deepEqual(
    g.bricks.map((b) => b.hp),
    [86, 86, 86, 86, 100, 100],
  );
  assert.equal(g.flowSequences.length, 0);
});

test('Sword Dance stops at gaps rather than jumping across the screen', () => {
  const g = fixture();
  g.bricks = [brick(10001), brick(10002, 800)];
  cast(g, 'cha-hae-in:sword-dance');
  advance(g, 0.5);
  assert.deepEqual(
    g.bricks.map((b) => b.hp),
    [86, 100],
  );
  assert.equal(g.flowSequences.length, 0);
});

test('Sword of Light has a narrow aimed path and no persistent global beam state', () => {
  const g = fixture();
  cast(g, 'cha-hae-in:sword-of-light');
  assert.equal(g.bricks[0].hp, 64);
  assert.equal(g.bricks.at(-1)!.hp, 100);
  assert.equal(g.zones.length, 0);
  assert.equal(g.techniqueShots.length, 0);
  assert.ok(g.effects.some((e) => e.kind === 'slash' && e.endX !== undefined));
});

test('Flame Spear launches three diverging physical shots and deals no immediate damage', () => {
  const g = fixture();
  cast(g, 'choi-jong-in:flame-spear');
  assert.equal(g.techniqueShots.length, 3);
  assert.ok(g.bricks.every((b) => b.hp === 100));
  assert.equal(new Set(g.techniqueShots.map((s) => s.vx)).size, 3);
  advance(g, 0.8);
  assert.ok(g.bricks.some((b) => b.hp < 100));
  assert.equal(g.bricks.at(-1)!.hp, 100);
});

test('Flame Prison only damages and intercepts bullets within its visible local net', () => {
  const g = fixture();
  cast(g, 'choi-jong-in:flame-prison');
  const z = g.zones[0];
  g.bullets = [
    { x: z.x, y: z.y, vx: 0, vy: 100 },
    { x: 950, y: 400, vx: 0, vy: 100 },
  ];
  advance(g, 0.1);
  assert.equal(g.zones.length, 1);
  assert.equal(g.bullets.length, 1);
  assert.equal(g.bullets[0].x, 950);
  assert.equal(g.statuses.ice, undefined);
  assert.equal(g.statuses.stun, undefined);
  assert.ok(g.bricks[0].hp < 100);
  assert.equal(g.bricks.at(-1)!.hp, 100);
  advance(g, 3.1);
  assert.equal(g.zones.length, 0);
});

test('beast transformation raises physical hit damage without widening the paddle or adding summons', () => {
  const g = fixture('baek-yoonho');
  g.bricks = [brick(10001, 500, 200), brick(10002, 900)];
  g.balls = [{ id: 9999, x: 537, y: 233, vx: 0, vy: -350, life: -1 }];
  const width = g.paddle.width;
  cast(g, 'baek-yoonho:beast-transformation');
  advance(g, 0.025);
  assert.equal(g.statuses.transform, undefined);
  assert.equal(g.balls.length, 1);
  assert.equal(g.paddle.width, width);
  assert.equal(g.bricks[0].hp, 100 - 18 * 1.35);
  assert.equal(g.lives, 3);
});

test('Eyes of the Beast grants a readable prediction state, not auto aim or damage', () => {
  const g = fixture('baek-yoonho');
  const x = g.paddle.x;
  cast(g, 'baek-yoonho:eyes-of-the-beast');
  advance(g, 0.1);
  assert.equal(g.paddle.x, x);
  assert.equal(g.statuses.instinct, undefined);
  assert.ok(g.statuses.appraisal > 4);
  assert.ok(g.bricks.every((b) => b.hp === 100));
  advance(g, 5);
  assert.equal(g.statuses.appraisal, 0);
});

test('landing hint reflects either side wall and rejects upward or invalid trajectories', () => {
  assert.equal(predictLanding({ x: 560, y: 400, vx: 0, vy: 150 }), 560);
  assert.equal(predictLanding({ x: 1000, y: 400, vx: 200, vy: 150 }), 920);
  assert.equal(predictLanding({ x: 100, y: 400, vx: -200, vy: 150 }), 220);
  assert.equal(predictLanding({ x: 100, y: 400, vx: 200, vy: -150 }), null);
  assert.equal(predictLanding({ x: NaN, y: 400, vx: 200, vy: 150 }), null);
  for (let vx = -10000; vx <= 10000; vx += 100) {
    const x = predictLanding({ x: 560, y: 400, vx, vy: 1 })!;
    assert.ok(x >= 60 && x <= 1060);
  }
});

test('Igris has two narrow split-damage sword paths, no global cutting row', () => {
  const g = fixture();
  cast(g, 'igris:swordsmanship');
  assert.equal(g.bricks[0].hp, 70);
  assert.equal(g.bricks.at(-1)!.hp, 100);
  assert.equal(g.effects.filter((e) => e.kind === 'slash' && e.endX !== undefined).length, 2);
});

test('Igris telekinesis is weaker than Jinwoo, affects one ball and expires independently', () => {
  const g = fixture();
  g.balls.push({ id: 9998, x: 800, y: 440, vx: 0, vy: -110, life: -1 });
  cast(g, 'igris:ruler-s-hand');
  assert.equal(g.telekinesis!.strength, 240);
  advance(g, 0.1);
  assert.equal(g.balls[0].vx, 0);
  assert.notEqual(g.balls[1].vx, 0);
  advance(g, 1);
  assert.equal(g.telekinesis, null);
  assert.equal(g.statuses.pull, undefined);
});

test('all Solo-specific state remains serializable and can resume safely', () => {
  const g = new BreakoutGame('baek-yoonho');
  for (const id of [
    'cha-hae-in:sword-dance',
    'choi-jong-in:flame-spear',
    'choi-jong-in:flame-prison',
    'baek-yoonho:beast-transformation',
    'baek-yoonho:eyes-of-the-beast',
    'igris:ruler-s-hand',
  ])
    cast(g, id);
  const raw = JSON.parse(JSON.stringify(g));
  const restored = parseBreakoutCheckpoint(raw, g.character);
  assert.ok(restored);
  assert.deepEqual(restored.telekinesis, g.telekinesis);
  assert.deepEqual(restored.statuses, g.statuses);
  assert.equal(restored.techniqueShots!.length, 3);
  raw.telekinesis.strength = Infinity;
  assert.equal(parseBreakoutCheckpoint(raw, g.character), null);
});
