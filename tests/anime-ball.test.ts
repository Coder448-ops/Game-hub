import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimeBallWorld } from '../src/games/AnimeBallWorld';
import { emptyFrame } from '../src/input/InputState';
const world = () =>
  new AnimeBallWorld({
    characters: ['gojo', 'goku'],
    mode: 'local',
    difficulty: 'Normal',
    bots: 1,
    seed: 42,
  });
function incoming(w: AnimeBallWorld) {
  const f = w.fighters[0];
  Object.assign(w.rally, { x: f.x + 80, y: f.y, target: f.id, wait: 0 });
  return f;
}
test('a timely owned technique returns a real homing ball and increases rally speed', () => {
  const w = world(),
    f = incoming(w);
  assert.ok(w.tryCast(f, 0));
  assert.equal(w.rally.target, w.fighters[1].id);
  assert.equal(w.rally.chain, 1);
  assert.equal(w.rally.speed, 288);
  assert.ok(f.cooldowns[0] > 0);
});
test('dodge returns the ball without consuming an invented character slot', () => {
  const w = world(),
    f = incoming(w),
    frame = emptyFrame();
  frame.dodge = { x: 1, y: 0 };
  w.update(0.016, new Map([[0, frame]]));
  assert.equal(w.rally.chain, 1);
  assert.ok(f.statuses.dodgeCd > 0);
  assert.equal(f.energy, 100);
});
test('distant activations, invalid slots and cooldown failures do not return a ball', () => {
  const w = world(),
    f = incoming(w);
  w.rally.x = f.x + 200;
  assert.ok(w.tryCast(f, 0));
  assert.equal(w.rally.chain, 0);
  w.rally.x = f.x + 80;
  assert.equal(w.tryCast(f, 7), false);
  assert.equal(w.tryCast(f, 0), false);
  assert.equal(w.rally.chain, 0);
});
test('undefended ball hits lose health and reset the serve', () => {
  const w = world(),
    f = incoming(w);
  w.rally.x = f.x + 25;
  const before = f.hp;
  w.update(0.016);
  assert.ok(f.hp < before);
  assert.equal(w.rally.wait, 1.5);
  assert.equal(w.rally.x, 560);
});
test('a ball K.O. ends the match with the surviving team', () => {
  const w = world(),
    f = incoming(w);
  f.hp = 1;
  w.rally.x = f.x + 25;
  w.update(0.016);
  assert.equal(f.dead, true);
  assert.equal(w.phase, 'ended');
  assert.equal(w.winner, 1);
});
test('ball does not tick after results and defensive techniques return it', () => {
  const w = world(),
    f = incoming(w);
  f.statuses.barrier = 3;
  w.update(0.016);
  assert.equal(w.rally.chain, 1);
  w.phase = 'ended';
  const state = JSON.stringify(w.rally);
  w.update(1);
  assert.equal(JSON.stringify(w.rally), state);
});
test('each bot difficulty can finish the actual Anime Ball loop', () => {
  for (const difficulty of ['Easy', 'Normal', 'Hard', 'Expert'] as const) {
    const w = new AnimeBallWorld({
      characters: ['gojo', 'goku'],
      mode: 'spectate',
      difficulty,
      bots: 1,
      seed: 42,
    });
    for (let i = 0; i < 12000 && w.phase === 'playing'; i++) w.update(1 / 60);
    assert.equal(w.phase, 'ended', difficulty);
    assert.ok(w.fighters.every((f) => f.energy >= 0 && f.cooldowns.every((cd) => cd >= 0)));
  }
});
