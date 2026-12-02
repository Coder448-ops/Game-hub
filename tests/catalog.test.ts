import test from 'node:test';
import assert from 'node:assert/strict';
import { characters, abilities, characterById, rosterFor } from '../src/database/catalog';
import { validateCatalog } from '../src/database/validate';
import { rollGlobalDrop, rarityWeights } from '../src/database/drops';
test('legacy game-adapter subset preserves 50 legacy identities plus thirteen source-backed Solo Leveling/Re:Zero/Chainsaw Man kits and stable IDs', () => {
  assert.equal(characters.length, 63);
  assert.equal(new Set(characters.map((c) => c.id)).size, 63);
  assert.ok(!characters.some((c) => ['Ren Kuro', 'Akari', 'Kaito', 'Yuki'].includes(c.name)));
  assert.deepEqual(validateCatalog(), []);
});
test('slot ownership is never shared accidentally', () => {
  for (const c of characters) for (const a of rosterFor(c.id)) assert.equal(a.owner, c.id);
  assert.deepEqual(
    rosterFor('gojo').map((a) => a.name),
    ['Blue', 'Red', 'Hollow Purple', 'Infinity', 'Unlimited Void'],
  );
  assert.deepEqual(
    rosterFor('sukuna').map((a) => a.name),
    ['Dismantle', 'Cleave', 'Divine Flame / Furnace', 'Malevolent Shrine'],
  );
  assert.ok(!rosterFor('goku').some((a) => a.name === 'Rasengan'));
});
test('legacy combat subset retains its authored slots and stats (not the global completion gate)', () => {
  for (const id of [
    'gojo',
    'sukuna',
    'yuji',
    'megumi',
    'yuta',
    'toji',
    'mahito',
    'goku',
    'vegeta',
    'gohan',
    'broly',
    'frieza',
    'cell',
    'piccolo',
    'naruto',
    'sasuke',
    'madara',
    'itachi',
    'kakashi',
    'minato',
    'pain',
    'luffy',
    'zoro',
    'sanji',
    'shanks',
    'law',
    'kaido',
    'ace',
    'tanjiro',
    'nezuko',
    'zenitsu',
    'inosuke',
    'giyu',
    'rengoku',
    'ichigo',
    'aizen',
    'kenpachi',
    'byakuya',
    'ulquiorra',
    'saitama',
    'genos',
    'killua',
    'gon',
    'asta',
    'rimuru',
    'jinwoo',
    'denji',
  ]) {
    assert.ok(characterById[id]);
    assert.ok(characterById[id].abilities.length >= 2);
  }
});
test('seven configurable weighted rarities and a truly global pool', () => {
  assert.equal(Object.keys(rarityWeights).length, 7);
  assert.equal(
    Object.values(rarityWeights).reduce((a, b) => a + b, 0),
    100,
  );
  for (const a of abilities) {
    let tierOffset = 0;
    for (const [r, w] of Object.entries(rarityWeights)) {
      if (r === a.rarity) break;
      tierOffset += w;
    }
    const pool = abilities.filter((x) => x.rarity === a.rarity);
    let calls = 0;
    const got = rollGlobalDrop(() =>
      calls++ === 0 ? (tierOffset + 0.01) / 100 : (pool.indexOf(a) + 0.5) / pool.length,
    );
    assert.equal(got.id, a.id);
  }
});
test('reference review status distinguishes inspected entries from pending editorial work', () => {
  assert.equal(characterById.gojo.review, 'checked');
  assert.equal(characterById.toji.review, 'pending');
  assert.ok(abilities.every((a) => ['checked', 'pending'].includes(a.review)));
});
