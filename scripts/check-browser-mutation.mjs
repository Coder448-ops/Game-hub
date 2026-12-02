import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// Verify that a visible-projectile test fails even when damage, cooldown and cast
// records still work. A separate port/build avoids disturbing an open live game.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspace = mkdtempSync(join(tmpdir(), 'nexus-browser-mutation-'));
function run(args) {
  const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, {
    cwd: workspace,
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, TEST_URL: '' },
  });
  if (result.error || result.signal)
    throw new Error(`Infrastructure failed: ${result.error ?? result.signal}`);
  return { status: result.status, output: result.stdout + result.stderr };
}
function build() {
  const result = run(['run', 'build']);
  if (result.status !== 0)
    throw new Error(`Build failed (not a valid visual mutation result):\n${result.output}`);
}
try {
  for (const path of [
    'src',
    'tests',
    'scripts',
    'public',
    'index.html',
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
  ])
    cpSync(join(root, path), join(workspace, path), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(workspace, 'node_modules'), 'junction');
  const port = await new Promise((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '0.0.0.0', () => {
      const port = server.address().port;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
  writeFileSync(
    join(workspace, 'playwright.config.ts'),
    readFileSync(join(root, 'playwright.config.ts'), 'utf8')
      .replaceAll('4177', String(port))
      .replace('reuseExistingServer: true', 'reuseExistingServer: false'),
  );
  const command = ['run', 'test:e2e', '--', '--grep'];
  build();
  const baseline = run([...command, '(power|cha-hae-in): actual browser cast']);
  if (baseline.status !== 0 || !/2 passed/.test(baseline.output))
    throw new Error(`Visible baselines must pass first:\n${baseline.output}`);
  console.log(
    'Baseline: Power and Cha UI casts, local technique pixels, visible damage bars and checkpoint resume passed.',
  );
  const target = join(workspace, 'src/games/BreakoutRenderer.ts');
  const source = readFileSync(target, 'utf8');
  const mutations = [
    [
      'invisible technique shots',
      'power',
      'for (const shot of g.techniqueShots) {',
      'for (const shot of g.techniqueShots.slice(0, 0)) {',
    ],
    [
      'zero-length local slash regression',
      'cha-hae-in',
      'Math.hypot(e.endX - e.x, e.endY! - e.y) < 1;',
      'Math.hypot(e.endX - e.x, e.endY! - e.y) < 0;',
    ],
  ];
  for (const [name, character, from, to] of mutations) {
    if (source.split(from).length !== 2)
      throw new Error(`Visual mutation '${name}' must match exactly one source location.`);
    writeFileSync(target, source.replace(from, to));
    build();
    const mutated = run([...command, `${character}: actual browser cast`]);
    if (
      mutated.status !== 1 ||
      !/1 failed/.test(mutated.output) ||
      !mutated.output.includes('toBeGreaterThan(baseline + 30)')
    )
      throw new Error(
        `Mutation '${name}' survived or failed for an unrelated reason:\n${mutated.output}`,
      );
    console.log(
      `KILLED: ${name}. Actual local canvas-pixel assertion failed with the gameplay engine unchanged.`,
    );
  }
  console.log('Working source/build unchanged; detached browser mutation complete.');
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
