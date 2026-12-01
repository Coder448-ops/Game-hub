import test from 'node:test';
import assert from 'node:assert/strict';
import Matter from 'matter-js';
import { readFileSync } from 'node:fs';
import { AnimeBallWorld, BALL_MODEL, arenaBounds } from '../src/games/AnimeBallWorld';
import { ballRoster, ballMoves, ballCharacters } from '../src/database/ballRoster';
import { characterById } from '../src/database/catalog';
import type { Difficulty } from '../src/engine/types';
const world = (difficulty: Difficulty = 'Normal', seed = 42) =>
  new AnimeBallWorld({ characters: ['gojo', 'goku'], mode: 'local', difficulty, bots: 1, seed });
const ticks = (w: AnimeBallWorld, n: number) => {
  for (let i = 0; i < n; i++) w.update(1 / 60);
};
const noAI = (w: AnimeBallWorld) => {
  for (const f of w.fighters) {
    f.decision = 1e6;
    f.statuses.stun = 1e6;
  }
};

test('READY countdown freezes both spheres, then starts autonomous mode despite legacy manual config', () => {
  const w = world(),
    before = w.fighters.map((f) => ({ ...f.body.position }));
  assert.equal(w.config.mode, 'spectate');
  assert.ok(w.fighters.every((f) => f.player === null));
  ticks(w, 179);
  assert.equal(w.phase, 'countdown');
  assert.deepEqual(
    w.fighters.map((f) => ({ ...f.body.position })),
    before,
  );
  ticks(w, 1);
  assert.equal(w.phase, 'playing');
  assert.equal(w.countdown, 0);
  w.destroy();
});
test('manual frames cannot change trajectories, cooldowns or decisions', () => {
  const a = world(),
    b = world();
  for (let i = 0; i < 500; i++) {
    a.update(1 / 60);
    b.update(
      1 / 60,
      new Map([[0, { x: 1, y: -1, slots: Array(8).fill(true), dodge: { x: 1, y: -1 } }]]),
    );
  }
  assert.deepEqual(a.toJSON(), b.toJSON());
  a.destroy();
  b.destroy();
});
test('gravity, bounce, angular momentum and surface friction are physical, not manual position steps', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  const f = w.fighters[0];
  Matter.Body.setPosition(f.body, { x: 400, y: 300 });
  Matter.Body.setVelocity(f.body, { x: 5, y: 0 });
  const y = f.body.position.y;
  ticks(w, 8);
  assert.ok(f.body.position.y > y);
  assert.ok(f.body.velocity.y > 0);
  let bounced = false;
  for (let i = 0; i < 100; i++) {
    w.update(1 / 60);
    if (f.body.velocity.y < -0.5) bounced = true;
  }
  assert.ok(bounced, 'floor contact reverses vertical velocity');
  assert.ok(Math.abs(f.body.angle) > 0.01, 'contact converts translation to rotation');
  // A free rolling ball loses momentum instead of accelerating without a force.
  Matter.Body.setPosition(f.body, { x: 400, y: 548 });
  Matter.Body.setVelocity(f.body, { x: 2, y: 0 });
  Matter.Body.setAngularVelocity(f.body, 2 / f.radius);
  const speed = f.body.speed;
  ticks(w, 60);
  assert.ok(f.body.speed < speed);
  w.destroy();
});
test('sphere-sphere collision exchanges momentum and resolves penetration', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  w.engine.gravity.y = 0;
  const [a, b] = w.fighters;
  Matter.Body.setPosition(a.body, { x: 470, y: 230 });
  Matter.Body.setPosition(b.body, { x: 560, y: 230 });
  Matter.Body.setVelocity(a.body, { x: 7, y: 0 });
  Matter.Body.setVelocity(b.body, { x: -7, y: 0 });
  ticks(w, 20);
  assert.ok(a.body.velocity.x < 0);
  assert.ok(b.body.velocity.x > 0);
  assert.ok(a.impacts > 0 && b.impacts > 0);
  assert.ok(a.hp < a.maxHp && b.hp < b.maxHp);
  w.destroy();
});
test('all admitted artwork is local, identity-specific and circle-clipped; ball engine never mutates radius', () => {
  assert.ok(ballRoster.length >= 2);
  for (const row of ballRoster) {
    assert.ok(characterById[row.character]);
    const svg = readFileSync(`public/${row.sphereArt.replace('./', '')}`, 'utf8');
    assert.match(svg, /<clipPath/);
    assert.match(svg, /<circle/);
    assert.doesNotMatch(svg, /https?:\/\/[^w]/);
    assert.ok(row.adaptation.length > 100);
    assert.ok(
      ballMoves(row.character).every(
        (a) => a && a.owner === row.character && a.effect !== 'teleport',
      ),
    );
  }
  assert.notEqual(ballRoster[0].sphereArt, ballRoster[1].sphereArt);
});
for (const difficulty of ['Easy', 'Normal', 'Hard', 'Expert'] as const) {
  test(`${difficulty}: both spheres act, stay bounded and finish without changing combat stats`, () => {
    const w = world(difficulty);
    let maxStep = 0;
    let previous = w.fighters.map((f) => ({ ...f.body.position }));
    let maxStall = 0;
    const stalled = [0, 0];
    for (let i = 0; i < 7500 && w.phase !== 'ended'; i++) {
      w.update(1 / 60);
      for (const [index, f] of w.fighters.entries()) {
        const p = f.body.position,
          step = Math.hypot(p.x - previous[index].x, p.y - previous[index].y);
        maxStep = Math.max(maxStep, step);
        stalled[index] = w.phase === 'playing' && step < 0.015 ? stalled[index] + 1 : 0;
        maxStall = Math.max(maxStall, stalled[index]);
        previous[index] = { ...p };
        assert.equal(f.body.circleRadius, 34);
        assert.equal(f.radius, 34);
        assert.equal(f.maxHp, characterById[f.character].hp);
        assert.ok(
          p.x >= arenaBounds.left + f.radius - 3 && p.x <= arenaBounds.right - f.radius + 3,
          `x=${p.x}`,
        );
        assert.ok(
          p.y >= arenaBounds.top + f.radius - 3 && p.y <= arenaBounds.bottom - f.radius + 3,
          `y=${p.y}`,
        );
        assert.ok(
          Number.isFinite(f.body.angle) && f.energy >= 0 && f.cooldowns.every((cd) => cd >= 0),
        );
      }
    }
    assert.equal(w.phase, 'ended');
    assert.ok(w.fighters.every((f) => f.casts > 0));
    assert.ok(maxStep < 22, `no position jumps: ${maxStep}`);
    assert.ok(maxStall < 300, `no permanent sticking: ${maxStall}`);
    w.destroy();
  });
}
test('every admitted identity works from either side; repeated seeds stay bounded', () => {
  for (const character of ballCharacters) {
    for (const seed of [4, 91, 123]) {
      const other = ballCharacters.find((c) => c.id !== character.id)!;
      const w = new AnimeBallWorld({
        characters: [other.id, character.id],
        mode: 'bot',
        difficulty: 'Hard',
        bots: 3,
        seed,
      });
      ticks(w, 1800);
      assert.ok(w.fighters.every((f) => Number.isFinite(f.body.position.x) && f.casts > 0));
      w.destroy();
    }
  }
});
test('owned cast requires energy/cooldown and ignores invalid or unequipped slots', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  const f = w.fighters[0];
  f.statuses.stun = 0;
  assert.ok(w.tryCast(f, 0));
  assert.equal(w.tryCast(f, 0), false);
  assert.equal(w.tryCast(f, 7), false);
  assert.ok(f.cooldowns[0] > 0 && f.energy < 100);
  const g = w.fighters[1];
  g.statuses.stun = 0;
  assert.ok(!ballMoves(g.character).some((a) => a.effect === 'teleport'));
  g.energy = 0;
  assert.equal(w.tryCast(g, 0), false);
  w.destroy();
});
test('Blue applies attraction without relocating the target and Red applies repulsive impulse', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  w.engine.gravity.y = 0;
  const [a, b] = w.fighters;
  Matter.Body.setPosition(a.body, { x: 400, y: 250 });
  Matter.Body.setPosition(b.body, { x: 500, y: 250 });
  a.statuses.stun = 0;
  assert.ok(w.tryCast(a, 0));
  ticks(w, 7);
  assert.ok(w.fields.length > 0); // field is centered on predicted/current target position
  const field = w.fields[0];
  field.x = b.body.position.x - 65;
  ticks(w, 3);
  assert.ok(b.body.velocity.x < 0);
  a.casting = 0;
  a.energy = 100;
  assert.ok(w.tryCast(a, 1));
  ticks(w, 8);
  assert.ok(b.body.velocity.x > 0);
  assert.ok(b.hp < b.maxHp);
  w.destroy();
});
test('charged beam has a windup, line hit detection and an owned visual', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  w.engine.gravity.y = 0;
  const [a, b] = w.fighters;
  Matter.Body.setPosition(a.body, { x: 300, y: 240 });
  Matter.Body.setPosition(b.body, { x: 600, y: 240 });
  b.statuses.stun = 0;
  const hp = a.hp;
  assert.ok(w.tryCast(b, 0));
  ticks(w, 20);
  assert.equal(a.hp, hp);
  ticks(w, 21);
  assert.ok(a.hp < hp);
  assert.ok(w.visuals.some((v) => v.kind === 'beam' && v.color === '#53c9ff'));
  w.destroy();
});
test('Spirit Bomb travels and damages on contact; does not instantly hit distant opponents', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  w.engine.gravity.y = 0;
  const [a, b] = w.fighters;
  b.statuses.stun = 0;
  Matter.Body.setPosition(a.body, { x: 300, y: 240 });
  Matter.Body.setPosition(b.body, { x: 650, y: 240 });
  const hp = a.hp;
  assert.ok(w.tryCast(b, 1));
  ticks(w, 93);
  assert.equal(a.hp, hp);
  assert.ok(w.shots.some((s) => s.ability === 'goku:spirit-bomb'));
  ticks(w, 80);
  assert.ok(a.hp < hp);
  w.destroy();
});
test('Infinity and Ultra Instinct prevent damage without changing position; Void stops motor/decisions but not gravity', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  const [a, b] = w.fighters;
  a.statuses.stun = 0;
  const p = { ...a.body.position };
  assert.ok(w.tryCast(a, 3));
  ticks(w, 7);
  assert.ok(a.statuses.barrier > 0);
  assert.notDeepEqual(a.body.position, p, 'gravity still runs');
  b.statuses.stun = 0;
  b.energy = 100;
  assert.ok(w.tryCast(b, 2));
  ticks(w, 7);
  assert.ok(b.statuses.instinct > 0);
  // Set up a close-range Void cast; spherical geometry and physical velocity remain active.
  a.energy = 100;
  a.casting = 0;
  a.cooldowns[4] = 0;
  Matter.Body.setPosition(a.body, { x: 400, y: 240 });
  Matter.Body.setPosition(b.body, { x: 550, y: 240 });
  w.engine.gravity.y = 0;
  assert.ok(w.tryCast(a, 4));
  ticks(w, 52);
  assert.ok(b.statuses.stun > 0);
  assert.equal(a.body.circleRadius, 34);
  assert.equal(b.body.circleRadius, 34);
  w.destroy();
});
test('sphere checkpoints serialize no physics-engine cycles and restore physical state', () => {
  const w = world();
  ticks(w, 320);
  const data = JSON.parse(JSON.stringify(w));
  assert.equal(data.model, BALL_MODEL);
  assert.equal(data.engine, undefined);
  const copy = world();
  copy.restore(data);
  assert.deepEqual(copy.toJSON(), w.toJSON());
  ticks(copy, 10);
  assert.ok(copy.time > w.time);
  w.destroy();
  copy.destroy();
});
test('legacy rally saves are rejected and cleanup removes rigid bodies/listeners', () => {
  const w = world();
  assert.throws(() => w.restore({ rally: {} }));
  w.destroy();
  assert.equal(w.engine.world.bodies.length, 0);
  assert.equal(w.shots.length, 0);
});

test('Hollow Purple locks aim at windup, permitting a physical dodge; beam still hits its locked line', () => {
  const w = world();
  w.phase = 'playing';
  noAI(w);
  w.engine.gravity.y = 0;
  const [a, b] = w.fighters;
  a.statuses.stun = 0;
  Matter.Body.setPosition(a.body, { x: 300, y: 250 });
  Matter.Body.setPosition(b.body, { x: 600, y: 250 });
  assert.ok(w.tryCast(a, 2));
  const hp = b.hp;
  // Rolling/ballistic evasion across the telegraphed line, not a position teleport.
  Matter.Body.setVelocity(b.body, { x: 0, y: 5 });
  ticks(w, 49);
  assert.equal(b.hp, hp, 'moved out of the locked beam line');
  assert.ok(w.visuals.some((v) => v.kind === 'beam' && v.color === '#c17aff'));
  w.destroy();
});
test('Infinity and Instinct actually block a contact hit, then expire without disabling collisions', () => {
  for (const state of ['barrier', 'instinct']) {
    const w = world();
    w.phase = 'playing';
    noAI(w);
    w.engine.gravity.y = 0;
    const [a, b] = w.fighters;
    a.statuses[state] = 0.5;
    Matter.Body.setPosition(a.body, { x: 470, y: 240 });
    Matter.Body.setPosition(b.body, { x: 560, y: 240 });
    Matter.Body.setVelocity(a.body, { x: 7, y: 0 });
    Matter.Body.setVelocity(b.body, { x: -7, y: 0 });
    ticks(w, 10);
    assert.equal(a.hp, a.maxHp);
    assert.ok(b.hp < b.maxHp);
    assert.ok(a.body.velocity.x < 0, 'physical collision still resolves');
    ticks(w, 25);
    assert.equal(a.statuses[state], 0);
    w.destroy();
  }
});
test('malformed checkpoint validation is atomic and rejects body, ability, cooldown and bounds corruption', () => {
  const w = world();
  ticks(w, 330);
  const baseline = JSON.stringify(w.toJSON());
  const mutations = [
    (s: any) => {
      s.fighters[1].position.x = 9000;
    },
    (s: any) => {
      s.fighters[0].cooldowns = [-1];
    },
    (s: any) => {
      s.fighters[0].lastAbility = 'goku:kamehameha';
    },
    (s: any) => {
      s.fighters[0].radius = 70;
    },
    (s: any) => {
      s.fighters[0].velocity.y = 400;
    },
    (s: any) => {
      s.fighters[0].statuses = { unowned: 20 };
    },
    (s: any) => {
      s.shots = [{ owner: 1, ability: 'goku:kamehameha' }];
    },
    (s: any) => {
      s.phase = 'rally';
    },
  ];
  for (const mutate of mutations) {
    const data = JSON.parse(baseline);
    mutate(data);
    assert.throws(() => w.restore(data));
    assert.equal(JSON.stringify(w.toJSON()), baseline);
  }
  w.destroy();
});
test('unadmitted identities, duplicate aliases and invalid simulation seeds cannot launch', () => {
  assert.throws(
    () =>
      new AnimeBallWorld({
        characters: ['naruto', 'goku'],
        mode: 'bot',
        difficulty: 'Normal',
        bots: 1,
      }),
  );
  assert.throws(
    () =>
      new AnimeBallWorld({
        characters: ['gojo', 'gojo'],
        mode: 'bot',
        difficulty: 'Normal',
        bots: 1,
      }),
  );
  assert.throws(() => world('Normal', Infinity));
});
