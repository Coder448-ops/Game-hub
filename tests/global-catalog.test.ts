import test from 'node:test';
import assert from 'node:assert/strict';
import {
  characters,
  globalCharacters,
  globalCharacterById,
  characterById,
  abilityDatabase,
  abilities,
} from '../src/database/catalog';
import { requiredFranchises, globalRosterTarget } from '../src/database/franchises';
import {
  completionBlockers,
  pendingPortrait,
  isLocalPortraitPath,
} from '../src/database/profileSchema';
import { franchiseCompletionReport, validateGlobalCatalog } from '../src/database/globalReport';
import { portrait } from '../src/ui/art';
import { ballRoster } from '../src/database/ballRoster';

const copy = (id = 'jinwoo') => structuredClone(globalCharacterById[id]);
test('main hub scope is nine exact franchises / 45–90, independent of game subsets', () => {
  assert.equal(requiredFranchises.length, 9);
  assert.ok(requiredFranchises.includes('Re:Zero − Starting Life in Another World'));
  assert.ok(requiredFranchises.includes('Death Note'));
  assert.deepEqual(globalRosterTarget, {
    minPerFranchise: 5,
    maxPerFranchise: 10,
    minimum: 45,
    maximum: 90,
  });
  assert.equal(ballRoster.length, 2);
  assert.equal(characters.length, 63);
  for (const c of characters) assert.strictEqual(globalCharacterById[c.id], c);
  assert.equal(globalCharacters.length, 67);
  assert.deepEqual(validateGlobalCatalog(), []);
});
test('research-only dossiers cannot leak into playable adapters or Breakout moves', () => {
  const research = globalCharacters.filter((c) => c.implementation.status === 'research-only');
  assert.equal(research.length, 4);
  for (const c of research) {
    assert.equal(characterById[c.id], undefined);
    assert.equal('hp' in c, false);
    assert.equal('appearance' in c, false);
    assert.ok(!abilities.some((a) => a.owner === c.id));
    assert.equal(c.portrait.localPath, null);
  }
  assert.ok(globalCharacterById['light-yagami']);
  assert.ok(globalCharacterById.subaru);
});
test('counts report actual shortfalls rather than promoting legacy vectors or discoveries', () => {
  const rows = franchiseCompletionReport();
  assert.equal(rows.length, 9);
  for (const r of rows) {
    assert.equal(r.complete, 0);
    assert.equal(r.portraitComplete, 0);
    assert.equal(r.shortfall, 5);
  }
  assert.equal(rows.find((r) => r.franchise === 'Chainsaw Man')?.records, 8);
  assert.equal(rows.find((r) => r.franchise === 'Death Note')?.records, 1);
  assert.equal(rows.find((r) => r.franchise.startsWith('Re:Zero'))?.records, 5);
  assert.equal(
    rows.reduce((a, r) => a + r.records, 0),
    54,
  ); // Other 13 legacy profiles don't pad the target.
  assert.equal(
    rows.reduce((a, r) => a + r.imageSearched, 0),
    12,
  );
});
test('canonical concepts and arcade adaptations are separately owned and sourced', () => {
  const c = globalCharacterById.jinwoo;
  assert.equal(c.name, 'Sung Jin-Woo');
  assert.match(c.description, /Shadow Monarch/);
  assert.match(
    c.canonAbilities.find((a) => a.name === 'Shadow Extraction')!.canonEffect,
    /corpses/,
  );
  assert.ok(c.aliases.includes('Shun Mizushino'));
  for (const c of globalCharacters)
    for (const a of c.canonAbilities) {
      assert.equal(a.owner, c.id);
      for (const id of a.sourceIds) assert.ok(c.sources.some((s) => s.id === id));
      for (const id of a.gameAbilityIds) assert.equal(abilityDatabase[id].owner, c.id);
    }
  assert.match(globalCharacterById.denji.description, /Pochita/);
  assert.equal(globalCharacterById.kobeni.canonAbilities.length, 0); // No fabricated unknown contract.
  assert.deepEqual(
    globalCharacterById.subaru.canonAbilities.map((a) => a.name),
    ['Shamak', 'Return by Death'],
  ); // No invented Authority adapters.
  assert.match(globalCharacterById.emilia.description, /not Satella/);
});
test('approved official discovery is not permission, verification, or a runtime image', () => {
  const p = pendingPortrait();
  assert.equal(p.license.allowsRedistribution, false);
  for (const c of globalCharacters) {
    assert.ok(completionBlockers(c).includes('local-portrait'));
    assert.ok(completionBlockers(c).includes('redistribution-permission'));
    assert.equal(c.portrait.localPath, null);
    assert.ok(
      c.portrait.candidates.every(
        (i) => i.rights === 'unresolved' && i.quality === 'not-inspected',
      ),
    );
  }
  for (const c of characters) assert.ok(!/^https?:/.test(portrait(c)));
});
test('reject forged completion/portrait approvals and wrong-owner/source/adapter metadata', () => {
  const c = copy();
  c.implementation.status = 'complete';
  c.portrait.status = 'approved';
  assert.ok(validateGlobalCatalog([c]).some((e) => e.startsWith('False completion')));
  assert.ok(validateGlobalCatalog([c]).some((e) => e.startsWith('False portrait approval')));
  c.canonAbilities[0].owner = 'goku';
  c.canonAbilities[0].sourceIds = ['invented'];
  c.canonAbilities[0].gameAbilityIds = ['goku:fake'];
  const errors = validateGlobalCatalog([c]);
  assert.ok(errors.some((e) => e.startsWith('Canon ownership mismatch')));
  assert.ok(errors.some((e) => e.startsWith('Unknown canon source')));
  assert.ok(errors.some((e) => e.startsWith('Unknown game adapter')));
});
test('IDs, identity keys and localized/alias duplicates cannot inflate the roster', () => {
  const c = copy(),
    d = copy();
  assert.ok(validateGlobalCatalog([c, d]).some((e) => e.startsWith('Duplicate ID')));
  d.id = 'jinwoo-form';
  d.name = 'Shun Mizushino';
  assert.ok(validateGlobalCatalog([c, d]).some((e) => e.startsWith('Duplicate identity')));
  assert.ok(validateGlobalCatalog([c, d]).some((e) => e.startsWith('Alias collision')));
});
test('portrait paths cannot reference remote URLs, traversal or unexpected asset folders', () => {
  assert.ok(isLocalPortraitPath('./assets/portraits/jinwoo.webp'));
  for (const path of [
    'https://example.com/a.png',
    '//example.com/a.jpg',
    './assets/portraits/../a.png',
    './assets/goku.png',
    'data:image/png,x',
    './assets/portraits/x.svg',
  ])
    assert.equal(isLocalPortraitPath(path), false, path);
});
test('directory discoveries do not masquerade as individual searches or full-kit reviews', () => {
  assert.equal(globalCharacterById.power.portrait.search, null);
  assert.equal(globalCharacterById.kobeni.implementation.abilities, 'pending');
  assert.ok(completionBlockers(globalCharacterById.power).includes('individual-image-search'));
  assert.equal(globalCharacterById.kakashi.sources[0].accessedOn, null);
  assert.equal(globalCharacterById.kakashi.sources[0].kind, 'legacy-unreviewed');
});
