import type { GlobalCharacter, CanonAbility } from './profileSchema';
import { rezeroRoster } from './rezeroRoster';

type Profile = Omit<GlobalCharacter, 'id' | 'name' | 'identityKey' | 'franchise' | 'portrait'>;
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const descriptions: Record<string, string> = {
  subaru:
    'Natsuki Subaru is transported from Japan to Lugunica. Return by Death sends his memories back to a checkpoint after death; it is not a freely activated healing spell. This kit uses early-series Shamak, before his Gate is broken.',
  emilia:
    'A silver-haired half-elf and royal-selection candidate, not Satella. Her ice-producing magic is associated with the fire attribute. This kit uses her post-Sanctuary ice weaponry; it does not assume an active Puck contract.',
  rem: 'Ram’s younger twin, an oni maid serving Roswaal. This pre-Gluttony kit uses her chain morningstar and water-attribute healing, not the powers of her older sister.',
  ram: 'Rem’s older twin and a wind-magic specialist. Her horn was severed, restricting her sustainable power. This kit does not grant a freely regenerated horn or unlimited full-strength oni transformation.',
  beatrice:
    'An artificial Great Spirit created by Echidna and the former keeper of the Forbidden Library. A master of Yin magic, distinct from Emilia’s ice magic. Mana costs are arcade balance, not a claim that she absorbs ambient mana.',
};
export const rezeroProfiles: Record<string, Profile> = Object.fromEntries(
  rezeroRoster.map((row) => {
    const sourceId = `${row.id}-kit-review`;
    const abilities: CanonAbility[] = row.moves.map(([name, , , , , , description]) => ({
      id: `${row.id}:canon:${slug(name)}`,
      owner: row.id,
      name,
      canonEffect: description.split('Arcade:')[0].trim(),
      conditions:
        row.id === 'subaru'
          ? 'Before the collapse of Subaru’s Gate. Shamak disrupts perception; it does not stop physical time.'
          : row.id === 'ram'
            ? 'Horn-severed Ram: sustainable output is limited and overexertion has a physical cost.'
            : row.id === 'beatrice'
              ? 'Requires mana reserves. Beatrice cannot refill herself by absorbing atmospheric mana. No Al Shamak or unbounded dimensional banishment is equipped.'
              : row.id === 'rem'
                ? 'Pre-Gluttony Rem, with her morningstar and water magic. Healing is not resurrection.'
                : 'Post-Sanctuary Emilia. Ice weapons require mana; a barrier is not absolute against stronger magic.',
      continuity:
        row.id === 'subaru'
          ? 'Early series, before the Gate collapse.'
          : 'Main-series continuity scoped in the profile; no IF-exclusive or game-only spells.',
      sourceIds: [sourceId],
      gameAbilityIds: [`${row.id}:${slug(name)}`],
      verification: 'reviewed',
    }));
    if (row.id === 'subaru')
      abilities.push({
        id: 'subaru:canon:return-by-death',
        owner: 'subaru',
        name: 'Return by Death',
        canonEffect:
          'After death, Subaru’s memories return to a checkpoint he cannot freely choose, while the world reverts.',
        conditions:
          'Death-triggered; not a manual rewind, heal or command to set a checkpoint. The once-per-stage game cap is noncanonical balance.',
        continuity: 'Main-series death loop concept.',
        sourceIds: [sourceId],
        gameAbilityIds: [],
        verification: 'reviewed',
      });
    return [
      row.id,
      {
        aliases: row.id === 'subaru' ? ['Subaru Natsuki'] : [],
        description: descriptions[row.id],
        continuity:
          row.id === 'subaru'
            ? 'Early-series Subaru before his Gate breaks. Return by Death uses a fixed stage-start arcade save point.'
            : 'Main-series ' +
              (row.id === 'rem'
                ? 'pre-Gluttony Rem.'
                : row.id === 'emilia'
                  ? 'post-Sanctuary Emilia.'
                  : row.id === 'ram'
                    ? 'horn-severed Ram.'
                    : 'Beatrice with limited stored mana; no infinite ambient regeneration is claimed.'),
        sources: [
          {
            id: 'rezero-official',
            url: 'https://re-zero.com/character/',
            title: 'Official Re:Zero character directory',
            kind: 'official',
            accessedOn: '2026-12-01',
            notes: 'Identity directory; not portrait redistribution permission.',
          },
          {
            id: sourceId,
            url: row.source!,
            title: `${row.name} profile and ability sections`,
            kind: 'community',
            accessedOn: '2026-12-01',
            notes:
              'Retrieved profile and relevant ability sections, excluding IF/game-only powers.',
          },
        ],
        canonAbilities: abilities,
        implementation: {
          status: 'legacy-prototype',
          identity: 'reviewed',
          abilities: 'reviewed',
          notes:
            'Playable authored Breakout subset. Local cleared portraits and autonomous sphere kit admission are still pending; not a completed global profile.',
        },
      } satisfies Profile,
    ];
  }),
);
