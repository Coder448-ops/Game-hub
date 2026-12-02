import type { GlobalCharacter, CanonAbility } from './profileSchema';
import { pendingPortrait } from './profileSchema';

type Profile = Omit<GlobalCharacter, 'id' | 'identityKey' | 'name' | 'franchise'>;
const facts = [
  {
    id: 'cha-hae-in',
    page: 'Cha_Hae-In',
    aliases: ['Cha Haein', 'Shizuku Kosaka'],
    description:
      'An S-Rank Korean hunter, swordswoman and vice-master of the Hunters Guild. Her sensitivity to mana smell is distinct from her sword techniques.',
    canon: [
      [
        'sword-dance',
        'Sword Dance',
        'Increases attack speed with dance-like movements.',
        'A sword technique, not water or a shadow summon.',
      ],
      [
        'sword-of-light',
        'Sword of Light',
        'Transforms her sword into light to increase cutting power.',
        'Requires her sword; not an unlimited long-range beam.',
      ],
    ],
  },
  {
    id: 'choi-jong-in',
    page: 'Choi_Jong-In',
    aliases: ['Shin Mogami'],
    description:
      'The S-Rank mage who leads the Hunters Guild. He specializes in shaping fire, including spears and a restraining flame net; he does not inherit Jinwoo’s Shadow Extraction.',
    canon: [
      [
        'flame-spear',
        'Flame Spear',
        'Creates multiple spears of fire and launches them.',
        'Main-series fire shaping; projectile count and damage are game balance.',
      ],
      [
        'flame-prison',
        'Flame Prison',
        'Creates a net of flames used for restraint and defense.',
        'Reported able to restrain B-Rank magic beasts; not absolute against stronger foes.',
      ],
    ],
  },
  {
    id: 'baek-yoonho',
    page: 'Baek_Yoonho',
    aliases: ['Taiga Shirakawa'],
    description:
      'The S-Rank leader of the White Tiger Guild. He can transform partially or fully into a white tiger-like humanoid and appraise power through Eyes of the Beast.',
    canon: [
      [
        'beast-transformation',
        'Beast Transformation',
        'Transforms parts or all of his body into a tiger-like humanoid, enhancing strength and speed.',
        'Transformation of Baek himself, not summoning an independent tiger.',
      ],
      [
        'eyes-of-the-beast',
        'Eyes of the Beast',
        'Enters an enlightened state that appraises power and enhances reflexes.',
        'Does not grant omniscience, mind control or automatic victory.',
      ],
    ],
  },
  {
    id: 'igris',
    page: 'Igris',
    aliases: ['Blood-Red Commander Igris'],
    description:
      'The armored swordsman extracted as a shadow by Jinwoo. His earlier commander identity and shadow form are one roster identity, not separate unlocks. He is not the Shadow Monarch.',
    canon: [
      [
        'swordsmanship',
        'Swordsmanship',
        'A highly experienced swordsman and close-quarters combatant.',
        'Descriptive skill label, not an invented named spell. No Demon King’s Longsword lightning is equipped.',
      ],
      [
        'ruler-s-hand',
        'Ruler’s Hand',
        'A lesser form of Ruler’s Authority that moves objects without contact.',
        'Limited telekinetic manipulation; does not confer extraction or Shadow Exchange.',
      ],
    ],
  },
] as const;
export const soloProfiles: Record<string, Profile> = Object.fromEntries(
  facts.map((f) => {
    const sourceId = `${f.id}-review`;
    const canonAbilities: CanonAbility[] = f.canon.map(([key, name, effect, conditions]) => ({
      id: `${f.id}:canon:${key}`,
      owner: f.id,
      name,
      canonEffect: effect,
      conditions,
      continuity:
        'Original Solo Leveling main series; hunter/shadow era, excluding Ragnarok and ARISE-only skills.',
      sourceIds: [sourceId],
      gameAbilityIds: [`${f.id}:${key}`],
      verification: 'reviewed',
    }));
    return [
      f.id,
      {
        aliases: [...f.aliases],
        description: f.description,
        continuity:
          'Original-series hunter era. Game durations/ranges and brick targets are explicit arcade adaptations.',
        sources: [
          {
            id: sourceId,
            url: `https://solo-leveling.fandom.com/wiki/${f.page}`,
            title: `${f.page.replaceAll('_', ' ')} identity and abilities`,
            kind: 'community',
            accessedOn: '2026-12-01',
            notes:
              'Profile and ability sections retrieved. Image ownership is not licensed by the article text license.',
          },
        ],
        portrait: pendingPortrait(),
        canonAbilities,
        implementation: {
          status: 'legacy-prototype',
          identity: 'reviewed',
          abilities: 'reviewed',
          notes:
            'Two owned source-backed moves implemented in Breakout. Sphere combat admission and suitable cleared portraits remain pending; not a completed profile.',
        },
      } satisfies Profile,
    ];
  }),
);
