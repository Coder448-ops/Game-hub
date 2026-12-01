import { abilityDatabase, characterById } from './catalog';

/** Admission gate, not the target roster. Add reviewed identity/art/kit rows here without engine edits. */
export interface BallIdentity {
  character: string;
  sphereArt: string;
  abilityIds: string[];
  adaptation: string;
}
export const ballRoster: BallIdentity[] = [
  {
    character: 'gojo',
    sphereArt: './assets/spheres/gojo.svg',
    abilityIds: [
      'gojo:blue',
      'gojo:red',
      'gojo:hollow-purple',
      'gojo:infinity',
      'gojo:unlimited-void',
    ],
    adaptation:
      'Blue applies attraction force; Red applies repulsive force. Purple is a charged line attack. Infinity blocks damage briefly. Unlimited Void interrupts decisions, never gravity or momentum. All ranges and timers are arcade rules.',
  },
  {
    character: 'goku',
    sphereArt: './assets/spheres/goku.svg',
    abilityIds: ['goku:kamehameha', 'goku:spirit-bomb', 'goku:ultra-instinct'],
    adaptation:
      'Kamehameha is a charged line attack. Spirit Bomb is a charged projectile. Ultra Instinct briefly avoids damage while the ball keeps its physical momentum. Instant Transmission is deliberately unequipped: this ruleset does not teleport bodies.',
  },
];
export const ballIdentityById = Object.fromEntries(ballRoster.map((r) => [r.character, r]));
export const ballCharacters = ballRoster.map((r) => characterById[r.character]);
export const ballMoves = (id: string) =>
  (ballIdentityById[id]?.abilityIds ?? []).map((key) => abilityDatabase[key]);
export const ballTarget = {
  minPerFranchise: 35,
  maxPerFranchise: 45,
  franchises: [
    'Jujutsu Kaisen',
    'Death Note',
    'Naruto',
    'Dragon Ball',
    'Demon Slayer',
    'One Piece',
  ],
} as const;
