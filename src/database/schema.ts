export type Franchise =
  | 'Death Note'
  | 'Jujutsu Kaisen'
  | 'Dragon Ball'
  | 'Naruto'
  | 'One Piece'
  | 'Demon Slayer'
  | 'Bleach'
  | 'One-Punch Man'
  | 'Hunter × Hunter'
  | 'Black Clover'
  | 'That Time I Got Reincarnated as a Slime'
  | 'Solo Leveling'
  | 'Chainsaw Man';
export type Effect =
  | 'pull'
  | 'repel'
  | 'beam'
  | 'barrier'
  | 'stun'
  | 'slash'
  | 'melee'
  | 'flame'
  | 'domain'
  | 'teleport'
  | 'bomb'
  | 'instinct'
  | 'summon'
  | 'rush'
  | 'disc'
  | 'transform'
  | 'heal'
  | 'chain'
  | 'drain'
  | 'ice'
  | 'trap'
  | 'reflect'
  | 'erase'
  | 'burn';
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic' | 'Secret';
export interface Ability {
  id: string;
  owner: string;
  name: string;
  effect: Effect;
  color: string;
  damage: number;
  range: number;
  radius: number;
  cooldown: number;
  cost: number;
  windup: number;
  duration: number;
  knockback: number;
  rarity: Rarity;
  description: string;
  breakoutDescription: string;
  source: string;
  review: 'checked' | 'pending';
  requires?: string[];
}
export interface Appearance {
  hair: string;
  coat: string;
  skin: string;
  feature:
    | 'blindfold'
    | 'tattoos'
    | 'headband'
    | 'strawhat'
    | 'sword'
    | 'mask'
    | 'armor'
    | 'horns'
    | 'bald'
    | 'scar'
    | 'boar'
    | 'ears'
    | 'plain';
  accent: string;
}
export interface Character {
  id: string;
  name: string;
  franchise: Franchise;
  epithet: string;
  style: string;
  hp: number;
  speed: number;
  defense: number;
  energy: number;
  abilities: string[];
  appearance: Appearance;
  source: string;
  review: 'checked' | 'pending';
  art: 'original-fan-vector' | 'original-fan-sprite';
  passive: { name: string; description: string; paddleWidth: number; paddleSpeed: number };
}
