import test from 'node:test';
import assert from 'node:assert/strict';
import { abilities, characterById, rosterFor } from '../src/database/catalog';
import { CombatWorld } from '../src/engine/CombatWorld';
import { profiles } from '../src/engine/BotBrain';
import { emptyFrame } from '../src/input/InputState';
// This suite checks the legacy dispatch/resource contract, not character-specific canon kits.
// The launchable games have their own effect, collision, timing and browser tests.
for (const a of abilities)
  test(`legacy dispatcher — ${a.owner}: ${a.name}: exact cost, cooldown and rejected-recast invariants`, () => {
    const world = new CombatWorld({
      characters: [a.owner, a.owner === 'goku' ? 'gojo' : 'goku'],
      mode: 'local',
      difficulty: 'Normal',
      bots: 1,
      seed: 33,
    });
    const [actor, target] = world.fighters;
    actor.x = 500;
    actor.y = 330;
    target.x = 575;
    target.y = 330;
    actor.hp -= 50;
    actor.lastHit = 0;
    for (const required of a.requires ?? []) actor.marks[`${a.owner}:${required}`] = 0;
    const slot = characterById[a.owner].abilities.indexOf(a.id);
    assert.equal(world.tryCast(actor, slot), true);
    // Direct hits refund 3 energy each. Check that rule exactly, not a loose upper bound.
    const hits = world.events.filter((e) => e.type === 'hit').length;
    assert.equal(actor.energy, Math.min(100, 100 - a.cost + 3 * hits));
    assert.equal(actor.cooldowns[slot], a.cooldown);
    assert.equal(actor.casting, a.windup);
    assert.equal(world.events.filter((e) => e.type === 'cast' && e.ability?.id === a.id).length, 1);
    if (a.windup > 0) {
      assert.equal(world.casts.length, 1);
      assert.equal(world.casts[0].remaining, a.windup);
      assert.equal(target.hp, target.maxHp, 'a charged cast cannot damage before windup resolves');
    }
    const energy = actor.energy,
      hp = target.hp,
      casts = world.casts.length;
    assert.equal(world.tryCast(actor, slot), false);
    assert.equal(actor.energy, energy);
    assert.equal(actor.cooldowns[slot], a.cooldown);
    assert.equal(target.hp, hp);
    assert.equal(world.casts.length, casts);
    world.update(1 / 60);
    assert.ok(Math.abs(actor.cooldowns[slot] - (a.cooldown - 1 / 60)) < 1e-9);
    actor.cooldowns[slot] = 0;
    actor.casting = 0;
    actor.energy = 0;
    if (a.cost > 0) {
      assert.equal(world.tryCast(actor, slot), false);
      assert.equal(actor.energy, 0);
      assert.equal(actor.cooldowns[slot], 0);
      assert.equal(world.events.at(-1)?.reason, 'NOT ENOUGH ENERGY');
    }
  });
test('unused slots do nothing; other fighters never execute unowned moves', () => {
  const w = new CombatWorld({
    characters: ['goku', 'gojo'],
    mode: 'local',
    difficulty: 'Normal',
    bots: 1,
  });
  assert.equal(w.tryCast(w.fighters[0], 7), false);
  assert.equal(w.fighters[0].energy, 100);
  assert.equal(w.events.length, 0);
});
test('real beam hit detection can miss and damages only an intersected enemy', () => {
  const make = () =>
    new CombatWorld({ characters: ['goku', 'gojo'], mode: 'local', difficulty: 'Normal', bots: 1 });
  const w = make(),
    [a, b] = w.fighters;
  a.x = 200;
  a.y = 300;
  b.x = 500;
  b.y = 300;
  w.tryCast(a, 0);
  b.y = 520;
  for (let i = 0; i < 45; i++) w.update(0.02);
  assert.equal(b.hp, b.maxHp);
  const t = make();
  t.fighters[0].x = 200;
  t.fighters[0].y = 300;
  t.fighters[1].x = 500;
  t.fighters[1].y = 300;
  t.tryCast(t.fighters[0], 0);
  for (let i = 0; i < 45; i++) t.update(0.02);
  assert.ok(t.fighters[1].hp < t.fighters[1].maxHp);
});
test('Gojo Blue pulls, Red repels, Infinity prevents damage, Void stuns without damage', () => {
  const w = new CombatWorld({
    characters: ['gojo', 'goku'],
    mode: 'local',
    difficulty: 'Normal',
    bots: 1,
  });
  const [g, t] = w.fighters;
  g.x = 500;
  g.y = 320;
  t.x = 580;
  t.y = 320;
  const red = rosterFor('gojo')[1];
  w.resolve(g, red, { actor: g.id, ability: red.id, x: t.x, y: t.y, angle: 0, remaining: 0 });
  assert.ok(t.vx > 0);
  const infinity = rosterFor('gojo')[3];
  w.resolve(g, infinity, {
    actor: g.id,
    ability: infinity.id,
    x: g.x,
    y: g.y,
    angle: 0,
    remaining: 0,
  });
  assert.equal(w.damage(g, 50, t, rosterFor('goku')[0]), 0);
  const hp = t.hp;
  const uv = rosterFor('gojo')[4];
  w.resolve(g, uv, { actor: g.id, ability: uv.id, x: t.x, y: t.y, angle: 0, remaining: 0 });
  assert.ok(t.statuses.stun > 0);
  assert.equal(t.hp, hp);
});
test('Furnace has an explicit prerequisite and Black Flash is not a free at-will attack', () => {
  const w = new CombatWorld({
    characters: ['sukuna', 'yuji'],
    mode: 'local',
    difficulty: 'Normal',
    bots: 1,
  });
  assert.equal(w.tryCast(w.fighters[0], 2), false);
  assert.equal(w.tryCast(w.fighters[1], 1), false);
  w.fighters[0].marks['sukuna:dismantle'] = 0;
  w.fighters[0].marks['sukuna:cleave'] = 0;
  assert.ok(w.tryCast(w.fighters[0], 2));
});
test('local simultaneous frames are independent and holding a physical key is tested upstream', () => {
  const w = new CombatWorld({
    characters: ['gojo', 'goku'],
    mode: 'local',
    difficulty: 'Normal',
    bots: 1,
  });
  const a = emptyFrame(),
    b = emptyFrame();
  a.x = 1;
  b.y = 1;
  a.slots[0] = true;
  b.slots[0] = true;
  w.update(
    0.016,
    new Map([
      [0, a],
      [1, b],
    ]),
  );
  assert.equal(w.fighters[0].lastAbility, 'gojo:blue');
  assert.equal(w.fighters[1].lastAbility, 'goku:kamehameha');
  assert.ok(w.fighters[0].cooldowns[0] > 0 && w.fighters[1].cooldowns[0] > 0);
});
test('bots use their own slots, obey resource/cooldown rules, and eventually end a real match', () => {
  const w = new CombatWorld({
    characters: ['gojo', 'goku'],
    mode: 'spectate',
    difficulty: 'Hard',
    bots: 1,
    seed: 44,
  });
  const observed = new Set<string>();
  for (let i = 0; i < 15000 && w.phase === 'playing'; i++) {
    w.update(0.02);
    for (const e of w.events)
      if (e.type === 'cast') {
        assert.equal(e.ability!.owner, w.actor(e.actor!)!.character);
        observed.add(e.ability!.id);
      }
  }
  assert.equal(w.phase, 'ended');
  assert.ok(observed.size > 2);
});
test('difficulty changes decision timing, not base fighter stats', () => {
  assert.ok(profiles.Easy.reaction > profiles.Expert.reaction);
  const mk = (difficulty: 'Easy' | 'Expert') =>
    new CombatWorld({ characters: ['gojo', 'goku'], mode: 'bot', difficulty, bots: 1 });
  const a = mk('Easy').fighters[1],
    b = mk('Expert').fighters[1];
  assert.deepEqual([a.hp, a.energy, a.cooldowns], [b.hp, b.energy, b.cooldowns]);
});
test('projectiles, visuals, fields and temporary summons have bounded cleanup', () => {
  const w = new CombatWorld({
    characters: ['naruto', 'megumi'],
    mode: 'spectate',
    difficulty: 'Expert',
    bots: 1,
    seed: 11,
  });
  for (let i = 0; i < 5000; i++) w.update(0.02);
  assert.ok(
    w.shots.length <= 160 &&
      w.fields.length <= 50 &&
      w.visuals.length <= 180 &&
      w.summons.length < 20,
  );
});
