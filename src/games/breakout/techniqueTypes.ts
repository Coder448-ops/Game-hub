/** Serializable authored mechanics; no timers, DOM handles or network state. */
export interface Remnant {
  id: number;
  x: number;
  y: number;
  life: number;
}
export interface BloodSupply {
  x: number;
  y: number;
  amount: number;
  life: number;
}
export interface TechniqueShot {
  id: number;
  ability: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  radius: number;
  damage: number;
  life: number;
  windup: number;
  vx: number;
  vy: number;
  burst: number;
  returning?: boolean;
  hitIds?: number[];
  fragment?: boolean;
}
export interface FlowSequence {
  ability: string;
  x: number;
  y: number;
  step: number;
  timer: number;
  hit: number[];
}

export interface ProjectileShield {
  ability: string;
  x: number;
  y: number;
  width: number;
  life: number;
  hits: number;
  ballId?: number;
}
export interface StageLoop {
  curseCharges: number;
  seed: number;
  nextId: number;
  score: number;
  time: number;
  lives: number;
  bloodReserve: number;
  destroyed: number;
  broken: number;
  bestCombo: number;
  energy: number;
  cooldowns: number[];
  statuses: Record<string, number>;
  paddleX: number;
}
