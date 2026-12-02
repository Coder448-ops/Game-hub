import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame, type Brick } from '../src/games/BreakoutGame';
import { abilityDatabase, characters, globalCharacterById } from '../src/database/catalog';
import { emptyFrame } from '../src/input/InputState';
import { parseBreakoutCheckpoint } from '../src/games/breakout/checkpoint';
const block = (id: number, x = 500, y = 200, hp = 200): Brick => ({
  id,
  x,
  y,
  w: 74,
  h: 23,
  hp,
  maxHp: hp,
  row: 0,
});
function fixture(id = 'goku') {
  const g = new BreakoutGame(id);
  g.bricks = [block(10001), block(10002, 900)];
  g.balls = [{ id: 9999, x: 537, y: 260, vx: 0, vy: -110, life: -1 }];
  g.launched = true;
  return g;
}
const cast = (g: BreakoutGame, id: string) => g.applyAbility(abilityDatabase[id]);
const advance = (g: BreakoutGame, s: number) => {
  for (let i = 0; i < Math.ceil(s * 120); i++) g.update(1 / 120, emptyFrame());
};

test('Chainsaw Man has five actual playable identities without inventing Kobeni’s contract', () => {
  assert.deepEqual(
    characters
      .filter((c) => c.franchise === 'Chainsaw Man')
      .map((c) => c.id)
      .sort(),
    ['aki-hayakawa', 'denji', 'himeno', 'kishibe', 'power'],
  );
  assert.equal(globalCharacterById.kobeni.canonAbilities.length, 0);
  for (const id of ['aki-hayakawa', 'himeno', 'kishibe', 'power']) {
    const c = globalCharacterById[id];
    assert.equal(c.implementation.abilities, 'reviewed');
    for (const a of c.canonAbilities)
      for (const key of a.gameAbilityIds) assert.equal(abilityDatabase[key].owner, c.id);
  }
  assert.match(
    globalCharacterById['aki-hayakawa'].description,
    /does not also restore the lost Fox/,
  );
  assert.match(globalCharacterById.kishibe.description, /unknown effects and prices/);
});

test('Power’s spear consumes existing blood and cannot deal damage before collision', () => {
  const g = fixture();
  cast(g, 'power:blood-spear');
  assert.equal(g.bloodReserve, 18);
  assert.equal(g.techniqueShots.length, 1);
  assert.ok(g.bricks.every((b) => b.hp === 200));
  // Keep the ordinary ball away so only the spear causes the hit.
  g.balls[0].x = 1000;
  g.balls[0].y = 450;
  advance(g, 0.6);
  assert.equal(g.bricks[0].hp, 175);
  assert.equal(g.bricks[1].hp, 200);
  g.bloodReserve = 11;
  assert.equal(cast(g, 'power:blood-spear'), false);
  assert.equal(g.bloodReserve, 11);
});

test('Power’s hammer requires both blood and a close ball, failing before resource/cooldown consumption', () => {
  const g = fixture('power');
  g.balls[0].x = 50;
  assert.equal(g.tryCast(1), false);
  assert.equal(g.bloodReserve, 30);
  assert.equal(g.energy, 100);
  g.balls[0].x = 537;
  assert.equal(g.tryCast(1), true);
  assert.equal(g.bloodReserve, 10);
  assert.equal(g.bricks[0].hp, 158);
  assert.equal(g.bricks[1].hp, 200);
  assert.ok(g.effects.some((e) => e.kind === 'hammer'));
  g.cooldowns[1] = 0;
  g.energy = 100;
  assert.equal(g.tryCast(1), false);
});

test('Aki’s curse needs three actual strikes on the same block, then spends a finite contract use', () => {
  const g = fixture();
  cast(g, 'aki-hayakawa:curse-devil-contract');
  assert.equal(g.bricks[0].hp, 190);
  assert.equal(g.curseMarks[10001], 1);
  assert.equal(g.curseCharges, 3);
  cast(g, 'aki-hayakawa:curse-devil-contract');
  assert.equal(g.bricks[0].hp, 180);
  assert.equal(g.curseMarks[10001], 2);
  assert.equal(g.curseCharges, 3);
  cast(g, 'aki-hayakawa:curse-devil-contract');
  assert.equal(g.bricks[0].hp, 100);
  assert.equal(g.curseMarks[10001], undefined);
  assert.equal(g.curseCharges, 2);
  assert.equal(g.bricks[1].hp, 200);
  assert.equal(g.lives, 3);
});

test('curse marks do not transfer between targets, and exhausted contracts cannot be recast', () => {
  const g = fixture('aki-hayakawa');
  cast(g, 'aki-hayakawa:curse-devil-contract');
  g.balls[0].x = 937;
  cast(g, 'aki-hayakawa:curse-devil-contract');
  assert.equal(g.curseMarks[10001], 1);
  assert.equal(g.curseMarks[10002], 1);
  assert.equal(g.curseCharges, 3);
  g.curseCharges = 0;
  assert.equal(g.tryCast(0), false);
  assert.equal(g.energy, 100);
  assert.equal(g.cooldowns[0], 0);
});

test('destroyed/stage-reset targets cannot retain stale curse marks', () => {
  const g = fixture();
  g.bricks[0].hp = 5;
  cast(g, 'aki-hayakawa:curse-devil-contract');
  assert.equal(g.curseMarks[10001], undefined);
  g.curseMarks[10002] = 2;
  g.curseCharges = 1;
  g.bricks = [];
  g.update(1 / 120, emptyFrame());
  assert.equal(g.stage, 2);
  assert.deepEqual(g.curseMarks, {});
  assert.equal(g.curseCharges, 1);
});

test('Future’s contract is a short prediction window, not auto movement or time stop', () => {
  const g = fixture();
  g.balls[0].x = 1000;
  cast(g, 'aki-hayakawa:future-devil-contract');
  const x = g.paddle.x;
  advance(g, 0.1);
  assert.equal(g.paddle.x, x);
  assert.ok(g.statuses.foresight > 1.8);
  assert.equal(g.statuses.instinct, undefined);
  assert.equal(g.statuses.stun, undefined);
  advance(g, 2.1);
  assert.equal(g.statuses.foresight, 0);
});

test('Himeno’s one ghost arm follows one actual ball, intercepts only two bullets, and expires with its target', () => {
  const g = fixture();
  cast(g, 'himeno:ghost-devil-contract');
  assert.equal(g.shields.length, 1);
  assert.equal(g.shields[0].ballId, 9999);
  g.balls[0].x = 650;
  advance(g, 0.01);
  assert.equal(g.shields[0].x, 650);
  const hand = g.shields[0];
  g.bullets = Array.from({ length: 3 }, () => ({ x: hand.x, y: hand.y - 1, vx: 0, vy: 300 }));
  advance(g, 0.01);
  assert.equal(g.shields.length, 0);
  assert.equal(g.bullets.length, 1);
  cast(g, 'himeno:ghost-devil-contract');
  g.balls = [{ id: 8888, x: 1000, y: 400, vx: 0, vy: -110, life: -1 }];
  advance(g, 0.01);
  assert.equal(g.shields.length, 0);
  assert.equal(g.balls.length, 1);
});

test('Kishibe’s knife is a moving physical projectile, not an undocumented Devil contract', () => {
  const g = fixture();
  g.balls[0].x = 1000;
  g.balls[0].y = 450;
  cast(g, 'kishibe:knife-throw');
  assert.equal(g.bricks[0].hp, 200);
  assert.equal(g.techniqueShots.length, 1);
  advance(g, 0.45);
  assert.equal(g.bricks[0].hp, 176);
  assert.equal(g.bricks[1].hp, 200);
});

test('Kishibe’s close combat requires proximity and changes velocity continuously without teleporting', () => {
  const g = fixture('kishibe');
  const { x, y, vy } = g.balls[0];
  assert.equal(g.tryCast(1), true);
  assert.equal(g.bricks[0].hp, 172);
  assert.equal(g.balls[0].x, x);
  assert.equal(g.balls[0].y, y);
  assert.equal(g.balls[0].vy, vy - 220);
  g.balls[0].x = 50;
  g.cooldowns[1] = 0;
  g.energy = 100;
  assert.equal(g.tryCast(1), false);
});

test('blood, curse and following-hand state is validated and preserved across saves', () => {
  const g = new BreakoutGame('aki-hayakawa');
  cast(g, 'power:blood-spear');
  cast(g, 'himeno:ghost-devil-contract');
  cast(g, 'aki-hayakawa:future-devil-contract');
  g.curseMarks[g.bricks[0].id] = 2;
  g.curseCharges = 1;
  const raw = JSON.parse(JSON.stringify(g));
  const parsed = parseBreakoutCheckpoint(raw, g.character);
  assert.ok(parsed);
  assert.equal(parsed.bloodReserve, 18);
  assert.equal(parsed.curseCharges, 1);
  assert.deepEqual(parsed.curseMarks, g.curseMarks);
  assert.deepEqual(parsed.shields, g.shields);
  raw.curseMarks.bad = 2;
  assert.equal(parseBreakoutCheckpoint(raw, g.character), null);
  delete raw.curseMarks.bad;
  raw.shields[0].ballId = 'not-a-ball';
  assert.equal(parseBreakoutCheckpoint(raw, g.character), null);
});

test('Subaru’s stage rewind restores contract resources rather than keeping gains or losses from a discarded loop', () => {
  const g = new BreakoutGame('subaru');
  g.curseCharges = 0;
  g.curseMarks[g.bricks[0].id] = 2;
  g.launch();
  g.balls = [];
  g.update(1 / 120, emptyFrame());
  assert.equal(g.curseCharges, 3);
  assert.deepEqual(g.curseMarks, {});
});
