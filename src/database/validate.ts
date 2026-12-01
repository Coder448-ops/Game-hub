import { validateGlobalCatalog } from './globalReport';
import { abilities, characters, characterById } from './catalog';
import { rarityWeights } from './drops';
export function validateCatalog(): string[] {
  const errors: string[] = validateGlobalCatalog();
  const names = new Set<string>();
  for (const c of characters) {
    if (names.has(c.name)) errors.push(`Duplicate character ${c.name}`);
    names.add(c.name);
    if (!c.franchise || !c.source.startsWith('https://')) errors.push(`Missing provenance ${c.id}`);
    if (c.abilities.length < 1 || c.abilities.length > 8) errors.push(`Invalid slots ${c.id}`);
    for (const id of c.abilities) {
      const a = abilities.find((a) => a.id === id);
      if (!a || a.owner !== c.id) errors.push(`Ownership mismatch ${id}`);
    }
  }
  for (const a of abilities) {
    if (
      !characterById[a.owner] ||
      a.cooldown <= 0 ||
      a.cost < 0 ||
      a.cost > 100 ||
      !a.description ||
      !a.breakoutDescription
    )
      errors.push(`Invalid ability ${a.id}`);
  }
  for (const tier of Object.keys(rarityWeights))
    if (!abilities.some((a) => a.rarity === tier)) errors.push(`Empty rarity ${tier}`);
  return errors;
}
