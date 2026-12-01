import type { Ability } from '../database/schema';
export type Difficulty = 'Easy' | 'Normal' | 'Hard' | 'Expert';
export type CombatMode = 'bot' | 'local' | 'multibot' | 'spectate';
export interface MatchConfig {
  characters: [string, string];
  mode: CombatMode;
  difficulty: Difficulty;
  bots: number;
  seed?: number;
}
export interface Fighter {
  id: number;
  character: string;
  name: string;
  team: number;
  player: number | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  energy: number;
  cooldowns: number[];
  statuses: Record<string, number>;
  marks: Record<string, number>;
  facing: number;
  casting: number;
  lastAbility: string;
  lastHit: number;
  damageBoost: number;
  speedBoost: number;
  dead: boolean;
}
export interface Shot {
  id: number;
  owner: number;
  team: number;
  ability: string;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  pierce: boolean;
  hit: number[];
}
export interface Field {
  id: number;
  owner: number;
  team: number;
  ability: string;
  x: number;
  y: number;
  radius: number;
  life: number;
  tick: number;
  definition: Ability;
}
export interface Cast {
  actor: number;
  ability: string;
  remaining: number;
  x: number;
  y: number;
  angle: number;
}
export interface Visual {
  id: number;
  kind: string;
  x: number;
  y: number;
  endX?: number;
  endY?: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  text?: string;
}
export interface Summon {
  id: number;
  owner: number;
  team: number;
  character: string;
  x: number;
  y: number;
  hp: number;
  life: number;
  cooldown: number;
  damage: number;
}
export interface CombatEvent {
  type: 'cast' | 'hit' | 'rejected' | 'end' | 'return';
  actor?: number;
  ability?: Ability;
  amount?: number;
  reason?: string;
}
