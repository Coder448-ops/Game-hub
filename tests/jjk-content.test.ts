import test from 'node:test';
import assert from 'node:assert/strict';
import { BreakoutGame, type Brick } from '../src/games/BreakoutGame';
import { abilityDatabase, globalCharacterById, rosterFor } from '../src/database/catalog';
import { completionBlockers } from '../src/database/profileSchema';
import { emptyFrame } from '../src/input/InputState';
import { CombatWorld } from '../src/engine/CombatWorld';

const brick = (id: number, x = 100, y = 280, hp = 100): Brick => ({
  id,
  x,
  y,
  w: 74,
  h: 23,
  hp,
  maxHp: hp,
  row: 0,
});
function fixture() {
  const g = new BreakoutGame('goku', 17); // Foreign identity deliberately tests unrestricted drops.
  g.bricks = [brick(10001), brick(10002, 700, 140)];
  g.boss.hp = 0;
  g.launched = true;
  g.balls = [{ id: 999, x: 900, y: 450, vx: 0, vy: 0, life: 0 }];
  return g;
}
const cast = (g: BreakoutGame, id: string) => g.applyAbility(abilityDatabase[id]);
function advance(g: BreakoutGame, seconds: number) {
  for (let i = 0; i < Math.ceil(seconds * 120); i++) g.update(1 / 120, emptyFrame());
}
test('Divergent Fist has two distinct impacts on the same block, not an immediate damage field', () => {
  const g = fixture();
  cast(g, 'yuji:divergent-fist');
  assert.equal(g.bricks[0].hp, 78);
  assert.equal(g.delayedImpacts.length, 1);
  advance(g, 0.25);
  assert.equal(g.bricks[0].hp, 78);
  advance(g, 0.15);
  assert.equal(g.bricks[0].hp, 66);
  advance(g, 0.8);
  assert.equal(g.bricks[0].hp, 66);
  assert.equal(g.bricks[1].hp, 100);
  assert.equal(g.delayedImpacts.length, 0);
});
test('a delayed hit never retargets a destroyed block or damages the next stage', () => {
  const g = fixture();
  g.bricks[0].hp = 20;
  cast(g, 'yuji:divergent-fist');
  advance(g, 0.5);
  assert.equal(g.bricks.length, 1);
  assert.equal(g.bricks[0].hp, 100);
  cast(g, 'yuji:divergent-fist');
  g.bricks = [];
  g.update(1 / 120, emptyFrame());
  assert.equal(g.stage, 2);
  assert.equal(g.delayedImpacts.length, 0);
});
test('Black Flash expires without a hit and never grants generic rush or direct damage', () => {
  const g = fixture();
  cast(g, 'yuji:black-flash');
  assert.equal(g.bricks[0].hp, 100);
  assert.equal(g.statuses.rush, undefined);
  assert.equal(g.statuses.blackFlash, 0.25);
  advance(g, 0.4);
  assert.equal(g.statuses.blackFlash, 0);
  assert.equal(g.bricks[0].hp, 100);
});
test('Black Flash amplifies only the first physical contact inside its timing window', () => {
  const g = fixture();
  cast(g, 'yuji:black-flash');
  const b = g.balls[0];
  b.x = 125;
  b.y = 272;
  b.vy = 200;
  g.update(1 / 120, emptyFrame());
  assert.equal(g.bricks[0].hp, 64); // 18 × arcade 2, NOT canon exponent math.
  assert.equal(g.statuses.blackFlash, 0);
  b.x = 125;
  b.y = 272;
  b.vy = 200;
  b.vx = 0;
  b.vy = 200;
  g.update(1 / 120, emptyFrame());
  assert.equal(g.bricks[0].hp, 46);
});
test('Totality and JJK 0 Rika each add one temporary physical companion, with stable IDs', () => {
  for (const id of ['megumi:divine-dogs', 'yuta:rika']) {
    const g = fixture();
    cast(g, id);
    assert.equal(g.balls.length, 2);
    assert.ok(g.balls[1].life > 0 && g.balls[1].vy < 0);
    const w = new CombatWorld({
      characters: [abilityDatabase[id].owner, 'goku'],
      mode: 'local',
      difficulty: 'Normal',
      bots: 1,
    });
    assert.equal(
      w.tryCast(
        w.fighters[0],
        rosterFor(w.fighters[0].character).findIndex((a) => a.id === id),
      ),
      true,
    );
    assert.equal(w.summons.length, 1);
  }
  assert.equal(abilityDatabase['megumi:divine-dogs'].name, 'Divine Dog: Totality');
});
test('Chimera Shadow Garden creates physical manifestations, never passive sure-hit damage', () => {
  const g = fixture();
  // Place targets outside companion paths for the entire four-second field.
  g.bricks = [brick(10001, 60, 100)];
  cast(g, 'megumi:chimera-shadow-garden');
  const hp = g.bricks[0].hp;
  advance(g, 0.1);
  assert.equal(g.balls.length, 2);
  assert.equal(g.bricks[0].hp, hp);
  const manifestedIds = new Set(g.balls.map((b) => b.id));
  // Prevent ball collisions while verifying only the field's behavior.
  for (let i = 0; i < 480; i++) {
    g.balls.forEach((b) => {
      b.x = 900;
      b.y = 450;
      b.vx = 0;
      b.vy = 0;
    });
    g.update(1 / 120, emptyFrame());
    g.balls.forEach((b) => manifestedIds.add(b.id));
  }
  assert.equal(g.bricks[0].hp, hp);
  assert.equal(g.zones.length, 0);
  assert.equal(manifestedIds.size, 4); // one original plus three manifestations
  assert.equal(g.balls.length, 3); // first temporary manifestation has expired
});
test('Mahito soul contact no longer steals life, adds safety or damages unrelated blocks', () => {
  const g = fixture();
  g.lives = 2;
  g.safety = 80;
  cast(g, 'mahito:idle-transfiguration');
  assert.equal(abilityDatabase['mahito:idle-transfiguration'].effect, 'melee');
  assert.equal(g.bricks[0].hp, 74);
  assert.equal(g.bricks[1].hp, 100);
  assert.equal(g.lives, 2);
  assert.equal(g.safety, 80);
  assert.equal(g.statuses.barrier, undefined);
});
test('Body Repel is a directed strike; a nearby but off-path block is not exploded', () => {
  const g = fixture();
  g.paddle.x = 560;
  g.bricks = [brick(10001, 523, 150, 200), brick(10002, 603, 150, 100)];
  cast(g, 'mahito:soul-multiplicity');
  assert.equal(g.bricks[0].hp, 172);
  assert.equal(g.bricks[1].hp, 100);
});
test('Inverted Spear dispels only intersecting bullets, not the whole screen', () => {
  const g = fixture();
  g.paddle.x = 560;
  g.bricks = [brick(10001, 523, 150)];
  g.bullets = [
    { x: 560, y: 400, vx: 0, vy: 0 },
    { x: 800, y: 400, vx: 0, vy: 0 },
  ];
  cast(g, 'toji:inverted-spear-of-heaven');
  assert.deepEqual(
    g.bullets.map((b) => b.x),
    [800],
  );
  assert.equal(g.statuses.erase, undefined);
});
test('seven researched JJK identities remain incomplete, with no rights or full-kit promotion', () => {
  for (const id of ['gojo', 'sukuna', 'yuji', 'megumi', 'yuta', 'toji', 'mahito']) {
    const c = globalCharacterById[id];
    assert.equal(c.implementation.status, 'legacy-prototype');
    assert.equal(c.implementation.abilities, 'pending');
    assert.ok(c.canonAbilities.length >= 2);
    assert.ok(c.canonAbilities.every((a) => a.owner === id));
    assert.ok(c.portrait.search);
    assert.equal(c.portrait.candidates.length, 1);
    assert.equal(c.portrait.license.allowsRedistribution, false);
    for (const blocker of [
      'ability-review',
      'local-portrait',
      'redistribution-permission',
      'image-validation',
    ])
      assert.ok(completionBlockers(c).includes(blocker), `${id}: ${blocker}`);
    for (const a of rosterFor(id))
      assert.ok(c.canonAbilities.some((ca) => ca.gameAbilityIds.includes(a.id)));
  }
  assert.match(globalCharacterById.yuta.continuity, /before Rika Orimoto is released/);
  assert.match(globalCharacterById.toji.description, /zero cursed energy/);
});
