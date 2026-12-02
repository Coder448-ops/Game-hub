import type { GlobalCharacter } from './profileSchema';
import { chainsawRoster } from './chainsawRoster';
type Profile = Omit<GlobalCharacter, 'id' | 'name' | 'identityKey' | 'franchise' | 'portrait'>;
const descriptions: Record<string, string> = {
  power:
    'Power is the Blood Fiend working in Public Safety’s Special Division 4. Her early-series blood weapons use her own blood; Full Devil feats and Denji’s powers are not assigned to this kit.',
  'aki-hayakawa':
    'A human Public Safety Devil Hunter, distinct from his later Gun Fiend state. This kit scopes him after the Future Devil contract; it does not also restore the lost Fox contract. The costly Curse contract is represented with finite arcade uses.',
  himeno:
    'A human Public Safety Devil Hunter and Aki’s partner. Her permanently sacrificed right eye pays for control of Ghost’s right arm. Her whole-body sacrifice and full Ghost manifestation are not a free summon in this kit.',
  kishibe:
    'A veteran human Devil Hunter and captain of Special Division 4, skilled at knives and unarmed combat. He has Claw, Knife and Needle Devil contracts, but their unknown effects and prices are not invented as attacks.',
};
export const chainsawProfiles: Record<string, Profile> = Object.fromEntries(
  chainsawRoster.map((row) => {
    const sourceId = `${row.id}-kit-review`;
    const key = (name: string) =>
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    return [
      row.id,
      {
        aliases: [],
        description: descriptions[row.id],
        continuity:
          row.id === 'aki-hayakawa'
            ? 'Human Aki after obtaining Future’s contract; no Gun Fiend or returned Fox powers.'
            : 'Public Safety Saga, early-series ' +
              (row.id === 'power' ? 'Fiend form.' : 'human identity.'),
        sources: [
          {
            id: 'csm-official',
            url: 'https://chainsawman.dog/tvseries/character/',
            title: 'Official TV-series cast',
            kind: 'official',
            accessedOn: '2026-12-01',
            notes: 'Identity directory, not portrait redistribution permission.',
          },
          {
            id: sourceId,
            url: row.source!,
            title: `${row.name}: identity and ability sections`,
            kind: 'community',
            accessedOn: '2026-12-01',
            notes:
              'Retrieved the specific ability sections. Modern late-manga alterations are outside these early-series kits.',
          },
        ],
        canonAbilities: row.moves.map(([name, , , , , , description]) => ({
          id: `${row.id}:canon:${key(name)}`,
          owner: row.id,
          name,
          canonEffect: description.split('Arcade:')[0].trim(),
          conditions:
            row.id === 'power'
              ? 'Blood weapon formation requires her own blood. No unlimited remote manipulation of arbitrary victims.'
              : row.id === 'aki-hayakawa'
                ? 'Curse requires three nail strikes on the same target and costs lifespan; Future’s contract houses the Devil in his right eye. No simultaneous Fox/Gun Fiend kit.'
                : row.id === 'himeno'
                  ? 'The right eye is permanently sacrificed. Summoning the whole Ghost would cost her whole body, not ordinary mana.'
                  : 'Demonstrated physical skill. No undocumented supernatural effects or payment for his Devil contracts are assumed.',
          continuity: 'Early Public Safety Saga identity as scoped in the profile.',
          sourceIds: [sourceId],
          gameAbilityIds: [`${row.id}:${key(name)}`],
          verification: 'reviewed' as const,
        })),
        implementation: {
          status: 'legacy-prototype',
          identity: 'reviewed',
          abilities: 'reviewed',
          notes:
            'Playable source-backed Breakout subset. Suitable cleared local portraits and autonomous sphere admission remain unfinished.',
        },
      } satisfies Profile,
    ];
  }),
);
