import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchJournal } from '../src/games/MatchJournal';
import { abilityDatabase } from '../src/database/catalog';
import { AnimeBallWorld } from '../src/games/AnimeBallWorld';
import type { MatchConfig } from '../src/engine/types';
import { emptyFrame } from '../src/input/InputState';

test('battle journal records actual casts and positive damage on the victim, bounded newest first', () => {
  const j = new MatchJournal(),
    actors = [
      { id: 1, name: 'Gojo' },
      { id: 2, name: 'Goku' },
    ];
  const ability = abilityDatabase['gojo:red'];
  j.record(
    12,
    [
      { type: 'cast', actor: 1, ability },
      { type: 'hit', actor: 2, ability, amount: 24.3 },
    ],
    actors,
  );
  assert.deepEqual(
    j.entries.map((e) => [e.kind, e.time, e.text]),
    [
      ['hit', 12, 'Goku took 24 · Red'],
      ['cast', 12, 'Gojo · Red'],
    ],
  );
  assert.equal(j.damageTaken.get(2), 24.3);
  assert.equal(j.damageTaken.has(1), false);
  j.record(
    13,
    [
      { type: 'bounce', actor: 1 },
      { type: 'rejected', actor: 1 },
      { type: 'hit', actor: 99, amount: 30 },
      { type: 'hit', actor: 2, amount: 0 },
    ],
    actors,
  );
  assert.equal(j.entries.length, 2);
  for (let i = 0; i < 10; i++) j.record(14 + i, [{ type: 'cast', actor: 1, ability }], actors);
  assert.equal(j.entries.length, 6);
  assert.equal(j.entries[0].time, 23);
  assert.equal(j.entries[5].time, 18);
});

test('observing a complete autonomous match never changes its physics, decisions, damage or outcome', () => {
  const config: MatchConfig = {
    characters: ['gojo', 'goku'],
    mode: 'local' as const,
    difficulty: 'Normal' as const,
    bots: 1,
    seed: 829,
  };
  const observed = new AnimeBallWorld(config),
    control = new AnimeBallWorld(config),
    journal = new MatchJournal();
  try {
    for (let i = 0; i < 7300 && control.phase !== 'ended'; i++) {
      control.update(1 / 60, new Map([[0, emptyFrame()]]));
      observed.update(1 / 60, new Map([[0, emptyFrame()]]));
      journal.record(observed.time, observed.events, observed.fighters);
    }
    assert.equal(control.phase, 'ended');
    assert.deepEqual(observed.toJSON(), control.toJSON());
    assert.equal(journal.entries.length, 6);
    assert.ok([...journal.damageTaken.values()].reduce((a, b) => a + b, 0) > 0);
  } finally {
    observed.destroy();
    control.destroy();
  }
});
