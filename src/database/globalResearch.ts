import type { Franchise } from './franchises';
import { requiredFranchises } from './franchises';
import {
  pendingPortrait,
  type GlobalCharacter,
  type SourceReference,
  type CanonAbility,
  type ImageCandidate,
} from './profileSchema';

const source = (
  id: string,
  url: string,
  title: string,
  kind: SourceReference['kind'],
  notes = '',
): SourceReference => ({ id, url, title, kind, accessedOn: '2026-12-01', notes });
/** Actually retrieved pages, not generated profile links or a claim of full cast review. */
export const franchiseResearchSources: Record<
  (typeof requiredFranchises)[number],
  SourceReference[]
> = {
  'Jujutsu Kaisen': [
    source(
      'jjk-official',
      'https://jujutsukaisen.jp/character/index_1st.php',
      'Official anime season-one cast',
      'official',
    ),
  ],
  'Death Note': [
    source(
      'deathnote-viz',
      'https://www.viz.com/shonenjump/chapters/death-note',
      'VIZ official Death Note introduction',
      'licensed-publisher',
    ),
  ],
  Naruto: [
    source(
      'naruto-official',
      'https://naruto-official.com/en/about',
      'Official Naruto overview',
      'official',
    ),
  ],
  'Dragon Ball': [
    source(
      'db-official',
      'https://en.dragon-ball-official.com/news/01_23.html',
      'Official Son Goku character showcase',
      'official',
      'This page concerns early Goku, not verification of every later transformation.',
    ),
  ],
  'Demon Slayer': [
    source(
      'ds-official',
      'https://demonslayer-anime.com/eda/character/',
      'Official Entertainment District cast',
      'official',
    ),
  ],
  'One Piece': [
    source(
      'op-licensed',
      'https://www.crunchyroll.com/series/GRMG8ZQZR/one-piece',
      'Licensed One Piece series page',
      'licensed-publisher',
      'onepieceofficial.com/characters redirected here; this is not a full cast directory.',
    ),
  ],
  'Chainsaw Man': [
    source(
      'csm-official',
      'https://chainsawman.dog/tvseries/character/',
      'Official TV-series character directory',
      'official',
    ),
  ],
  'Re:Zero − Starting Life in Another World': [
    source(
      'rezero-official',
      'https://re-zero.com/character/',
      'Official original-series character directory',
      'official',
      'Japanese names/illustrations; not blanket verification of late-novel Authorities.',
    ),
  ],
  'Solo Leveling': [
    source(
      'sl-official',
      'https://sololeveling-anime.net/character/',
      'Official Japanese anime character directory',
      'official',
      'Uses Shun Mizushino localization. Do not count him separately from Sung Jin-Woo.',
    ),
    source(
      'jinwoo-wiki',
      'https://solo-leveling.fandom.com/wiki/Sung_Jinwoo',
      'Sung Jinwoo profile and job skills',
      'community',
      'Secondary source; includes later-story spoilers and chapter references. Not a blanket primary-source canon certification.',
    ),
  ],
};
const rezero = 'Re:Zero − Starting Life in Another World' as const;
const candidate = (sourceId: string, imageUrl: string, notes: string): ImageCandidate => ({
  sourceId,
  imageUrl,
  identity: 'source-labeled',
  quality: 'not-inspected',
  rights: 'unresolved',
  notes,
});
const canon = (
  owner: string,
  id: string,
  name: string,
  canonEffect: string,
  sourceIds: string[],
  conditions: string,
  gameAbilityIds: string[] = [],
): CanonAbility => ({
  id: `${owner}:canon:${id}`,
  owner,
  name,
  canonEffect,
  sourceIds,
  conditions,
  gameAbilityIds,
  continuity: 'Main series; progression/conditions must be preserved by each adapter.',
  verification: 'reviewed',
});

interface ResearchFacts {
  description: string;
  aliases?: string[];
  sources: SourceReference[];
  image?: ImageCandidate;
  query?: string;
  canonAbilities?: CanonAbility[];
}
const csm = franchiseResearchSources['Chainsaw Man'];
const rz = franchiseResearchSources[rezero];
const dn = franchiseResearchSources['Death Note'];
export const researchedFacts: Record<string, ResearchFacts> = {
  denji: {
    description:
      'A Devil Hunter who contracts with Pochita, the Chainsaw Devil, who becomes his heart; Denji can transform into Chainsaw Man. Forms are not separate character entries.',
    sources: [
      ...csm,
      source(
        'denji-wiki',
        'https://chainsaw-man.fandom.com/wiki/Denji',
        'Denji identity and transformation',
        'community',
        'Later manga details require separate continuity review.',
      ),
    ],
    query: 'Denji official anime character portrait chainsawman.dog',
    image: candidate(
      'csm-official',
      'https://chainsawman.dog/tvseries/assets/img/chara/chara_1_stand.png',
      'Official Denji-labeled illustration; no redistribution grant established.',
    ),
    canonAbilities: [
      canon(
        'denji',
        'pochita-contract',
        'Contract with Pochita / Chainsaw transformation',
        'Pochita becomes Denji’s heart; Denji gains his chainsaw transformation.',
        ['csm-official', 'denji-wiki'],
        'Contract-dependent. Do not assign Pochita-specific late-manga feats to every Denji form.',
        ['denji:chainsaw-transformation'],
      ),
    ],
  },
  jinwoo: {
    description:
      'Sung Jin-Woo is Solo Leveling’s protagonist and successor to Ashborn as Shadow Monarch. His Shadow Extraction raises shadows from defeated enemies; it is not generic conjuration.',
    aliases: ['Sung Jinwoo', 'Sung Jin-woo', 'Seong Jin-Woo', 'Shun Mizushino'],
    sources: franchiseResearchSources['Solo Leveling'],
    query: 'Sung Jin-Woo official Solo Leveling character portrait shadow extraction',
    image: candidate(
      'sl-official',
      'https://sololeveling-anime.net/assets/img/character/c1_face1-2.png',
      'Official Shun Mizushino/Jin-Woo localization mapping corroborated by secondary profile; no redistribution grant established.',
    ),
    canonAbilities: [
      canon(
        'jinwoo',
        'extraction',
        'Shadow Extraction',
        'Extracts shadows from corpses and adds them to his shadow army.',
        ['jinwoo-wiki'],
        'Requires an eligible defeated target; extraction and progression limits must be reviewed.',
        ['jinwoo:shadow-extraction'],
      ),
      canon(
        'jinwoo',
        'preservation',
        'Shadow Preservation',
        'Stores extracted shadows.',
        ['jinwoo-wiki'],
        'Requires previously acquired shadows.',
      ),
      canon(
        'jinwoo',
        'exchange',
        'Shadow Exchange',
        'Uses shadows as portals for rapid relocation.',
        ['jinwoo-wiki'],
        'Requires a shadow destination; not a generic behind-any-opponent teleport.',
        ['jinwoo:shadow-exchange'],
      ),
      canon(
        'jinwoo',
        'authority',
        'Ruler’s Authority',
        'Moves and controls objects through telekinesis.',
        ['jinwoo-wiki'],
        'Acquisition/progression depends on the selected story period.',
        ['jinwoo:ruler-s-authority'],
      ),
    ],
  },
  'light-yagami': {
    description:
      'A student who finds the Death Note and uses it as Kira. Kira is an alias, not a second person.',
    aliases: ['Kira'],
    sources: dn,
    query: 'Light Yagami official character image Death Note VIZ',
    // Do not mislabel a multi-character cover/header as a quality-checked portrait.
    canonAbilities: [
      canon(
        'light-yagami',
        'notebook',
        'Death Note use',
        'Uses the supernatural notebook to cause the deaths of humans.',
        ['deathnote-viz'],
        'Notebook-dependent; identity/face conditions and all restrictions require detailed rules review before adaptation.',
      ),
    ],
  },
  subaru: {
    description:
      'Natsuki Subaru is transported from Japan to another world. His Return by Death is a death-triggered time-loop ability, not a freely activated heal or ordinary resurrection spell.',
    aliases: ['Subaru Natsuki'],
    sources: [
      ...rz,
      source(
        'subaru-wiki',
        'https://rezero.fandom.com/wiki/Natsuki_Subaru',
        'Natsuki Subaru profile',
        'community',
        'Identity/introduction inspected; detailed Authorities and arc-specific restrictions remain pending.',
      ),
    ],
    query: 'Natsuki Subaru official Re Zero character portrait Return by Death',
    image: candidate(
      'rezero-official',
      'https://re-zero.com/wp-content/uploads/2013/11/c011.jpg',
      'Source-labeled Subaru illustration; image quality/redistribution unverified.',
    ),
  },
  emilia: {
    description:
      'A silver-haired half-elf associated with Puck and the royal selection. Her spirit arts and ice-producing magic need separate progression-aware ability review; she is not Satella.',
    sources: [
      ...rz,
      source(
        'emilia-wiki',
        'https://rezero.fandom.com/wiki/Emilia',
        'Emilia profile',
        'community',
        'Identity/introduction inspected. Do not confuse ice effects with a completed review of her magic attribute.',
      ),
    ],
    query: 'Emilia Re Zero official character portrait ice magic',
    image: candidate(
      'rezero-official',
      'https://re-zero.com/wp-content/uploads/2013/11/c021.jpg',
      'Source-labeled Emilia illustration; no redistribution grant established.',
    ),
  },
};

/** Called by the single central catalog. Pending facts never fabricate canon verification. */
export function globalMetadata(
  row: { id: string; name: string; franchise: Franchise },
  legacySource?: string,
): Omit<GlobalCharacter, 'id' | 'name' | 'franchise'> {
  const facts = researchedFacts[row.id];
  const portrait = pendingPortrait(
    legacySource && ['gojo', 'goku'].includes(row.id) ? `./assets/${row.id}-portrait.png` : null,
  );
  if (facts?.query) portrait.search = { query: facts.query, searchedOn: '2026-12-01' };
  if (facts?.image) {
    portrait.candidates = [facts.image];
    portrait.status = 'rights-pending';
  }
  return {
    identityKey: `${row.franchise}::${row.id}`,
    aliases: facts?.aliases || [],
    description:
      facts?.description ||
      `${row.name}: legacy prototype profile. A source-reviewed biography is still required.`,
    continuity:
      'Main-series identity; form/arc-specific availability must be reviewed independently.',
    sources:
      facts?.sources ||
      (legacySource
        ? [
            {
              id: `${row.id}-legacy`,
              url: legacySource,
              title: 'Legacy editorial reference (not a completed review)',
              kind: 'legacy-unreviewed',
              accessedOn: null,
              notes:
                'May be an automatically generated link. Not image provenance or an internet-search record.',
            },
          ]
        : []),
    portrait,
    canonAbilities: facts?.canonAbilities || [],
    implementation: {
      status: legacySource ? 'legacy-prototype' : 'research-only',
      identity: facts ? 'reviewed' : 'pending',
      abilities: 'pending',
      notes:
        'Not complete under the nine-franchise acceptance standard. Images/rights and full owned-ability review remain open. Legacy gameplay availability is not completion.',
    },
  };
}

/** Research-only records have no combat stats, invented attacks or placeholder images. */
const researchRows: {
  id: string;
  name: string;
  franchise: Franchise;
  description: string;
  image?: string;
}[] = [
  {
    id: 'light-yagami',
    name: 'Light Yagami',
    franchise: 'Death Note',
    description: researchedFacts['light-yagami'].description,
  },
  {
    id: 'subaru',
    name: 'Natsuki Subaru',
    franchise: rezero,
    description: researchedFacts.subaru.description,
  },
  {
    id: 'emilia',
    name: 'Emilia',
    franchise: rezero,
    description: researchedFacts.emilia.description,
  },
  ...(
    [
      [
        'pochita',
        'Pochita',
        'The Chainsaw Devil who contracts with Denji and becomes his heart.',
        5,
      ],
      [
        'makima',
        'Makima',
        'A Public Safety Devil Hunter reporting to the Chief Cabinet Secretary; later identity/powers require spoiler-scoped review.',
        2,
      ],
      [
        'aki-hayakawa',
        'Aki Hayakawa',
        'A senior Devil Hunter in Public Safety Special Division 4. Contracts and their costs remain under review.',
        4,
      ],
      [
        'power',
        'Power',
        'The Blood Fiend in Public Safety Special Division 4; not the same identity as Denji.',
        3,
      ],
      ['himeno', 'Himeno', 'A Public Safety Division 4 hunter and Aki’s partner.', 6],
      [
        'kobeni',
        'Kobeni',
        'A rookie Public Safety Division 4 hunter. No invented Devil contract is assigned.',
        7,
      ],
      ['hirokazu-arai', 'Hirokazu Arai', 'A rookie Public Safety Division 4 hunter.', 8],
      ['kishibe', 'Kishibe', 'Captain of Public Safety Special Division 4.', 9],
      [
        'angel-devil',
        'Angel Devil',
        'The Angel Devil listed in the official anime cast. Detailed powers require review.',
        10,
      ],
      [
        'akane-sawatari',
        'Akane Sawatari',
        'A former civilian Devil Hunter contracted with the Snake Devil.',
        14,
      ],
      [
        'katana-man',
        'Katana Man',
        'The grandson of the yakuza who employed Denji; listed as Samurai Sword on the official anime site.',
        15,
      ],
    ] as const
  ).map(([id, name, description, n]) => ({
    id,
    name,
    franchise: 'Chainsaw Man' as const,
    description,
    image: `https://chainsawman.dog/tvseries/assets/img/chara/chara_${n}_stand.png`,
  })),
  ...(
    [
      ['puck', 'Puck', 'A cat-like spirit accompanying Emilia.', 'c081.jpg'],
      ['felt', 'Felt', 'A streetwise thief from the royal capital’s slums.', 'c031.jpg'],
      ['reinhard', 'Reinhard', 'A red-haired royal knight known as the Sword Saint.', 'c041.jpg'],
      ['elsa', 'Elsa', 'A black-haired woman involved in the stolen-insignia incident.'],
      ['rom', 'Rom', 'An elderly giant who runs the loot house and cares for Felt.', 'c061.jpg'],
      ['kadomon', 'Kadomon', 'A scar-faced fruit merchant and family man in the royal capital.'],
    ] as const
  ).map(([id, name, description]) => ({ id, name, franchise: rezero, description })),
];
export const researchOnlyCharacters: GlobalCharacter[] = researchRows.map((row) => {
  const metadata = globalMetadata(row);
  if (!metadata.sources.length)
    metadata.sources =
      franchiseResearchSources[row.franchise as keyof typeof franchiseResearchSources] || [];
  if (!metadata.portrait.candidates.length && row.image) {
    metadata.portrait.candidates = [
      candidate(
        metadata.sources[0].id,
        row.image,
        'Cast-directory discovery only. Individual search, pixel inspection and redistribution permission are pending.',
      ),
    ];
    metadata.portrait.status = 'rights-pending';
  }
  return {
    ...row,
    ...metadata,
    description: row.description,
    implementation: { ...metadata.implementation, identity: 'reviewed' },
  };
});
