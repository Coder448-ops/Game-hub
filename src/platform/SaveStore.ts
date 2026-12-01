import { cloneBindings, validateBindings, type Bindings } from '../input/bindings';
import { rarityWeights, validDropWeights } from '../database/drops';
import type { Rarity } from '../database/schema';
import { characterById } from '../database/catalog';
export interface LocalSave {
  version: 2;
  favorites: string[];
  recent: string[];
  records: Record<string, { score: number; wins: number; matches: number; stage: number }>;
  settings: {
    volume: number;
    particles: boolean;
    bindings: Bindings;
    difficulty: string;
    dropWeights: Record<Rarity, number>;
    effects: boolean;
  };
  selection: [string, string];
}
const initial = (): LocalSave => ({
  version: 2,
  favorites: [],
  recent: [],
  records: {},
  settings: {
    volume: 35,
    particles: true,
    bindings: cloneBindings(),
    difficulty: 'Normal',
    dropWeights: { ...rarityWeights },
    effects: true,
  },
  selection: ['gojo', 'goku'],
});
const ids = (value: unknown): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (id): id is string =>
              typeof id === 'string' && ['anime-ball', 'anime-breakout'].includes(id),
          ),
        ),
      ]
    : [];
const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
export class SaveStore {
  data = initial();
  available = true;
  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem('nexus-rebuild-v2') || 'null');
      if (raw?.version !== 2) return;
      this.data.favorites = ids(raw.favorites);
      this.data.recent = ids(raw.recent);
      if (
        Array.isArray(raw.selection) &&
        raw.selection.length === 2 &&
        raw.selection.every(
          (id: unknown) => typeof id === 'string' && Object.hasOwn(characterById, id),
        ) &&
        raw.selection[0] !== raw.selection[1]
      )
        this.data.selection = raw.selection;
      const s = raw.settings;
      if (s && typeof s === 'object') {
        if (typeof s.volume === 'number' && Number.isFinite(s.volume))
          this.data.settings.volume = Math.max(0, Math.min(100, s.volume));
        if (validDropWeights(s.dropWeights)) this.data.settings.dropWeights = { ...s.dropWeights };
        if (typeof s.effects === 'boolean') this.data.settings.effects = s.effects;
        if (typeof s.particles === 'boolean') this.data.settings.particles = s.particles;
        if (['Easy', 'Normal', 'Hard', 'Expert'].includes(s.difficulty))
          this.data.settings.difficulty = s.difficulty;
        if (!validateBindings(s.bindings).length) this.data.settings.bindings = s.bindings;
      }
      for (const id of ['anime-ball', 'anime-breakout']) {
        const r = raw.records?.[id];
        if (r && typeof r === 'object')
          this.data.records[id] = {
            score: count(r.score),
            wins: count(r.wins),
            matches: count(r.matches),
            stage: count(r.stage),
          };
      }
    } catch {
      /* Corrupt JSON is recoverable; probe write availability when persisting. */
    }
  }
  persist() {
    try {
      localStorage.setItem('nexus-rebuild-v2', JSON.stringify(this.data));
      this.available = true;
    } catch {
      this.available = false;
    }
  }
  favorite(id: string) {
    this.data.favorites = this.data.favorites.includes(id)
      ? this.data.favorites.filter((x) => x !== id)
      : [...this.data.favorites, id];
    this.persist();
  }
  play(id: string) {
    this.data.recent = [id, ...this.data.recent.filter((x) => x !== id)].slice(0, 15);
    this.persist();
  }
  result(id: string, score: number, won: boolean, stage = 1) {
    const old = this.data.records[id] || { score: 0, wins: 0, matches: 0, stage: 0 };
    this.data.records[id] = {
      score: Math.max(old.score, score),
      wins: old.wins + +won,
      matches: old.matches + 1,
      stage: Math.max(old.stage, stage),
    };
    this.persist();
  }
}
export const saves = new SaveStore();
