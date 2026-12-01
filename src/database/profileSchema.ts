import type { Franchise } from './franchises';

export interface SourceReference {
  id: string;
  url: string;
  title: string;
  kind: 'official' | 'licensed-publisher' | 'community' | 'legacy-unreviewed';
  accessedOn: string | null;
  notes: string;
}
export interface CanonAbility {
  id: string;
  owner: string;
  name: string;
  canonEffect: string;
  continuity: string;
  conditions: string;
  sourceIds: string[];
  verification: 'pending' | 'reviewed';
  /** Links to implemented adapters, NOT a claim that arcade effects are literal canon. */
  gameAbilityIds: string[];
}
export interface ImageCandidate {
  sourceId: string;
  imageUrl: string; // Editorial reference only. Never bind this to a runtime <img>.
  identity: 'pending' | 'source-labeled';
  quality: 'not-inspected' | 'suitable' | 'unsuitable';
  rights: 'unresolved' | 'permitted' | 'not-permitted';
  notes: string;
}
export interface PortraitRecord {
  status: 'research-pending' | 'rights-pending' | 'approved';
  localPath: string | null;
  candidates: ImageCandidate[];
  search: { query: string; searchedOn: string } | null;
  license: {
    status: 'unresolved' | 'permission-recorded' | 'open-license';
    identifier: string | null;
    evidencePath: string | null;
    attribution: string | null;
    allowsRedistribution: boolean;
  };
  validation: {
    identity: boolean;
    visualQuality: boolean;
    offline: boolean;
    width: number | null;
    height: number | null;
    sha256: string | null;
  };
  /** Legacy fan art is not silently promoted to an internet-researched/cleared portrait. */
  legacyArtPath: string | null;
}
export interface GlobalCharacter {
  id: string;
  identityKey: string;
  name: string;
  aliases: string[];
  franchise: Franchise;
  description: string;
  continuity: string;
  sources: SourceReference[];
  portrait: PortraitRecord;
  canonAbilities: CanonAbility[];
  implementation: {
    status: 'research-only' | 'legacy-prototype' | 'complete';
    identity: 'pending' | 'reviewed';
    abilities: 'pending' | 'reviewed';
    notes: string;
  };
}

export const pendingPortrait = (legacyArtPath: string | null = null): PortraitRecord => ({
  status: 'research-pending',
  localPath: null,
  candidates: [],
  search: null,
  license: {
    status: 'unresolved',
    identifier: null,
    evidencePath: null,
    attribution: null,
    allowsRedistribution: false,
  },
  validation: {
    identity: false,
    visualQuality: false,
    offline: false,
    width: null,
    height: null,
    sha256: null,
  },
  legacyArtPath,
});
export const isLocalPortraitPath = (path: unknown): path is string =>
  typeof path === 'string' &&
  /^\.\/assets\/portraits\/[a-z0-9][a-z0-9/_-]*\.(png|jpg|jpeg|webp)$/.test(path) &&
  !path.includes('..');

/** Content gates only; file existence/hash/dimensions are independently checked by the audit command. */
export function completionBlockers(c: GlobalCharacter): string[] {
  const missing: string[] = [];
  const p = c.portrait;
  if (c.implementation.identity !== 'reviewed') missing.push('identity-review');
  if (c.implementation.abilities !== 'reviewed') missing.push('ability-review');
  if (!c.sources.length || c.sources.some((s) => !s.accessedOn)) missing.push('source-review');
  if (!p.search) missing.push('individual-image-search');
  if (p.status !== 'approved' || !isLocalPortraitPath(p.localPath)) missing.push('local-portrait');
  if (
    !p.candidates.some(
      (i) =>
        i.identity === 'source-labeled' && i.quality === 'suitable' && i.rights === 'permitted',
    )
  )
    missing.push('image-assignment-and-rights');
  if (
    p.license.status === 'unresolved' ||
    !p.license.allowsRedistribution ||
    !p.license.identifier ||
    !p.license.evidencePath ||
    !p.license.attribution
  )
    missing.push('redistribution-permission');
  if (
    !p.validation.identity ||
    !p.validation.visualQuality ||
    !p.validation.offline ||
    !(p.validation.width! >= 128) ||
    !(p.validation.height! >= 128) ||
    !/^[a-f0-9]{64}$/.test(p.validation.sha256 || '')
  )
    missing.push('image-validation');
  if (
    c.canonAbilities.some(
      (a) => a.owner !== c.id || a.verification !== 'reviewed' || !a.sourceIds.length,
    )
  )
    missing.push('owned-canon-abilities');
  return missing;
}
