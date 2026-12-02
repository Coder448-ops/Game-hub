import { balls, skinById } from './roster';
export const SIZE = 720,
  EDGE = 30,
  STEP = 1 / 120,
  MAX_SPEED = 700;
export const modes = ['free', 'last', 'time', 'tournament', 'sandbox'] as const;
export type Mode = (typeof modes)[number];
export const themes = ['neon', 'space', 'cyber', 'minimal'] as const;
export type Theme = (typeof themes)[number];
export const modeInfo: Record<Mode, { name: string; description: string }> = {
  free: {
    name: 'Free simulation',
    description:
      'An open-ended experiment. Friction gradually brings the arena to rest. End whenever you like.',
  },
  last: {
    name: 'Last ball standing',
    description:
      'A violet safe square slowly shrinks. A ball is eliminated when any part crosses its line. No contact damage; simultaneous exits can draw.',
  },
  time: {
    name: 'Time challenge',
    description:
      'Run for your chosen duration. Compare collisions, travel distance and final positions.',
  },
  tournament: {
    name: 'Tournament',
    description:
      'Three independent timed trials. Each uses the same materials and positions, with launch directions rotated by 47°. Longest distance per trial earns one point; ties share a point.',
  },
  sandbox: {
    name: 'Sandbox',
    description:
      'Tune individual size, density, bounce, friction and spin. Global drag can be zero for an idealized experiment.',
  },
};
export interface BallSetup {
  skin: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  radius: number;
  density: number;
  restitution: number;
  friction: number;
  spin: number;
}
export interface Configuration {
  version: 2;
  mode: Mode;
  theme: Theme;
  duration: number;
  linearDamping: number;
  angularDamping: number;
  floorFriction: number;
  balls: BallSetup[];
}
export function makeBall(index: number): BallSetup {
  const s = balls[index % balls.length];
  return {
    skin: s.id,
    x: 180 + (index % 3) * 180,
    y: 180 + Math.floor(index / 3) * 180,
    angle: (28 + index * 137) % 360,
    speed: 330,
    radius: s.radius,
    density: s.density,
    restitution: s.restitution,
    friction: s.friction,
    spin: index % 2 ? -0.8 : 0.8,
  };
}
export function defaultConfig(): Configuration {
  const a = makeBall(0),
    b = makeBall(1),
    c = makeBall(2),
    d = makeBall(4);
  a.x = 210;
  a.y = 245;
  b.x = 510;
  b.y = 475;
  b.angle = 208;
  c.x = 510;
  c.y = 245;
  d.x = 210;
  d.y = 475;
  return {
    version: 2,
    mode: 'free',
    theme: 'neon',
    duration: 30,
    linearDamping: 0.025,
    angularDamping: 0.16,
    floorFriction: 0.035,
    balls: [a, b, c, d],
  };
}
export const cloneConfig = (c: Configuration): Configuration => structuredClone(c);
export const massOf = (b: Pick<BallSetup, 'radius' | 'density'>) =>
  (Math.PI * b.radius * b.radius * b.density) / 3600;
function finite(v: unknown, min: number, max: number) {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}
/** Reject rather than silently repair invalid/overlapping imported setups. */
export function configurationErrors(raw: unknown): string[] {
  const c = raw as Configuration;
  const errors: string[] = [];
  if (!c || c.version !== 2 || !modes.includes(c.mode) || !themes.includes(c.theme))
    return ['Unrecognized configuration format, mode or theme.'];
  if (!finite(c.duration, 3, 300)) errors.push('Duration must be 3–300 seconds.');
  if (
    !finite(c.linearDamping, 0, 0.5) ||
    !finite(c.angularDamping, 0, 2) ||
    !finite(c.floorFriction, 0, 0.5)
  )
    errors.push('Drag values are outside the supported range.');
  if (!Array.isArray(c.balls) || c.balls.length < 2 || c.balls.length > 8)
    return [...errors, 'Choose 2–8 balls.'];
  c.balls.forEach((b, i) => {
    if (
      !b ||
      !balls.some((s) => s.id === b.skin) ||
      !finite(b.radius, 18, 48) ||
      !finite(b.density, 0.4, 5) ||
      !finite(b.restitution, 0.4, 1) ||
      !finite(b.friction, 0, 0.5) ||
      !finite(b.speed, 0, 650) ||
      !finite(b.angle, 0, 359) ||
      !finite(b.spin, -12, 12)
    ) {
      errors.push(`Ball ${i + 1}: invalid material, direction, speed or spin.`);
      return;
    }
    if (
      !finite(b.x, EDGE + b.radius, SIZE - EDGE - b.radius) ||
      !finite(b.y, EDGE + b.radius, SIZE - EDGE - b.radius)
    )
      errors.push(`Ball ${i + 1}: keep the full ball inside the walls.`);
    for (let j = 0; j < i; j++) {
      const a = c.balls[j];
      if (a && Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius + 2)
        errors.push(`Balls ${j + 1} and ${i + 1} overlap. Move them apart.`);
    }
  });
  return errors;
}
export function setCount(c: Configuration, count: number) {
  count = Math.max(2, Math.min(8, Math.round(count)));
  while (c.balls.length < count) c.balls.push(makeBall(c.balls.length));
  c.balls.length = count;
  arrange(c);
}
export function arrange(c: Configuration) {
  const n = c.balls.length,
    cols = n <= 4 ? 2 : 3,
    rows = Math.ceil(n / cols);
  c.balls.forEach((b, i) => {
    b.x = Math.round(140 + ((i % cols) * 440) / (cols - 1));
    b.y = Math.round(160 + (Math.floor(i / cols) * 400) / Math.max(1, rows - 1));
  });
}
export function randomize(c: Configuration, random = Math.random) {
  arrange(c);
  for (let i = 0; i < c.balls.length; i++) {
    const b = c.balls[i],
      s = balls[Math.floor(random() * balls.length)];
    Object.assign(b, {
      skin: s.id,
      radius: s.radius,
      density: s.density,
      restitution: s.restitution,
      friction: s.friction,
      angle: Math.floor(random() * 360),
      speed: 180 + Math.floor(random() * 400),
      spin: Math.round((random() * 6 - 3) * 10) / 10,
    });
  }
}
export function applyPreset(c: Configuration, preset: string) {
  c.linearDamping = preset === 'ideal' ? 0 : preset === 'calm' ? 0.09 : 0.025;
  c.angularDamping = preset === 'ideal' ? 0 : 0.16;
  c.floorFriction = preset === 'ideal' ? 0 : 0.035;
  c.balls.forEach((b, i) => {
    const s = skinById(b.skin);
    Object.assign(b, {
      radius: s.radius,
      density: s.density,
      restitution: preset === 'ideal' ? 1 : preset === 'pinball' ? 0.98 : s.restitution,
      friction: preset === 'ideal' ? 0 : s.friction,
      speed: preset === 'calm' ? 160 : preset === 'pinball' ? 570 : 330,
      spin: i % 2 ? -0.8 : 0.8,
    });
  });
}
const KEY = 'anime-lab-configuration-v2';
export function saveConfiguration(c: Configuration): boolean {
  if (configurationErrors(c).length) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
    return true;
  } catch {
    return false;
  }
}
export function loadConfiguration(): Configuration | null {
  try {
    const c: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return configurationErrors(c).length ? null : (c as Configuration);
  } catch {
    return null;
  }
}
