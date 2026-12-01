import { globalCharacters } from './catalog';
import { requiredFranchises, globalRosterTarget } from './franchises';
import { completionBlockers, type GlobalCharacter } from './profileSchema';

export function franchiseCompletionReport(rows: GlobalCharacter[] = globalCharacters) {
  return requiredFranchises.map((franchise) => {
    const entries = rows.filter((c) => c.franchise === franchise);
    const complete = entries.filter(
      (c) => c.implementation.status === 'complete' && completionBlockers(c).length === 0,
    ).length;
    return {
      franchise,
      records: entries.length,
      legacy: entries.filter((c) => c.implementation.status === 'legacy-prototype').length,
      researchOnly: entries.filter((c) => c.implementation.status === 'research-only').length,
      identityReviewed: entries.filter((c) => c.implementation.identity === 'reviewed').length,
      abilityReviewed: entries.filter((c) => c.implementation.abilities === 'reviewed').length,
      imageSearched: entries.filter((c) => c.portrait.search !== null).length,
      portraitComplete: entries.filter(
        (c) =>
          !completionBlockers(c).some((b) =>
            [
              'individual-image-search',
              'local-portrait',
              'image-assignment-and-rights',
              'redistribution-permission',
              'image-validation',
            ].includes(b),
          ),
      ).length,
      complete,
      shortfall: Math.max(0, globalRosterTarget.minPerFranchise - complete),
    };
  });
}

/** Structural integrity is distinct from unfinished acceptance work. */
export function validateGlobalCatalog(rows: GlobalCharacter[] = globalCharacters): string[] {
  const errors: string[] = [];
  const ids = new Set<string>(),
    identities = new Set<string>(),
    names = new Set<string>();
  const normalized = (s: string) =>
    s
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, '');
  const aliases = new Map<string, string>();
  for (const c of rows) {
    if (ids.has(c.id)) errors.push(`Duplicate ID ${c.id}`);
    ids.add(c.id);
    if (identities.has(c.identityKey)) errors.push(`Duplicate identity ${c.identityKey}`);
    identities.add(c.identityKey);
    const name = `${c.franchise}:${normalized(c.name)}`;
    if (names.has(name)) errors.push(`Duplicate name ${c.name}`);
    names.add(name);
    for (const alias of [c.name, ...c.aliases]) {
      const key = `${c.franchise}:${normalized(alias)}`;
      const owner = aliases.get(key);
      if (owner && owner !== c.id) errors.push(`Alias collision ${alias}: ${owner}/${c.id}`);
      aliases.set(key, c.id);
    }
    if (!c.description.trim() || !c.identityKey) errors.push(`Missing profile metadata ${c.id}`);
    const sourceIds = new Set(c.sources.map((s) => s.id));
    if (sourceIds.size !== c.sources.length) errors.push(`Duplicate source ID ${c.id}`);
    for (const s of c.sources)
      if (!s.url.startsWith('https://')) errors.push(`Invalid source ${c.id}:${s.id}`);
    for (const a of c.canonAbilities) {
      if (a.owner !== c.id) errors.push(`Canon ownership mismatch ${a.id}`);
      if (!a.canonEffect.trim() || !a.conditions.trim())
        errors.push(`Missing canon conditions ${a.id}`);
      for (const id of a.sourceIds)
        if (!sourceIds.has(id)) errors.push(`Unknown canon source ${c.id}:${id}`);
      const adapter = c as GlobalCharacter & { abilities?: string[] };
      for (const id of a.gameAbilityIds)
        if (!adapter.abilities?.includes(id)) errors.push(`Unknown game adapter ${c.id}:${id}`);
    }
    for (const image of c.portrait.candidates) {
      if (!sourceIds.has(image.sourceId)) errors.push(`Unknown image source ${c.id}`);
      if (!image.imageUrl.startsWith('https://')) errors.push(`Invalid image research URL ${c.id}`);
    }
    const blockers = completionBlockers(c);
    if (c.implementation.status === 'complete' && blockers.length)
      errors.push(`False completion ${c.id}: ${blockers.join(', ')}`);
    if (
      c.portrait.status === 'approved' &&
      blockers.some((b) =>
        [
          'local-portrait',
          'image-assignment-and-rights',
          'redistribution-permission',
          'image-validation',
          'individual-image-search',
        ].includes(b),
      )
    )
      errors.push(`False portrait approval ${c.id}`);
  }
  return errors;
}
