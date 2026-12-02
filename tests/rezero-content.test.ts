import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame, type Brick } from '../src/games/BreakoutGame';
import {
  abilityDatabase,
  characters,
  characterById,
  globalCharacterById,
} from '../src/database/catalog';
import { parseBreakoutCheckpoint } from '../src/games/breakout/checkpoint';
import { emptyFrame } from '../src/input/InputState';
const block = (id: number, x = 500, y = 200): Brick => ({
  id,
  x,
  y,
  w: 74,
  h: 23,
  hp: 100,
  maxHp: 100,
  row: 0,
});
function fixture(id = 'goku') {
  const g = new BreakoutGame(id);
  g.bricks = [block(10001), block(10002, 900)];
  g.balls = [{ id: 9999, x: 1000, y: 450, vx: 0, vy: -110, life: -1 }];
  g.launched = true;
  return g;
}
const cast = (g: BreakoutGame, id: string) => g.applyAbility(abilityDatabase[id]);
const advance = (g: BreakoutGame, s: number) => {
  for (let i = 0; i < Math.ceil(s * 120); i++) g.update(1 / 120, emptyFrame());
};

test('five recognizable Re:Zero identities are real playable adapters with owned sourced kits', () => {
  const rows = characters.filter((c) => c.franchise.startsWith('Re:Zero'));
  assert.deepEqual(rows.map((c) => c.id).sort(), ['beatrice', 'emilia', 'ram', 'rem', 'subaru']);
  for (const c of rows) {
    assert.equal(globalCharacterById[c.id], c);
    assert.ok(c.canonAbilities.length >= 2);
    assert.equal(c.implementation.identity, 'reviewed');
    for (const a of c.canonAbilities)
      for (const id of a.gameAbilityIds) assert.equal(abilityDatabase[id].owner, c.id);
  }
  assert.match(globalCharacterById.emilia.description, /fire attribute/);
  assert.match(globalCharacterById.subaru.continuity, /before his Gate breaks/);
  assert.match(characterById.subaru.passive.description, /once per stage/);
});

test('Return by Death is death-triggered and restores the fixed stage layout and score, not a manual heal', () => {
  const g = new BreakoutGame('subaru', 77);
  const initial = structuredClone(g.bricks),
    lives = g.lives;
  g.bricks[0].hp = 1;
  g.bricks.shift();
  g.score = 1000;
  g.destroyed = 1;
  g.bloodReserve = 90;
  g.launch();
  g.balls = [];
  g.update(1 / 120, emptyFrame());
  assert.equal(g.stage, 1);
  assert.equal(g.score, 0);
  assert.equal(g.destroyed, 0);
  assert.equal(g.bloodReserve, 30);
  assert.equal(g.lives, lives);
  assert.deepEqual(g.bricks, initial);
  assert.equal(g.launched, false);
  assert.equal(g.loopUsed, true);
  assert.equal(g.balls.length, 1);
  assert.match(g.message, /FIXED STAGE START/);
  assert.equal(abilityDatabase['subaru:return-by-death'], undefined);
});

test('the arcade death-loop cap cannot be rearmed by dying again or restoring a save', () => {
  const g = new BreakoutGame('subaru', 77);
  g.launch();
  g.balls = [];
  g.update(1 / 120, emptyFrame());
  const raw = JSON.parse(JSON.stringify(g));
  const parsed = parseBreakoutCheckpoint(raw, 'subaru');
  assert.ok(parsed);
  const h = new BreakoutGame('subaru');
  Object.assign(h, parsed);
  h.launch();
  h.balls = [];
  h.update(1 / 120, emptyFrame());
  assert.equal(h.lives, 2);
  assert.equal(h.loopUsed, true);
  // A new stage, not a manual cast, establishes the next fixed save point.
  h.bricks = [];
  h.boss.hp = 0;
  h.update(1 / 120, emptyFrame());
  assert.equal(h.stage, 2);
  assert.equal(h.loopUsed, false);
});

test('a Subaru checkpoint resumes the current stage and its own seed, not the constructor’s stage one', () => {
  const g = new BreakoutGame('subaru', 77);
  g.bricks = [];
  g.update(1 / 120, emptyFrame());
  assert.equal(g.stage, 2);
  const initial = structuredClone(g.bricks);
  const parsed = parseBreakoutCheckpoint(JSON.parse(JSON.stringify(g)), 'subaru');
  assert.ok(parsed);
  const h = new BreakoutGame('subaru', 999);
  Object.assign(h, parsed);
  h.bricks.shift();
  h.score += 900;
  h.launch();
  h.balls = [];
  h.update(1 / 120, emptyFrame());
  assert.equal(h.stage, 2);
  assert.equal(h.score, 500);
  assert.deepEqual(h.bricks, initial);
});

test('foreign characters cannot acquire Return by Death by taking Subaru’s Shamak drop', () => {
  const g = fixture();
  cast(g, 'subaru:shamak');
  g.balls = [];
  g.update(1 / 120, emptyFrame());
  assert.equal(g.lives, 2);
  assert.equal(g.stageLoop, null);
  assert.equal(g.loopUsed, false);
});

test('Shamak obscures guardian targeting but never freezes balls, existing bullets, or boss movement', () => {
  const g = fixture();
  cast(g, 'subaru:shamak');
  g.boss = { x: 560, hp: 100, maxHp: 100, fire: 0.005 };
  g.bullets = [{ x: 100, y: 200, vx: 80, vy: 100 }];
  const y = g.balls[0].y;
  advance(g, 0.02);
  assert.notEqual(g.boss.x, 560);
  assert.ok(g.balls[0].y < y);
  assert.ok(g.bullets[0].x > 100);
  assert.ok(g.bullets[0].y > 200);
  assert.equal(g.bullets.length, 2);
  assert.equal(g.statuses.stun, undefined);
  assert.equal(g.statuses.ice, undefined);
  assert.ok(g.statuses.smokescreen > 0);
});

test('Ice Brand Arts requires a close ball and fails before spending energy/cooldown otherwise', () => {
  const g = fixture('emilia');
  const energy = g.energy;
  assert.equal(g.tryCast(0), false);
  assert.equal(g.energy, energy);
  assert.equal(g.cooldowns[0], 0);
  assert.equal(g.lastAbility, '');
  g.balls[0].x = 537;
  g.balls[0].y = 250;
  assert.equal(g.tryCast(0), true);
  assert.equal(g.bricks[0].hp, 70);
  assert.equal(g.bricks[1].hp, 100);
  assert.equal(g.statuses.ice, undefined);
  assert.equal(g.effects.filter((e) => e.kind === 'slash').length, 3);
});

for (const [id, hits, width] of [
  ['emilia:huma', 3, 180],
  ['beatrice:barrier-conjuration', 2, 260],
] as const)
  test(`${id} is a fixed-position ${hits}-hit shield, not a ball rescue or invulnerable paddle`, () => {
    const g = fixture();
    cast(g, id);
    const x = g.paddle.x;
    assert.equal(g.shields[0].width, width);
    g.paddle.x = 150;
    g.bullets = Array.from({ length: hits + 1 }, () => ({ x, y: 499, vx: 0, vy: 240 }));
    advance(g, 0.02);
    assert.equal(g.bullets.length, 1);
    assert.equal(g.shields.length, 0);
    assert.equal(g.statuses.barrier, undefined);
    assert.equal(g.statuses.reflect, undefined);
    g.balls[0].y = 640;
    g.update(1 / 120, emptyFrame());
    assert.equal(g.lives, 2);
  });

test('projectile shields expire naturally without waiting for hits', () => {
  const g = fixture();
  cast(g, 'emilia:huma');
  advance(g, 4.1);
  assert.equal(g.shields.length, 0);
});

test('Rem’s morningstar flies out and returns on a visible tether, hitting each block at most once', () => {
  const g = fixture();
  g.paddle.x = 537;
  cast(g, 'rem:morningstar');
  assert.equal(g.techniqueShots.length, 1);
  assert.equal(g.balls.length, 1);
  assert.equal(g.bricks[0].hp, 100);
  advance(g, 0.6);
  assert.equal(g.bricks[0].hp, 71);
  assert.equal(g.techniqueShots[0].returning, true);
  advance(g, 0.6);
  assert.equal(g.techniqueShots.length, 0);
  assert.equal(g.bricks[0].hp, 71);
  assert.equal(g.bricks[1].hp, 100);
});

test('Rem’s healing never damages blocks and cannot exceed the life cap', () => {
  const g = fixture('rem');
  g.lives = 6;
  assert.equal(g.tryCast(1), true);
  assert.equal(g.lives, 7);
  assert.ok(g.bricks.every((b) => b.hp === 100));
  g.cooldowns[1] = 0;
  g.energy = 100;
  assert.equal(g.tryCast(1), false);
  assert.equal(g.cooldowns[1], 0);
  assert.equal(g.energy, 100);
});

test('Fura is a physical wind projectile while El Fura has a real, temporary handling penalty', () => {
  const g = fixture('ram');
  cast(g, 'ram:fura');
  assert.equal(g.techniqueShots.length, 1);
  assert.equal(g.bricks[0].hp, 100);
  advance(g, 0.6);
  assert.ok(g.bricks[0].hp < 100);
  const h = fixture('ram'),
    normal = fixture('ram');
  cast(h, 'ram:el-fura');
  const f = emptyFrame();
  f.x = 1;
  h.update(1 / 120, f);
  normal.update(1 / 120, f);
  assert.ok(h.paddle.x - 560 < normal.paddle.x - 560);
  const before = h.paddle.x;
  const pointer = emptyFrame();
  pointer.pointerX = 1000;
  h.update(1 / 120, pointer);
  assert.ok(h.paddle.x - before < 10);
  advance(h, 2.1);
  assert.equal(h.statuses.fatigue, 0);
});

test('Minya splits once into three bounded, non-recursive crystalline fragments', () => {
  const g = fixture();
  g.paddle.x = 537;
  cast(g, 'beatrice:minya');
  assert.equal(g.techniqueShots.length, 1);
  assert.equal(g.bricks[0].hp, 100);
  advance(g, 0.59);
  assert.equal(g.bricks[0].hp, 74);
  assert.equal(g.techniqueShots.length, 3);
  assert.ok(g.techniqueShots.every((s) => s.fragment));
  assert.equal(g.bricks[1].hp, 100);
  advance(g, 3.1);
  assert.equal(g.techniqueShots.length, 0);
});

test('new Re:Zero projectile/shield state survives save restoration and rejects method injection into a rewind', () => {
  const g = new BreakoutGame('subaru');
  for (const id of [
    'rem:morningstar',
    'ram:fura',
    'beatrice:minya',
    'emilia:huma',
    'beatrice:barrier-conjuration',
    'subaru:shamak',
  ])
    cast(g, id);
  const raw = JSON.parse(JSON.stringify(g));
  const parsed = parseBreakoutCheckpoint(raw, 'subaru');
  assert.ok(parsed);
  assert.deepEqual(parsed.shields, g.shields);
  assert.deepEqual(parsed.techniqueShots, g.techniqueShots);
  assert.deepEqual(parsed.stageLoop, g.stageLoop);
  raw.stageLoop.random = 'broken';
  assert.equal(parseBreakoutCheckpoint(raw, 'subaru'), null);
  delete raw.stageLoop.random;
  delete raw.techniqueShots[0].hitIds;
  assert.equal(parseBreakoutCheckpoint(raw, 'subaru'), null);
});

test('full projectile capacity rejects a cast without altering an active morningstar or spending resources', () => {
  const g = fixture('rem');
  cast(g, 'rem:morningstar');
  const shot = structuredClone(g.techniqueShots[0]);
  g.techniqueShots = Array.from({ length: 48 }, (_, i) => ({
    ...structuredClone(shot),
    id: 20000 + i,
    returning: true,
  }));
  assert.equal(g.tryCast(0), false);
  assert.equal(g.energy, 100);
  assert.equal(g.cooldowns[0], 0);
  assert.ok(g.techniqueShots.every((s) => s.returning));
});
