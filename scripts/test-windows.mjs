import { _electron as electron, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
if (process.platform !== 'win32')
  throw new Error('This test must run on real Windows. It does not emulate an executable launch.');
await mkdir('test-results/windows', { recursive: true });
const started = Date.now(),
  errors = [];
const app = await electron.launch({
  executablePath: path.resolve('release/AnimeBall-win32-x64/AnimeBall.exe'),
  timeout: 60000,
});
try {
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  await expect(page.locator('h1')).toHaveText('Set it in motion.');
  await page.getByRole('button', { name: 'The lab', exact: true }).click();
  await page.getByRole('link', { name: 'Anime Ball home' }).click();
  await expect(page.locator('h1')).toHaveText('Set it in motion.');
  await page.getByRole('button', { name: 'The lab', exact: true }).click();
  await page.locator('[data-config="count"]').selectOption('8');
  await page.locator('[data-config="mode"]').selectOption('time');
  await page.locator('[data-property="duration"]').fill('3');
  await page.locator('#preset').selectOption('pinball');
  await page.locator('#start').click();
  await expect
    .poll(async () => Number(await page.locator('#contacts').textContent()), { timeout: 10000 })
    .toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/windows/gameplay.png', fullPage: true });
  await expect(page.locator('#results')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('tbody tr')).toHaveCount(8);
  await page.screenshot({ path: 'test-results/windows/results.png', fullPage: true });
  await page.getByRole('button', { name: 'Replay exact setup' }).click();
  await expect(page.locator('#phase')).toContainText('motion');
  await page.locator('#pause').click();
  await expect(page.locator('#phase')).toContainText('Paused');
  const before = await page.locator('#arena').evaluate((c) => c.toDataURL());
  await page.waitForTimeout(250);
  expect(await page.locator('#arena').evaluate((c) => c.toDataURL())).toBe(before);
  await page.locator('#pause').click();
  await expect(page.locator('#phase')).toContainText('motion');
  expect(errors).toEqual([]);
  const environment = await app.evaluate(({ app }) => ({
    platform: process.platform,
    versions: process.versions,
    packaged: app.isPackaged,
  }));
  await writeFile(
    'test-results/windows/report.json',
    JSON.stringify(
      {
        passed: true,
        elapsedMs: Date.now() - started,
        environment,
        errors,
        verified: [
          'packaged EXE launched',
          'visible main menu',
          '8 bodies',
          'ball contact',
          'timed results',
          'replay',
          'pause frozen canvas',
          'resume',
        ],
      },
      null,
      2,
    ),
  );
  console.log(
    'PASS: actual packaged Windows application launch, visible gameplay, results, replay and pause/resume.',
  );
} finally {
  await app.close();
}
