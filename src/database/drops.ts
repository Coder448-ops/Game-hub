import { abilities } from './catalog';
import type { Ability, Rarity } from './schema';
export const rarityWeights: Record<Rarity, number> = {
  Common: 44,
  Uncommon: 25,
  Rare: 16,
  Epic: 8.5,
  Legendary: 4.5,
  Mythic: 1.7,
  Secret: 0.3,
};
export const rarityColors: Record<Rarity, string> = {
  Common: '#adbdcf',
  Uncommon: '#77dbaa',
  Rare: '#6db8ff',
  Epic: '#ba8bff',
  Legendary: '#f6ca75',
  Mythic: '#fa8dac',
  Secret: '#e5f7ff',
};
export function validDropWeights(value: unknown): value is Record<Rarity, number> {
  if (!value || typeof value !== 'object') return false;
  const weights = value as Record<Rarity, number>;
  return (
    Object.keys(rarityWeights).every(
      (r) =>
        typeof weights[r as Rarity] === 'number' &&
        Number.isFinite(weights[r as Rarity]) &&
        weights[r as Rarity] >= 0 &&
        weights[r as Rarity] <= 1000,
    ) && Object.keys(rarityWeights).some((r) => weights[r as Rarity] > 0)
  );
}
// Intentionally accepts no character argument. A selected identity cannot filter the pool.
export function rollGlobalDrop(
  random: () => number = Math.random,
  weights = rarityWeights,
): Ability {
  if (!validDropWeights(weights))
    throw Error('Drop weights must be finite, nonnegative, and include a positive tier');
  const tiers = Object.keys(rarityWeights) as Rarity[];
  const sum = tiers.reduce((s, r) => s + weights[r], 0);
  let n = random() * sum;
  let tier = tiers.at(-1)!;
  for (const r of tiers) {
    n -= weights[r];
    if (n < 0) {
      tier = r;
      break;
    }
  }
  const pool = abilities.filter((a) => a.rarity === tier);
  if (!pool.length) throw Error(`No abilities authored for ${tier}`);
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
