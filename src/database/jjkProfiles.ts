import type { CanonAbility, GlobalCharacter, SourceReference } from './profileSchema';
import { pendingPortrait } from './profileSchema';

// First franchise content pass, 2026-12-01. These are the existing playable identities,
// not newly completed admissions. All image clearance remains blocked.
const official: SourceReference = {
  id: 'jjk-anime-s1',
  url: 'https://jujutsukaisen.jp/character/index_1st.php',
  title: 'Official anime season-one character directory',
  kind: 'official',
  accessedOn: '2026-12-01',
  notes: 'Identity and source-labeled illustrations; not an image redistribution license.',
};
const past: SourceReference = {
  ...official,
  id: 'jjk-hidden-inventory',
  url: 'https://jujutsukaisen.jp/character/category6.php',
  title: 'Official Hidden Inventory character directory',
};
const film: SourceReference = {
  ...official,
  id: 'jjk-zero',
  url: 'https://jujutsukaisen-movie.jp/character/',
  title: 'Official Jujutsu Kaisen 0 character directory',
};
const wiki = (id: string, page: string, notes: string): SourceReference => ({
  id,
  url: `https://jujutsu-kaisen.fandom.com/wiki/${page}`,
  title: page.replaceAll('_', ' '),
  kind: 'community',
  accessedOn: '2026-12-01',
  notes,
});
const kit = (
  owner: string,
  slot: string,
  name: string,
  canonEffect: string,
  conditions: string,
  sourceIds: string[],
  continuity: string,
): CanonAbility => ({
  id: `${owner}:canon:${slot}`,
  owner,
  name,
  canonEffect,
  conditions,
  sourceIds,
  continuity,
  verification: 'reviewed',
  gameAbilityIds: [`${owner}:${slot}`],
});
type Profile = Pick<
  GlobalCharacter,
  | 'description'
  | 'aliases'
  | 'continuity'
  | 'sources'
  | 'canonAbilities'
  | 'portrait'
  | 'implementation'
>;
function profile(
  description: string,
  aliases: string[],
  continuity: string,
  sources: SourceReference[],
  query: string,
  imageUrl: string,
  canonAbilities: CanonAbility[],
  legacyArtPath: string | null = null,
): Profile {
  const portrait = pendingPortrait(legacyArtPath);
  portrait.status = 'rights-pending';
  portrait.search = { query, searchedOn: '2026-12-01' };
  portrait.candidates = [
    {
      sourceId: sources[0].id,
      imageUrl,
      identity: 'source-labeled',
      quality: 'not-inspected',
      rights: 'unresolved',
      notes:
        'Actual source-labeled official image located. No permission for bundling in this publicly distributed game was established. Not downloaded, quality not certified, not a completed portrait. See docs/JJK-CONTENT-PASS.md.',
    },
  ];
  return {
    description,
    aliases,
    continuity,
    sources,
    portrait,
    canonAbilities,
    implementation: {
      status: 'legacy-prototype',
      identity: 'reviewed',
      abilities: 'pending',
      notes:
        'Selected equipped-kit ownership/effects researched against the listed sources and story period. Full kit and adaptation review is still pending; this is not an exhaustive list of every canon feat. Existing game adapter only. No new game admission. Still incomplete: portrait pixels/identity inspection, local asset, documented redistribution permission and offline portrait verification. This is not a completed global profile.',
    },
  };
}
const adult =
  'Adult Gojo, anime season one / before Shibuya sealing; no later manga body-transfer abilities.';
const shibuya =
  'Sukuna in Yuji’s body through Shibuya; no Megumi-vessel Ten Shadows or later world-cutting slash.';
const yujiArc = 'Yuji through Shibuya; no late-manga Shrine, Blood Manipulation or unnamed domain.';
const megumiArc =
  'Megumi at the end of anime season one; Divine Dog: Totality, Nue and incomplete domain. No tamed Mahoraga.';
const yutaArc =
  'Jujutsu Kaisen 0, Night Parade before Rika Orimoto is released; no later five-minute Rika storage or later copied arsenal.';
const tojiArc =
  'Toji in Hidden Inventory while carrying his original cursed tools; not the Shibuya séance loadout.';
const mahitoArc =
  'Mahito through Shibuya; only the selected Idle Transfiguration extensions/domain, not Kenjaku’s later use.';

export const jjkProfiles: Record<string, Profile> = {
  gojo: profile(
    'Satoru Gojo is a special-grade sorcerer and Tokyo Jujutsu High teacher. He uses the inherited Limitless technique with the Six Eyes. Blue attracts, Red repels, Purple combines them into a destructive attack, and Unlimited Void overwhelms perception. This profile is the adult teacher, not an extra “awakened” identity.',
    ['Gojo Satoru'],
    adult,
    [
      official,
      wiki(
        'jjk-limitless',
        'Limitless',
        'Inspected introduction, Infinity, Blue, Red and Purple sections (chunks 0–2).',
      ),
      wiki(
        'jjk-void',
        'Unlimited_Void',
        'Description and initial usage inspected; user and people touching him are exempt from the information overload.',
      ),
    ],
    'Satoru Gojo official character Limitless Blue Red Purple Infinity official image',
    'https://jujutsukaisen.jp/images/chara_thumb4.png',
    [
      kit(
        'gojo',
        'blue',
        'Cursed Technique Lapse: Blue',
        'Creates attraction by converging space.',
        'Requires controlled cursed energy; this is attraction, not fire or a generic damage beam.',
        ['jjk-limitless'],
        adult,
      ),
      kit(
        'gojo',
        'red',
        'Cursed Technique Reversal: Red',
        'Uses positive energy through Limitless to produce repulsion.',
        'Requires technique reversal; the outward force is not Blue’s effect.',
        ['jjk-limitless'],
        adult,
      ),
      kit(
        'gojo',
        'hollow-purple',
        'Hollow Technique: Purple',
        'Combines Blue and Red into an exceptionally destructive imaginary-mass attack.',
        'Not certified as unconditional existence erasure; destructive output and arcade piercing are distinct.',
        ['jjk-limitless'],
        adult,
      ),
      kit(
        'gojo',
        'infinity',
        'Infinity',
        'Neutral Limitless slows approaching threats so they do not reach Gojo.',
        'Not blanket immunity: domains, amplification and technique-nullifying tools can counter it.',
        ['jjk-limitless'],
        adult,
      ),
      kit(
        'gojo',
        'unlimited-void',
        'Unlimited Void',
        'Domain floods a target with information and immobilizes it.',
        'Gojo and people touching him are exempt. A brief boss freeze is an arcade analogy, not a canon brick effect.',
        ['jjk-void'],
        adult,
      ),
    ],
    './assets/gojo-portrait.png',
  ),
  sukuna: profile(
    'Ryomen Sukuna is the ancient sorcerer known as the King of Curses, incarnated here in Yuji Itadori. His Shrine provides slashes and conditional flame; Malevolent Shrine manifests an open domain. Yuji is a different identity and does not own this early-story loadout.',
    ['Sukuna', 'Ryomen Sukuna (Yuji vessel)'],
    shibuya,
    [
      official,
      wiki(
        'jjk-shrine',
        'Shrine',
        'Introduction/Dismantle and Divine Flame/domain discussion inspected; explanatory later-manga conditions are not new Shibuya abilities.',
      ),
      wiki('jjk-malevolent', 'Malevolent_Shrine', 'Open-domain description inspected.'),
    ],
    'Ryomen Sukuna official character Shrine Cleave Dismantle Furnace portrait',
    'https://jujutsukaisen.jp/images/chara_thumb5.png',
    [
      kit(
        'sukuna',
        'dismantle',
        'Dismantle',
        'Launches slashes that can cut targets at range.',
        'Not the later expanded-target world-cutting version. Output and defenses matter.',
        ['jjk-shrine'],
        shibuya,
      ),
      kit(
        'sukuna',
        'cleave',
        'Cleave',
        'Adjusts cutting strength to the target’s toughness and cursed energy.',
        'Outside the domain this is a contact application; a bonus against high health is only an arcade approximation.',
        ['jjk-shrine'],
        shibuya,
      ),
      kit(
        'sukuna',
        'divine-flame-furnace',
        'Divine Flame / Furnace',
        'After the slashing preparation, unleashes flame, shown as an arrow against Jogo and Mahoraga.',
        'The source describes preparation with Dismantle and Cleave, not a universal requirement to land both as hits. Domain-wide detonation has additional conditions.',
        ['jjk-shrine'],
        shibuya,
      ),
      kit(
        'sukuna',
        'malevolent-shrine',
        'Malevolent Shrine',
        'Open domain repeatedly applies Cleave and Dismantle within its effective range.',
        'Open escape route; not an infinite-range closed prison. Game radius and damage are balance choices.',
        ['jjk-malevolent'],
        shibuya,
      ),
    ],
  ),
  yuji: profile(
    'Yuji Itadori is a Tokyo Jujutsu High first-year who contains Sukuna while retaining his own identity. In this story period he fights with exceptional physical ability and cursed-energy reinforcement, using Divergent Fist and experiencing Black Flash. He is not given Sukuna’s personal kit.',
    ['Itadori Yuji'],
    yujiArc,
    [
      official,
      wiki('jjk-yuji', 'Yuji_Itadori', 'Identity introduction inspected.'),
      wiki('jjk-divergent', 'Divergent_Fist', 'Description and two-impact mechanism inspected.'),
      wiki(
        'jjk-black-flash',
        'Black_Flash',
        'Description inspected: precision phenomenon; no sorcerer can guarantee it at will.',
      ),
    ],
    'Yuji Itadori official character Divergent Fist Black Flash Shrine portrait',
    'https://jujutsukaisen.jp/images/chara_thumb1.png',
    [
      kit(
        'yuji',
        'divergent-fist',
        'Divergent Fist',
        'A physical punch followed by a delayed cursed-energy impact: two impacts from one strike.',
        'Requires contact and delayed cursed-energy timing; not simply one larger generic punch.',
        ['jjk-divergent'],
        yujiArc,
      ),
      kit(
        'yuji',
        'black-flash',
        'Black Flash',
        'Exceptionally precise cursed-energy timing produces a black flash and amplified physical impact.',
        'Not an innate technique or guaranteed at-will cast. A game timing window is explicitly an adaptation, not the literal canon trigger.',
        ['jjk-black-flash'],
        yujiArc,
      ),
    ],
  ),
  megumi: profile(
    'Megumi Fushiguro is a grade-two first-year sorcerer descended from the Zenin family. His Ten Shadows uses shadows as a medium for shikigami. This end-of-season-one loadout uses Divine Dog: Totality after the white dog’s destruction, Nue and an incomplete Chimera Shadow Garden; it does not resurrect the destroyed dog or grant mastered Mahoraga.',
    ['Fushiguro Megumi'],
    megumiArc,
    [
      official,
      wiki(
        'jjk-ten-shadows',
        'Ten_Shadows_Technique',
        'Description and subjugation rules inspected; not every shikigami wielded by later Sukuna belongs to Megumi’s mastered kit.',
      ),
      wiki('jjk-megumi-coverage', 'Megumi_Fushiguro', 'Identity introduction inspected.'),
      {
        id: 'jjk-megumi-oricon',
        url: 'https://us.oricon-group.com/news/2870/',
        title: 'ORICON Megumi Fushiguro character guide',
        kind: 'community',
        accessedOn: '2026-12-01',
        notes:
          'Editorial guide inspected for Divine Dog: Totality and electrical Nue; not primary manga and not an art license.',
      },
      wiki(
        'jjk-garden',
        'Chimera_Shadow_Garden',
        'Description/first usage inspected: incomplete barrier and no sure-hit.',
      ),
    ],
    'Megumi Fushiguro official character Ten Shadows technique Divine Dogs Nue portrait',
    'https://jujutsukaisen.jp/images/chara_thumb2.png',
    [
      kit(
        'megumi',
        'divine-dogs',
        'Divine Dog: Totality',
        'The surviving black Divine Dog inherits power after the white dog is destroyed.',
        'Not two restored original dogs. Shikigami destruction is not cosmetic; no resurrection of the white dog.',
        ['jjk-megumi-oricon', 'jjk-ten-shadows'],
        megumiArc,
      ),
      kit(
        'megumi',
        'nue',
        'Nue',
        'An avian shikigami capable of electrical attacks and aerial support.',
        'A lightning chain across bricks is an arcade effect, not proof of unlimited chain lightning.',
        ['jjk-megumi-oricon'],
        megumiArc,
      ),
      kit(
        'megumi',
        'chimera-shadow-garden',
        'Chimera Shadow Garden',
        'Floods the area with shadows and enhances shikigami manifestation and shadow manipulation.',
        'Incomplete domain: no completed barrier or guaranteed-hit effect in this story period.',
        ['jjk-garden'],
        megumiArc,
      ),
    ],
  ),
  yuta: profile(
    'Yuta Okkotsu is the protagonist of Jujutsu Kaisen 0 and a special-grade student haunted by his childhood friend Rika Orimoto. He learns to fight with her, reproduces Toge’s Cursed Speech and demonstrates reverse cursed technique. This is the Night Parade loadout before Orimoto’s release, not the later external-storage “Rika” or a Gojo-body variant.',
    ['Okkotsu Yuta'],
    yutaArc,
    [
      film,
      wiki(
        'jjk-yuta',
        'Yuta_Okkotsu',
        'Overview and JJK 0 battle/curse release discussion inspected (chunks 3–4); later body transfer is excluded.',
      ),
    ],
    'Yuta Okkotsu official character Rika Copy cursed speech portrait',
    'https://jujutsukaisen-movie.jp/assets/img/character/yuta_thumb.jpg',
    [
      kit(
        'yuta',
        'rika',
        'Rika Orimoto (bound spirit)',
        'Rika manifests as the powerful cursed spirit bound to Yuta and fights alongside him.',
        'JJK 0 before release. Do not apply the later five-minute storage mechanic retroactively or count Rika as a Yuta form.',
        ['jjk-yuta'],
        yutaArc,
      ),
      kit(
        'yuta',
        'cursed-speech',
        'Copied Cursed Speech',
        'Yuta reproduces Toge Inumaki’s command-bearing Cursed Speech using a marked megaphone.',
        'A demonstrated copied technique, not permission to use any unknown technique; it is not originally Yuta’s inherited family technique.',
        ['jjk-yuta'],
        yutaArc,
      ),
      kit(
        'yuta',
        'reverse-cursed-technique',
        'Reverse Cursed Technique',
        'Produces positive energy to heal injuries, including other people.',
        'Not resurrection on demand or a cure-all for soul transfiguration. Extra Breakout lives are an arcade abstraction.',
        ['jjk-yuta'],
        yutaArc,
      ),
    ],
  ),
  toji: profile(
    'Toji Fushiguro, born Toji Zenin, is Megumi’s father and the assassin called the Sorcerer Killer. His Heavenly Restriction leaves him with zero cursed energy and exceptional physical abilities. He fights using equipment stored in an inventory curse; the tools’ effects are not his own innate cursed techniques. The game’s energy meter is an arcade action budget, not Toji’s cursed energy.',
    ['Toji Zenin', 'Fushiguro Toji'],
    tojiArc,
    [
      past,
      wiki(
        'jjk-toji',
        'Toji_Fushiguro',
        'Identity, zero cursed energy/Heavenly Restriction and equipment sections inspected (chunks 0, 4–5).',
      ),
    ],
    'Toji Fushiguro official character Heavenly Restriction inventory cursed spirit portrait',
    'https://jujutsukaisen.jp/images/chara_category6/chara_detail12_2nd.png',
    [
      kit(
        'toji',
        'split-soul-katana',
        'Split Soul Katana',
        'A cursed tool that cuts the soul, bypassing physical toughness.',
        'Equipment-dependent. Not a personal cursed-energy slash or unconditional erasure.',
        ['jjk-toji'],
        tojiArc,
      ),
      kit(
        'toji',
        'inverted-spear-of-heaven',
        'Inverted Spear of Heaven',
        'Cursed tool forcibly nullifies a cursed technique on contact, including Infinity.',
        'Requires tool contact. It does not erase arbitrary matter or every supernatural phenomenon.',
        ['jjk-toji'],
        tojiArc,
      ),
      kit(
        'toji',
        'chain-of-a-thousand-miles',
        'Chain of a Thousand Miles',
        'A cursed chain keeps extending while its back end remains unseen; Toji hides that end in the inventory curse.',
        'Requires concealment of the rear end; not an unrestricted infinite-range personal power.',
        ['jjk-toji'],
        tojiArc,
      ),
      {
        id: 'toji:canon:heavenly-restriction',
        owner: 'toji',
        name: 'Heavenly Restriction',
        canonEffect:
          'Zero cursed energy in exchange for exceptional physical capabilities and senses.',
        conditions: 'Innate restriction, not a spell, energy beam or toggleable transformation.',
        continuity: tojiArc,
        sourceIds: ['jjk-toji'],
        verification: 'reviewed',
        gameAbilityIds: [],
      },
    ],
  ),
  mahito: profile(
    'Mahito is a human-shaped special-grade cursed spirit who alters souls with Idle Transfiguration, changing bodies as a result. He combines transfigured souls for Soul Multiplicity and its Body Repel extension. His domain removes the ordinary touch requirement. Soul reshaping is not life-steal, and this loadout is Mahito rather than Kenjaku using an extracted technique.',
    [],
    mahitoArc,
    [
      official,
      wiki(
        'jjk-idle',
        'Idle_Transfiguration',
        'Description and touch/self-transfiguration mechanism inspected.',
      ),
      wiki(
        'jjk-soul',
        'Soul_Multiplicity',
        'Description, rejection reaction and Shibuya Body Repel usage inspected.',
      ),
      wiki(
        'jjk-body',
        'Body_Repel',
        'Description/usage inspected; not a generic explosive projectile.',
      ),
      wiki(
        'jjk-self',
        'Self-Embodiment_of_Perfection',
        'Domain description and contact exemption/backfire discussion inspected.',
      ),
      wiki('jjk-mahito', 'Mahito', 'Identity and domain summary inspected.'),
    ],
    'Mahito official character Idle Transfiguration Self Embodiment of Perfection portrait',
    'https://jujutsukaisen.jp/images/chara_detail22.png',
    [
      kit(
        'mahito',
        'idle-transfiguration',
        'Idle Transfiguration',
        'Reshapes his own soul or a touched person’s soul, changing the corresponding body.',
        'Touch normally required for others; not vampiric health transfer. Soul defenses and Sukuna’s presence matter.',
        ['jjk-idle'],
        mahitoArc,
      ),
      kit(
        'mahito',
        'soul-multiplicity',
        'Soul Multiplicity / Body Repel extension',
        'Combines souls; their rejection can be amplified into the massed transfigured attack called Body Repel.',
        'Requires transfigured souls and preparation. The existing soul-multiplicity identifier is retained for save compatibility; the directed game strike is an adaptation, not a canon bomb.',
        ['jjk-soul', 'jjk-body'],
        mahitoArc,
      ),
      kit(
        'mahito',
        'self-embodiment-of-perfection',
        'Self-Embodiment of Perfection',
        'Domain applies Idle Transfiguration to targets without ordinary physical contact.',
        'Not generic life-steal or guaranteed victory against all souls/domain defenses.',
        ['jjk-mahito', 'jjk-self'],
        mahitoArc,
      ),
    ],
  ),
};
