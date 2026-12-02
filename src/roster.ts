export const balls = [
  {
    id: 'gojo',
    name: 'Gojo',
    series: 'Jujutsu Kaisen',
    color: '#a6a0f5',
    image: './balls/gojo.svg',
  },
  { id: 'goku', name: 'Goku', series: 'Dragon Ball', color: '#efa866', image: './balls/goku.svg' },
  { id: 'naruto', name: 'Naruto', series: 'Naruto', color: '#eec45f', image: './balls/naruto.svg' },
  { id: 'luffy', name: 'Luffy', series: 'One Piece', color: '#ec8d8a', image: './balls/luffy.svg' },
] as const;
export type BallSkin = (typeof balls)[number];
// These are visual skins, not powers or unequal combat stats.
export interface Preferences {
  picks: [string, string];
  angles: [number, number];
  sound: boolean;
  trails: boolean;
}
export const defaults = (): Preferences => ({
  picks: ['gojo', 'goku'],
  angles: [25, 205],
  sound: false,
  trails: true,
});
export function loadPreferences(): Preferences {
  const result = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem('anime-ball-physics-v1') ?? 'null');
    if (
      raw &&
      Array.isArray(raw.picks) &&
      raw.picks.length === 2 &&
      raw.picks.every((id: unknown) => balls.some((b) => b.id === id)) &&
      raw.picks[0] !== raw.picks[1]
    )
      result.picks = raw.picks;
    if (
      Array.isArray(raw?.angles) &&
      raw.angles.length === 2 &&
      raw.angles.every(
        (a: unknown) => typeof a === 'number' && Number.isFinite(a) && a >= 0 && a <= 359,
      )
    )
      result.angles = raw.angles;
    if (typeof raw?.sound === 'boolean') result.sound = raw.sound;
    if (typeof raw?.trails === 'boolean') result.trails = raw.trails;
  } catch {
    /* Storage is optional. */
  }
  return result;
}
export function savePreferences(prefs: Preferences) {
  try {
    localStorage.setItem('anime-ball-physics-v1', JSON.stringify(prefs));
  } catch {
    /* Play without persistent preferences. */
  }
}
