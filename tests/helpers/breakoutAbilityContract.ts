import assert from 'node:assert/strict';
import { BreakoutGame, type Brick } from '../../src/games/BreakoutGame';
import type { Ability } from '../../src/database/schema';

// Known geometry and durable targets: no incidental physics, AI, stage transitions or
// VFX can satisfy these assertions. The production ability dispatcher must change the
// particular state required by the equipped move.
export function abilityFixture(a: Ability, character = a.owner) {
  const g = new BreakoutGame(character, 73);
  const brick = (id: number, x: number, y: number, hp: number): Brick => ({
    id,
    x,
    y,
    w: 74,
    h: 23,
    hp,
    maxHp: hp,
    row: 0,
  });
  g.bricks = [
    brick(10001, 500, 200, 1000),
    brick(10002, 500, 320, 800),
    brick(10003, 900, 200, 600),
  ];
  g.balls = [{ id: 20001, x: 537, y: 370, vx: 50, vy: 200, life: -1 }];
  g.boss = { x: 560, hp: 0, maxHp: 0, fire: 2 };
  g.paddle.x = 537;
  g.lives = 2;
  g.launched = true;
  g.bullets = [
    { x: 537, y: 410, vx: 0, vy: 100 },
    { x: 950, y: 410, vx: 0, vy: 100 },
  ];
  if (a.id === 'jinwoo:shadow-extraction') g.remnants = [{ id: 90000, x: 400, y: 250, life: 8 }];
  if (['jinwoo:shadow-exchange', 'law:shambles'].includes(a.id))
    g.balls.push({
      id: 20002,
      x: 600,
      y: 250,
      vx: -80,
      vy: -300,
      life: 6,
      origin: 'jinwoo:shadow-extraction',
    });
  if (
    [
      'emilia:ice-brand-arts',
      'power:blood-hammer',
      'aki-hayakawa:curse-devil-contract',
      'kishibe:close-quarters-combat',
    ].includes(a.id)
  )
    g.balls[0].y = 260;
  if (a.id === 'denji:chainsaw-rush') g.statuses.chainsaw = 6;
  return g;
}
export function assertAbilityEffect(
  g: BreakoutGame,
  a: Ability,
  before: ReturnType<typeof capture>,
) {
  const hp = (id: number) => g.bricks.find((b) => b.id === id)?.hp ?? 0;
  const unchangedHP = () =>
    assert.deepEqual(
      g.bricks.map((b) => b.hp),
      [1000, 800, 600],
    );
  const primary = (damage: number) => {
    assert.ok(
      Math.abs(hp(10001) - (1000 - damage)) < 1e-8,
      `${a.id}: primary block damage must be ${damage}, got ${1000 - hp(10001)}`,
    );
  };
  const bottom = (damage: number) =>
    assert.ok(Math.abs(hp(10002) - (800 - damage)) < 1e-8, `${a.id}: bottom block damage`);
  const farUntouched = () =>
    assert.equal(hp(10003), 600, `${a.id}: off-path block must not take damage`);
  const shots: Record<string, number> = {
    'naruto:rasenshuriken': 1,
    'piccolo:hellzone-grenade': 6,
    'choi-jong-in:flame-spear': 3,
    'rem:morningstar': 1,
    'ram:fura': 1,
    'beatrice:minya': 1,
    'power:blood-spear': 1,
    'kishibe:knife-throw': 1,
  };
  if (shots[a.id]) {
    assert.equal(g.techniqueShots.length, shots[a.id]);
    for (const shot of g.techniqueShots) {
      assert.equal(shot.ability, a.id);
      assert.equal(shot.damage, a.id === 'piccolo:hellzone-grenade' ? a.damage / 2 : a.damage);
      assert.equal(shot.windup, a.id === 'piccolo:hellzone-grenade' ? 0.8 : 0);
      assert.ok(Math.hypot(shot.vx, shot.vy) > 0);
    }
    if (a.id === 'power:blood-spear') assert.equal(g.bloodReserve, 18);
    unchangedHP();
    return;
  }
  const statuses: Record<string, [string, number]> = {
    'yuji:black-flash': ['blackFlash', 0.25],
    'denji:chainsaw-transformation': ['chainsaw', a.duration],
    'giyu:water-breathing-dead-calm': ['deadCalm', a.duration],
    'baek-yoonho:beast-transformation': ['beast', a.duration],
    'baek-yoonho:eyes-of-the-beast': ['appraisal', a.duration],
    'subaru:shamak': ['smokescreen', a.duration],
    'aki-hayakawa:future-devil-contract': ['foresight', a.duration],
  };
  if (statuses[a.id]) {
    const [name, duration] = statuses[a.id];
    assert.equal(g.statuses[name], duration);
    assert.equal(g.paddle.width, before.width);
    if (a.id === 'denji:chainsaw-transformation') assert.equal(g.bloodReserve, 20);
    unchangedHP();
    return;
  }
  switch (a.id) {
    case 'tanjiro:water-breathing-constant-flux':
    case 'cha-hae-in:sword-dance':
      assert.deepEqual(g.flowSequences, [
        { ability: a.id, x: 537, y: 211.5, step: 0, timer: 0, hit: [] },
      ]);
      unchangedHP();
      return;
    case 'emilia:huma':
    case 'beatrice:barrier-conjuration':
    case 'himeno:ghost-devil-contract': {
      assert.equal(g.shields.length, 1);
      const s = g.shields[0];
      assert.equal(s.ability, a.id);
      assert.equal(s.life, a.duration);
      assert.equal(s.hits, a.owner === 'emilia' ? 3 : 2);
      assert.equal(s.width, a.owner === 'himeno' ? 140 : a.radius * 2);
      if (a.owner === 'himeno') assert.equal(s.ballId, 20001);
      assert.equal(g.statuses.barrier, undefined);
      unchangedHP();
      return;
    }
    case 'jinwoo:shadow-extraction':
      assert.equal(g.remnants.length, 0);
      assert.equal(g.balls.length, 2);
      assert.equal(g.balls[1].origin, a.id);
      assert.equal(g.balls[1].life, 6);
      assert.deepEqual(g.balls[0], before.balls[0]);
      unchangedHP();
      return;
    case 'jinwoo:shadow-exchange':
    case 'law:shambles':
      assert.deepEqual(
        g.balls.map((b) => [b.x, b.y]),
        before.balls.map((b) => [b.x, b.y]).reverse(),
      );
      assert.deepEqual(
        g.balls.map((b) => [b.vx, b.vy]),
        before.balls.map((b) => [b.vx, b.vy]),
      );
      unchangedHP();
      return;
    case 'jinwoo:ruler-s-authority':
    case 'igris:ruler-s-hand':
      assert.equal(g.telekinesis?.x, 537);
      assert.equal(g.telekinesis?.y, 211.5);
      assert.equal(g.telekinesis?.life, a.owner === 'igris' ? 1 : 2);
      assert.equal(g.telekinesis?.strength ?? 450, a.owner === 'igris' ? 240 : 450);
      assert.equal(g.statuses.pull, undefined);
      unchangedHP();
      return;
    case 'denji:blood-consumption':
      assert.equal(g.bloodReserve, 0);
      assert.equal(g.lives, 3);
      unchangedHP();
      return;
    case 'rem:healing-magic':
      assert.equal(g.lives, 3);
      unchangedHP();
      return;
    case 'denji:chainsaw-rush':
      primary(a.damage);
      bottom(a.damage);
      farUntouched();
      assert.equal(g.bloodReserve, 25);
      return;
    case 'yuji:divergent-fist':
      bottom(a.damage);
      primary(0);
      assert.deepEqual(g.delayedImpacts, [
        { brickId: 10002, damage: 12, delay: 0.35, color: a.color },
      ]);
      return;
    case 'mahito:idle-transfiguration':
      bottom(a.damage);
      primary(0);
      assert.equal(g.lives, 2);
      assert.equal(g.safety, 0);
      return;
    case 'megumi:divine-dogs':
    case 'yuta:rika':
      assert.equal(g.balls.length, 2);
      assert.equal(g.balls[1].life, a.duration);
      assert.equal(g.balls[1].vy, a.owner === 'megumi' ? -380 : -410);
      unchangedHP();
      return;
    case 'megumi:chimera-shadow-garden':
    case 'choi-jong-in:flame-prison':
      assert.deepEqual(g.zones, [
        { ability: a.id, x: 537, y: 211.5, r: a.radius, life: a.duration, tick: 0, delay: 0 },
      ]);
      unchangedHP();
      return;
    case 'toji:inverted-spear-of-heaven':
      primary(a.damage);
      bottom(a.damage);
      farUntouched();
      assert.deepEqual(
        g.bullets.map((b) => b.x),
        [950],
      );
      return;
    case 'mahito:soul-multiplicity':
    case 'cha-hae-in:sword-of-light':
    case 'igris:swordsmanship':
      primary(a.damage);
      bottom(a.damage);
      farUntouched();
      return;
    case 'law:gamma-knife':
      primary(a.damage);
      bottom(0);
      farUntouched();
      assert.equal(g.lives, 2);
      assert.equal(g.safety, 0);
      return;
    case 'emilia:ice-brand-arts':
      // Both blocks are in reach; the weaker bottom block receives all three cuts.
      primary(0);
      bottom(a.damage);
      farUntouched();
      assert.equal(g.statuses.ice, undefined);
      return;
    case 'ram:el-fura':
      primary(a.damage);
      bottom(a.damage);
      farUntouched();
      assert.equal(g.statuses.fatigue, 2);
      return;
    case 'power:blood-hammer':
      primary(a.damage);
      bottom(0);
      farUntouched();
      assert.equal(g.bloodReserve, 10);
      return;
    case 'aki-hayakawa:curse-devil-contract':
      primary(a.damage);
      assert.deepEqual(g.curseMarks, { '10001': 1 });
      assert.equal(g.curseCharges, 3);
      return;
    case 'kishibe:close-quarters-combat':
      primary(a.damage);
      assert.equal(g.balls[0].vy, before.balls[0].vy - 220);
      assert.deepEqual([g.balls[0].x, g.balls[0].y], [before.balls[0].x, before.balls[0].y]);
      return;
  }
  const duration = Math.max(3, a.duration + 3),
    d = Math.max(8, a.damage);
  switch (a.effect) {
    case 'pull':
    case 'stun':
    case 'rush':
    case 'transform':
    case 'erase':
      assert.equal(g.statuses[a.effect], duration);
      if (a.effect === 'rush') {
        assert.equal(g.balls[0].vx, 55.00000000000001);
        assert.equal(g.balls[0].vy, -240);
      }
      if (a.effect === 'transform') assert.equal(g.paddle.width, before.width * 1.6);
      if (a.effect === 'erase') {
        assert.equal(g.bullets.length, 0);
        primary(d);
      } else unchangedHP();
      return;
    case 'barrier':
    case 'instinct':
    case 'reflect':
      assert.equal(g.statuses[a.effect], duration + 3);
      unchangedHP();
      return;
    case 'beam':
    case 'slash':
      primary(d);
      bottom(d);
      farUntouched();
      return;
    case 'repel':
      primary(d * 0.85);
      farUntouched();
      return;
    case 'flame':
      primary(d * 0.8);
      bottom(d * 0.8);
      farUntouched();
      return;
    case 'melee':
      bottom(d);
      return;
    case 'bomb':
      primary(d);
      farUntouched();
      return;
    case 'disc':
      primary(d);
      bottom(0);
      assert.equal(hp(10003), 600 - d);
      return;
    case 'ice':
      primary(d * 0.6);
      assert.equal(g.statuses.ice, duration);
      return;
    case 'heal':
      assert.equal(g.lives, 3);
      unchangedHP();
      return;
    case 'drain':
      primary(d);
      assert.equal(g.safety, 35);
      assert.equal(g.statuses.barrier, 3);
      return;
    case 'teleport':
      assert.equal(g.balls[0].y, 500);
      assert.equal(g.balls[0].vy, -200);
      assert.equal(g.balls[0].vx, 50);
      unchangedHP();
      return;
    case 'chain':
      primary(d);
      bottom(d * 0.85);
      assert.ok(hp(10003) < 600);
      return;
    case 'summon':
      assert.equal(g.balls.length, 3);
      assert.deepEqual(
        g.balls.slice(1).map((b) => b.vx),
        [-(220 + a.damage), 220 + a.damage],
      );
      assert.ok(g.balls.slice(1).every((b) => b.life === 12 && b.vy === -330));
      unchangedHP();
      return;
    case 'domain':
    case 'burn':
      assert.deepEqual(g.zones, [
        {
          ability: a.id,
          x: 537,
          y: 211.5,
          r: Math.min(230, a.radius),
          life: Math.max(2, a.duration),
          tick: 0,
          delay: 0,
        },
      ]);
      unchangedHP();
      return;
    case 'trap':
      assert.equal(g.zones.length, 3);
      assert.deepEqual(
        g.zones.map((z) => z.delay),
        [0.5, 0.85, 1.2],
      );
      assert.ok(g.zones.every((z) => z.ability === a.id));
      unchangedHP();
      return;
    default:
      assert.fail(`Missing gameplay expectation for ${a.id}`);
  }
}
export function capture(g: BreakoutGame) {
  return { balls: structuredClone(g.balls), width: g.paddle.width };
}
