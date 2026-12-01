export interface Game {
  id: 'anime-ball' | 'anime-breakout';
  name: string;
  genre: string;
  tag: string;
  description: string;
  image: string;
  color: string;
  modes: string[];
}
// Only accepted vertical slices are launchable. Planned titles are not fake game cards.
export const games: Game[] = [
  {
    id: 'anime-ball',
    name: 'Anime Ball',
    genre: 'Physics / Action',
    tag: 'AUTONOMOUS PHYSICS LAB',
    description:
      'Choose a spherical character, press READY and watch two autonomous balls roll, bounce and use owned techniques. Two-identity physics milestone; full roster pending.',
    image: 'crossover-banner.jpg',
    color: '#ae8af5',
    modes: ['Autonomous AI vs AI'],
  },
  {
    id: 'anime-breakout',
    name: 'Anime Breakout',
    genre: 'Arcade / Action',
    tag: 'A GLOBAL ARSENAL',
    description:
      'Classic paddle physics meets the full global technique database. Any fighter. Every ability. Seven rarities. No limits.',
    image: 'arena-reactor.jpg',
    color: '#70cdda',
    modes: ['Single Player'],
  },
];
export const plannedGames = [
  'Anime Clash',
  'Anime Arena',
  'Anime Knockout',
  'Anime Survival',
  'Anime Boss Rush',
  'Shinobi Arena',
  'Anime Duel',
  'Anime Power Wars',
  'Anime Roguelite',
  'Anime Last Stand',
  'Anime Tag Fight',
  'Anime Chaos',
  'Anime Infinite',
];
