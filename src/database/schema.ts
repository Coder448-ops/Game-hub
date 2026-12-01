import type { Franchise } from './franchises';
import type { GlobalCharacter } from './profileSchema';
export type { Franchise } from './franchises';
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
/** Game-ready legacy adapter; global research-only records do not fabricate combat stats. */
export interface Character extends GlobalCharacter {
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
