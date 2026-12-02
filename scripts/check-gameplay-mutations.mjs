import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

// A small, explicit mutation gate, not a claim of an exhaustive mutation score.
// Every deliberate regression runs in a detached temporary copy. Never edit the
// working tree's production code, even if this command is interrupted.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspace = mkdtempSync(join(tmpdir(), 'nexus-gameplay-mutations-'));
const target = 'src/games/BreakoutGame.ts';
const tests = [
  'breakout',
  'jjk-content',
  'solo-content',
  'rezero-content',
  'chainsaw-content',
  'rally',
].map((name) => `tests/${name}.test.ts`);
const mutations = [
  ['ignored serve angle', 'serveVelocity(this.serveAim)', 'serveVelocity(0.4)'],
  ['free first-return rescue', 'if (this.rally >= rallyGoal) {', 'if (this.rally >= 1) {'],
  [
    'temporary companions farm rally rewards',
    'if (b.life < 0 && !b.origin) {',
    'if (b.life !== 0) {',
  ],
  [
    'missing floor rescue',
    'if (b.y > 615 && this.rescueReady && b.life < 0 && !b.origin) {',
    'if (b.y > 5000 && this.rescueReady && b.life < 0 && !b.origin) {',
  ],
  ['free owned casts', 'this.energy -= a.cost;', 'this.energy -= 0;'],
  ['no cooldown', 'this.cooldowns[slot] = a.cooldown;', 'this.cooldowns[slot] = 0;'],
  ['no block damage', 'brick.hp -= damage;', 'brick.hp -= 0;'],
  [
    'permanent statuses',
    'this.statuses[key] = Math.max(0, this.statuses[key] - dt);',
    'this.statuses[key] = Math.max(0, this.statuses[key]);',
  ],
  [
    'stationary technique shots',
    'shot.x += shot.vx * dt;\n      shot.y += shot.vy * dt;',
    'shot.x += 0;\n      shot.y += 0;',
  ],
  ['skipped projectile windup', 'if (shot.windup > 0) {', 'if (false) {'],
  [
    'bypassed activation requirements',
    'const blocked = this.activationBlocker(a);',
    'const blocked = null;',
    2, // Owned casts and free drops both enforce the same preconditions.
  ],
];

function run() {
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      pathToFileURL(join(root, 'node_modules/tsx/dist/loader.mjs')).href,
      '--test',
      ...tests,
    ],
    { cwd: workspace, encoding: 'utf8', timeout: 120_000, maxBuffer: 8 * 1024 * 1024 },
  );
  const output = result.stdout + result.stderr;
  const failures = Number(output.match(/^# fail (\d+)$/m)?.[1] ?? NaN);
  const passes = Number(output.match(/^# pass (\d+)$/m)?.[1] ?? NaN);
  if (
    result.error ||
    result.signal ||
    !Number.isFinite(failures) ||
    !Number.isFinite(passes) ||
    /ERR_MODULE_NOT_FOUND|SyntaxError:/.test(output)
  )
    throw new Error(
      `Test infrastructure failed, not a valid mutation result:\n${output}\n${result.error ?? ''}`,
    );
  return { status: result.status, failures, passes, output };
}
try {
  if (!existsSync(join(root, 'node_modules/tsx/dist/loader.mjs')))
    throw new Error('Install development dependencies with npm ci first.');
  for (const path of ['src', 'tests', 'package.json'])
    cpSync(join(root, path), join(workspace, path), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(workspace, 'node_modules'), 'junction');
  const original = readFileSync(join(workspace, target), 'utf8');
  const baseline = run();
  if (baseline.status !== 0 || baseline.failures !== 0 || baseline.passes === 0)
    throw new Error(`Unmodified baseline must pass first:\n${baseline.output}`);
  console.log(`Baseline: ${baseline.passes} gameplay tests passed.`);
  for (const [name, from, to, expectedMatches = 1] of mutations) {
    if (original.split(from).length !== expectedMatches + 1)
      throw new Error(
        `Mutation '${name}' must match exactly ${expectedMatches} source location(s).`,
      );
    writeFileSync(join(workspace, target), original.replaceAll(from, to));
    const result = run();
    if (
      result.status !== 1 ||
      result.failures === 0 ||
      result.passes + result.failures !== baseline.passes
    )
      throw new Error(
        `Mutation '${name}' survived or did not run the same tests:\n${result.output}`,
      );
    console.log(`KILLED: ${name} (${result.failures} behavioral test failures).`);
    writeFileSync(join(workspace, target), original);
  }
  console.log(`All ${mutations.length} selected regressions detected; working source unchanged.`);
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
