/** Main hub scope. This does not change any individual game's admission rules. */
export const requiredFranchises = [
  'Jujutsu Kaisen',
  'Death Note',
  'Naruto',
  'Dragon Ball',
  'Demon Slayer',
  'One Piece',
  'Chainsaw Man',
  'Re:Zero − Starting Life in Another World',
  'Solo Leveling',
] as const;
export type RequiredFranchise = (typeof requiredFranchises)[number];
export const additionalLegacyFranchises = [
  'Bleach',
  'One-Punch Man',
  'Hunter × Hunter',
  'Black Clover',
  'That Time I Got Reincarnated as a Slime',
] as const;
export type Franchise = RequiredFranchise | (typeof additionalLegacyFranchises)[number];
export const globalRosterTarget = {
  minPerFranchise: 5,
  maxPerFranchise: 10,
  minimum: requiredFranchises.length * 5,
  maximum: requiredFranchises.length * 10,
} as const;
