import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../src/session';
import { defaultConfig, STEP, cloneConfig } from '../src/config';
function advance(s: Session, seconds: number) {
  for (let i = 0; i < seconds / STEP; i++) s.advance(STEP);
}
for (const mode of ['free', 'sandbox'] as const)
  test(`${mode} runs without an automatic end, then manual end records physical stats`, () => {
    const c = defaultConfig();
    c.mode = mode;
    c.duration = 3;
    const s = new Session(c);
    s.launch();
    advance(s, 4);
    assert.equal(s.completed, false);
    s.end();
    assert.equal(s.completed, true);
    assert.equal(s.world.phase, 'finished');
    assert.equal(s.results.length, 1);
    assert.ok(s.results[0].duration >= 4 - 1e-6);
    assert.ok(s.results[0].distance > 0);
    assert.equal(s.winners.length, 0);
  });
test('time challenge ends exactly at its configured duration and records every final position', () => {
  const c = defaultConfig();
  c.mode = 'time';
  c.duration = 3;
  const s = new Session(c);
  s.launch();
  advance(s, 5);
  assert.equal(s.completed, true);
  assert.ok(Math.abs(s.results[0].duration - 3) < STEP);
  assert.equal(s.results[0].positions.length, 4);
  assert.ok(s.results[0].walls > 0);
  const before = JSON.stringify(s.results);
  advance(s, 5);
  s.end();
  assert.equal(JSON.stringify(s.results), before);
});
test('last ball standing eliminates by safe boundary, not ball contact, and can draw', () => {
  const c = defaultConfig();
  c.mode = 'last';
  c.duration = 3;
  c.balls.forEach((b) => (b.speed = 0));
  const s = new Session(c);
  s.launch();
  advance(s, 4);
  assert.equal(s.completed, true);
  assert.equal(s.world.contacts, 0);
  assert.ok(s.results[0].positions.some((b) => !b.active));
  assert.ok(s.winners.length <= 1);
});
test('asymmetric safe-zone setup returns the physically surviving ball', () => {
  const c = defaultConfig();
  c.mode = 'last';
  c.duration = 3;
  c.balls = c.balls.slice(0, 2);
  Object.assign(c.balls[0], { x: 360, y: 360, speed: 0 });
  Object.assign(c.balls[1], { x: 100, y: 100, speed: 0 });
  const s = new Session(c);
  s.launch();
  advance(s, 4);
  assert.deepEqual(s.winners, [0]);
  assert.equal(s.results[0].contacts, 0);
});
test('tournament runs exactly three independent trials, resets positions/counters and scores distance', () => {
  const c = defaultConfig();
  c.mode = 'tournament';
  c.duration = 3;
  const original = cloneConfig(c),
    s = new Session(c);
  s.launch();
  advance(s, 12);
  assert.equal(s.completed, true);
  assert.equal(s.results.length, 3);
  assert.deepEqual(c, original);
  for (const r of s.results) {
    assert.ok(Math.abs(r.duration - 3) < STEP);
    assert.ok(r.distance > 0);
    assert.equal(r.positions.length, 4);
    assert.ok(r.winners.length > 0);
    const max = Math.max(...r.positions.map((b) => b.distance));
    for (const id of r.winners) assert.ok(Math.abs(r.positions[id].distance - max) < 0.01);
  }
  assert.ok(s.points.reduce((a, b) => a + b, 0) >= 3);
  assert.ok(s.winners.length >= 1);
});
test('replay reproduces exact collision statistics and final positions for a full tournament', () => {
  const c = defaultConfig();
  c.mode = 'tournament';
  c.duration = 3;
  const a = new Session(c);
  a.launch();
  advance(a, 12);
  const b = new Session(a.original);
  b.launch();
  advance(b, 12);
  assert.deepEqual(a.results, b.results);
  assert.deepEqual(a.points, b.points);
});
test('mode pause/resume and manual tournament end cannot duplicate a result', () => {
  const c = defaultConfig();
  c.mode = 'tournament';
  c.duration = 3;
  const s = new Session(c);
  s.launch();
  advance(s, 1);
  s.world.togglePause();
  advance(s, 5);
  assert.ok(s.world.time < 1.01);
  s.world.togglePause();
  advance(s, 0.5);
  s.end();
  s.end();
  assert.equal(s.completed, true);
  assert.equal(s.results.length, 1);
});
