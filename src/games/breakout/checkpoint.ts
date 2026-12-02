import { abilityDatabase, characterById, rosterFor } from '../../database/catalog';
import { validDropWeights } from '../../database/drops';
import type { BreakoutGame } from '../BreakoutGame';

/** Parse only whitelisted serializable state. Never trust persisted method names or nested shapes. */
export function parseBreakoutCheckpoint(input: unknown, character: string) {
  const record = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && !Array.isArray(v);
  if (!record(input) || input.character !== character || !characterById[character]) return null;
  const n = (v: unknown, lo: number, hi: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  const integer = (v: unknown, lo = 0, hi = 1e9) => n(v, lo, hi) && Number.isInteger(v);
  const point = (v: Record<string, unknown>) => n(v.x, -2000, 3000) && n(v.y, -2000, 3000);
  const velocity = (v: Record<string, unknown>) => n(v.vx, -4000, 4000) && n(v.vy, -4000, 4000);
  const ability = (v: unknown) => typeof v === 'string' && Object.hasOwn(abilityDatabase, v);
  const color = (v: unknown) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
  const rows = (v: unknown, max: number, check: (r: Record<string, unknown>) => boolean) =>
    Array.isArray(v) && v.length <= max && v.every((r) => record(r) && check(r));
  const idsUnique = (v: unknown) =>
    Array.isArray(v) && new Set(v.map((r) => r.id)).size === v.length;
  if (
    !integer(input.stage, 1, 100000) ||
    !integer(input.lives, 0, 7) ||
    !integer(input.score) ||
    !n(input.time, 0, 1e9) ||
    !n(input.energy, 0, 100) ||
    !['playing', 'ended'].includes(String(input.phase)) ||
    typeof input.launched !== 'boolean'
  )
    return null;
  if (!record(input.paddle) || !n(input.paddle.x, 60, 1060) || !n(input.paddle.width, 30, 400))
    return null;
  if (
    !record(input.boss) ||
    !n(input.boss.x, 0, 1120) ||
    !n(input.boss.maxHp, 0, 1e8) ||
    !n(input.boss.hp, 0, input.boss.maxHp as number) ||
    !n(input.boss.fire, -1, 60)
  )
    return null;
  if (
    !rows(
      input.balls,
      9,
      (r) =>
        integer(r.id, 1) &&
        point(r) &&
        velocity(r) &&
        n(r.life, -1, 60) &&
        (r.origin === undefined || ability(r.origin)),
    ) ||
    !idsUnique(input.balls)
  )
    return null;
  if (
    !rows(
      input.bricks,
      120,
      (r) =>
        integer(r.id, 1) &&
        point(r) &&
        n(r.w, 1, 200) &&
        n(r.h, 1, 100) &&
        n(r.maxHp, 1, 1e8) &&
        n(r.hp, 0, r.maxHp as number) &&
        integer(r.row, 0, 20) &&
        (r.kind === undefined || ['normal', 'armored', 'explosive'].includes(String(r.kind))),
    ) ||
    !idsUnique(input.bricks)
  )
    return null;
  if (!rows(input.bullets, 200, (r) => point(r) && velocity(r))) return null;
  if (!rows(input.drops, 120, (r) => point(r) && ability(r.ability))) return null;
  if (
    !rows(
      input.zones,
      100,
      (r) =>
        point(r) &&
        ability(r.ability) &&
        n(r.r, 0, 1000) &&
        n(r.life, 0, 60) &&
        n(r.tick, -1, 60) &&
        n(r.delay, -1, 60),
    )
  )
    return null;
  if (
    !Array.isArray(input.cooldowns) ||
    input.cooldowns.length !== rosterFor(character).length ||
    !input.cooldowns.every((cd) => n(cd, 0, 60))
  )
    return null;
  const statusNames = new Set([
    'pull',
    'barrier',
    'stun',
    'instinct',
    'rush',
    'transform',
    'ice',
    'reflect',
    'erase',
    'slow',
    'blackFlash',
    'chainsaw',
    'deadCalm',
    'beast',
    'appraisal',
    'smokescreen',
    'fatigue',
    'foresight',
  ]);
  if (
    !record(input.statuses) ||
    Object.entries(input.statuses).some(([k, v]) => !statusNames.has(k) || !n(v, 0, 60))
  )
    return null;
  if (!Array.isArray(input.casts) || input.casts.length > 100 || !input.casts.every(ability))
    return null;
  for (const k of ['lastAbility', 'lastDrop'])
    if (input[k] !== '' && !ability(input[k])) return null;
  if (
    typeof input.message !== 'string' ||
    input.message.length > 500 ||
    !n(input.messageTime, 0, 60)
  )
    return null;
  for (const k of ['combo', 'bestCombo', 'destroyed', 'stageTotal', 'broken'])
    if (!integer(input[k])) return null;
  if (
    !n(input.comboTime, 0, 10) ||
    !n(input.safety, 0, 100) ||
    !integer(input.seed, 1, 2147483646) ||
    !integer(input.nextId, 1) ||
    !validDropWeights(input.dropWeights as BreakoutGame['dropWeights'])
  )
    return null;
  // New mechanics are optional when loading checkpoints from the preceding build.
  const extra = {
    serveAim: input.serveAim ?? 0.4,
    rally: input.rally ?? 0,
    rescueReady: input.rescueReady ?? false,
    paddleReturns: input.paddleReturns ?? 0,
    rescues: input.rescues ?? 0,
    delayedImpacts: input.delayedImpacts ?? [],
    remnants: input.remnants ?? [],
    bloodSupplies: input.bloodSupplies ?? [],
    techniqueShots: input.techniqueShots ?? [],
    flowSequences: input.flowSequences ?? [],
    telekinesis: input.telekinesis ?? null,
    bloodReserve: input.bloodReserve ?? 30,
    curseCharges: input.curseCharges ?? 3,
    curseMarks: input.curseMarks ?? {},
    shields: input.shields ?? [],
    stageLoop: input.stageLoop ?? null,
    loopUsed: input.loopUsed ?? false,
  };
  if (
    !n(extra.serveAim, -1, 1) ||
    !integer(extra.rally, 0, 5) ||
    typeof extra.rescueReady !== 'boolean' ||
    !integer(extra.paddleReturns) ||
    !integer(extra.rescues) ||
    extra.rescueReady !== (extra.rally === 5)
  )
    return null;
  if (
    !rows(
      extra.delayedImpacts,
      100,
      (r) => integer(r.brickId, 1) && n(r.delay, 0, 1) && n(r.damage, 0, 10000) && color(r.color),
    )
  )
    return null;
  if (
    !rows(extra.remnants, 32, (r) => integer(r.id, 1) && point(r) && n(r.life, 0, 12)) ||
    !idsUnique(extra.remnants)
  )
    return null;
  if (
    !rows(extra.bloodSupplies, 32, (r) => point(r) && n(r.amount, 0, 100) && n(r.life, 0, 8)) ||
    !n(extra.bloodReserve, 0, 100)
  )
    return null;
  if (
    !rows(
      extra.techniqueShots,
      48,
      (r) =>
        integer(r.id, 1) &&
        point(r) &&
        ability(r.ability) &&
        [
          'naruto:rasenshuriken',
          'piccolo:hellzone-grenade',
          'choi-jong-in:flame-spear',
          'rem:morningstar',
          'ram:fura',
          'beatrice:minya',
          'power:blood-spear',
          'kishibe:knife-throw',
        ].includes(String(r.ability)) &&
        velocity(r) &&
        n(r.targetX, -2000, 3000) &&
        n(r.targetY, -2000, 3000) &&
        n(r.speed, 0, 2000) &&
        n(r.radius, 0, 100) &&
        n(r.damage, 0, 10000) &&
        n(r.life, 0, 3) &&
        n(r.windup, -1, 3) &&
        n(r.burst, 0, 500) &&
        (r.fragment === undefined || typeof r.fragment === 'boolean') &&
        (r.ability !== 'rem:morningstar' ||
          (typeof r.returning === 'boolean' &&
            Array.isArray(r.hitIds) &&
            r.hitIds.length <= 121 &&
            r.hitIds.every((id) => integer(id, 0)))),
    )
  )
    return null;
  if (
    !rows(
      extra.flowSequences,
      8,
      (r) =>
        ['tanjiro:water-breathing-constant-flux', 'cha-hae-in:sword-dance'].includes(
          String(r.ability),
        ) &&
        point(r) &&
        integer(r.step, 0, 5) &&
        n(r.timer, -1, 1) &&
        Array.isArray(r.hit) &&
        r.hit.length <= 5 &&
        r.hit.every((id) => integer(id, 1)),
    )
  )
    return null;
  if (
    extra.telekinesis !== null &&
    (!record(extra.telekinesis) ||
      !point(extra.telekinesis) ||
      !n(extra.telekinesis.life, 0, 2) ||
      (extra.telekinesis.strength !== undefined && !n(extra.telekinesis.strength, 0, 450)))
  )
    return null;
  if (
    !rows(
      extra.shields,
      8,
      (r) =>
        ['emilia:huma', 'beatrice:barrier-conjuration', 'himeno:ghost-devil-contract'].includes(
          String(r.ability),
        ) &&
        point(r) &&
        n(r.width, 1, 300) &&
        n(r.life, 0, 4) &&
        integer(r.hits, 0, 3) &&
        (r.ability === 'himeno:ghost-devil-contract'
          ? integer(r.ballId, 1)
          : r.ballId === undefined),
    ) ||
    typeof extra.loopUsed !== 'boolean'
  )
    return null;
  if (
    !integer(extra.curseCharges, 0, 3) ||
    !record(extra.curseMarks) ||
    Object.keys(extra.curseMarks).length > 120 ||
    Object.entries(extra.curseMarks).some(
      ([id, count]) => !/^\d+$/.test(id) || !integer(count, 1, 2),
    )
  )
    return null;
  if (extra.stageLoop !== null) {
    const loop = record(extra.stageLoop)
      ? { ...extra.stageLoop, curseCharges: extra.stageLoop.curseCharges ?? 3 }
      : extra.stageLoop;
    extra.stageLoop = loop;
    const keys = [
      'seed',
      'nextId',
      'score',
      'time',
      'lives',
      'bloodReserve',
      'curseCharges',
      'destroyed',
      'broken',
      'bestCombo',
      'energy',
      'cooldowns',
      'statuses',
      'paddleX',
    ];
    if (
      character !== 'subaru' ||
      !record(loop) ||
      Object.keys(loop).some((k) => !keys.includes(k)) ||
      keys.some((k) => !Object.hasOwn(loop, k))
    )
      return null;
    for (const k of ['score', 'destroyed', 'broken', 'bestCombo'])
      if (!integer(loop[k])) return null;
    if (
      !integer(loop.seed, 1, 2147483646) ||
      !integer(loop.nextId, 1) ||
      !n(loop.time, 0, 1e9) ||
      !integer(loop.lives, 1, 7) ||
      !n(loop.bloodReserve, 0, 100) ||
      !integer(loop.curseCharges, 0, 3) ||
      !n(loop.energy, 0, 100) ||
      !n(loop.paddleX, 60, 1060)
    )
      return null;
    if (
      !Array.isArray(loop.cooldowns) ||
      loop.cooldowns.length !== rosterFor(character).length ||
      !loop.cooldowns.every((cd) => n(cd, 0, 60))
    )
      return null;
    if (
      !record(loop.statuses) ||
      Object.entries(loop.statuses).some(([k, v]) => !statusNames.has(k) || !n(v, 0, 60))
    )
      return null;
  }
  if (character === 'subaru' && extra.stageLoop === null) return null;
  const largestId = Math.max(
    0,
    ...(input.balls as { id: number }[]).map((r) => r.id),
    ...(input.bricks as { id: number }[]).map((r) => r.id),
    ...(extra.remnants as { id: number }[]).map((r) => r.id),
    ...(extra.techniqueShots as { id: number }[]).map((r) => r.id),
  );
  if ((input.nextId as number) <= largestId) return null;
  const keys = [
    'stage',
    'lives',
    'score',
    'time',
    'energy',
    'phase',
    'launched',
    'paddle',
    'boss',
    'balls',
    'bricks',
    'bullets',
    'drops',
    'zones',
    'cooldowns',
    'statuses',
    'casts',
    'lastAbility',
    'lastDrop',
    'message',
    'messageTime',
    'combo',
    'bestCombo',
    'destroyed',
    'stageTotal',
    'broken',
    'comboTime',
    'safety',
    'seed',
    'nextId',
    'dropWeights',
  ];
  // JSON data only, detached from the caller. Function/method/prototype keys never enter the result.
  const safe = Object.fromEntries(keys.map((k) => [k, input[k]]));
  return JSON.parse(JSON.stringify({ ...safe, ...extra })) as Partial<BreakoutGame> & {
    seed: number;
    nextId: number;
    broken: number;
  };
}
