export interface BallSkin {
  id: string;
  name: string;
  title: string;
  color: string;
  image: string;
  radius: number;
  density: number;
  restitution: number;
  friction: number;
}
export const balls: readonly BallSkin[] = [
  {
    id: 'violet',
    name: 'Violet Oracle',
    title: 'SIGIL / ARCANE CERAMIC',
    color: '#af86ff',
    image: './balls/violet.svg',
    radius: 34,
    density: 1.2,
    restitution: 0.93,
    friction: 0.07,
  },
  {
    id: 'ember',
    name: 'Ember Runner',
    title: 'NINJA / WOVEN RESIN',
    color: '#ffad66',
    image: './balls/ember.svg',
    radius: 30,
    density: 0.85,
    restitution: 0.89,
    friction: 0.12,
  },
  {
    id: 'jade',
    name: 'Jade Ronin',
    title: 'RONIN / LACQUERED JADE',
    color: '#5fe6c8',
    image: './balls/jade.svg',
    radius: 38,
    density: 1.6,
    restitution: 0.83,
    friction: 0.16,
  },
  {
    id: 'solar',
    name: 'Solar Wyrm',
    title: 'DRAGON / GOLD ALLOY',
    color: '#f7d675',
    image: './balls/solar.svg',
    radius: 40,
    density: 2,
    restitution: 0.9,
    friction: 0.09,
  },
  {
    id: 'coral',
    name: 'Coral Voyager',
    title: 'PIRATE / CORAL GLASS',
    color: '#ff789b',
    image: './balls/coral.svg',
    radius: 32,
    density: 1,
    restitution: 0.96,
    friction: 0.06,
  },
  {
    id: 'shade',
    name: 'Midnight Echo',
    title: 'SHADOW / OBSIDIAN',
    color: '#80aaff',
    image: './balls/shade.svg',
    radius: 28,
    density: 2.3,
    restitution: 0.87,
    friction: 0.1,
  },
];
export const skinById = (id: string) => balls.find((b) => b.id === id) ?? balls[0];
export interface Preferences {
  muted: boolean;
  effectsVolume: number;
  uiVolume: number;
  trails: boolean;
  shake: boolean;
}
export const defaultPreferences = (): Preferences => ({
  muted: false,
  effectsVolume: 0.45,
  uiVolume: 0.3,
  trails: true,
  shake: true,
});
export function loadPreferences(): Preferences {
  const p = defaultPreferences();
  try {
    const v = JSON.parse(localStorage.getItem('anime-lab-settings-v2') ?? 'null');
    if (v) {
      for (const k of ['muted', 'trails', 'shake'] as const)
        if (typeof v[k] === 'boolean') p[k] = v[k];
      for (const k of ['effectsVolume', 'uiVolume'] as const)
        if (typeof v[k] === 'number' && Number.isFinite(v[k]))
          p[k] = Math.max(0, Math.min(1, v[k]));
    } else {
      // Preserve optional sound/trail choices from the preceding physics-only version.
      const previous = JSON.parse(localStorage.getItem('anime-ball-physics-v1') ?? 'null');
      if (typeof previous?.sound === 'boolean') p.muted = !previous.sound;
      if (typeof previous?.trails === 'boolean') p.trails = previous.trails;
    }
  } catch {}
  return p;
}
export function savePreferences(p: Preferences) {
  try {
    localStorage.setItem('anime-lab-settings-v2', JSON.stringify(p));
  } catch {}
}
