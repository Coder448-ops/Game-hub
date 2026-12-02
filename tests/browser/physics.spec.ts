import { test, expect, type Page } from '@playwright/test';
const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const log: string[] = [];
  errors.set(page, log);
  page.on('pageerror', (e) => log.push(e.message));
  await page.goto('/');
  await expect(page.locator('#arena')).toBeVisible();
});
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});
async function setup(page: Page, mode = 'free', count = 4) {
  await page.getByRole('button', { name: 'The lab', exact: true }).click();
  await page.locator('[data-config="mode"]').selectOption(mode);
  await page.locator('[data-config="count"]').selectOption(String(count));
}
async function number(page: Page, key: string, value: number) {
  await page.locator(`[data-property="${key}"]`).fill(String(value));
}
async function launch(page: Page) {
  await page.locator('#start').click();
  await expect(page.locator('#phase')).toContainText('motion');
}
async function snapshot(page: Page) {
  return page.locator('#arena').evaluate((c: HTMLCanvasElement) => c.toDataURL());
}

test('main menu, collection, setup and physics screens navigate with six detailed local skin assets', async ({
  page,
}) => {
  await expect(page.locator('h1')).toHaveText('Set it in motion.');
  await page.getByRole('button', { name: 'Create an experiment' }).click();
  await expect(page.locator('[data-skin]')).toHaveCount(6);
  await expect(page.locator('.slot')).toHaveCount(4);
  expect(
    await page
      .locator('.skin-image img')
      .evaluateAll((images) =>
        images.every(
          (i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0,
        ),
      ),
  ).toBe(true);
  await page.locator('[data-slot="1"]').click();
  await page.locator('[data-skin="shade"]').click();
  await expect(page.locator('[data-skin="shade"]')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Compose the arena' }).click();
  await expect(page.locator('.selected-name')).toContainText('Midnight Echo');
  await page.getByRole('button', { name: 'Physics settings', exact: true }).click();
  await expect(page.locator('[data-property="density"]')).toHaveValue('2.3');
  await page.getByRole('button', { name: 'Back to arena setup' }).click();
  await expect(page.locator('#start')).toBeEnabled();
  await page.getByRole('link', { name: 'Anime Ball home' }).click();
  await expect(page.locator('h1')).toHaveText('Set it in motion.');
  await page.getByRole('button', { name: 'The lab', exact: true }).click();
  await expect(page.locator('.selected-name')).toContainText('Midnight Echo');
});

test('overlaps/out-of-bounds block Start, auto-arrange repairs setup, and eight balls can be selected', async ({
  page,
}) => {
  await setup(page, 'free', 8);
  await expect(page.locator('.slot')).toHaveCount(8);
  await page.locator('[data-slot="0"]').click();
  await number(page, 'x', 360);
  await number(page, 'y', 360);
  await page.locator('[data-slot="1"]').click();
  await number(page, 'x', 360);
  await number(page, 'y', 360);
  await expect(page.locator('#validation')).toContainText('overlap');
  await expect(page.locator('#start')).toBeDisabled();
  await page.getByRole('button', { name: 'Auto arrange', exact: true }).click();
  await expect(page.locator('#start')).toBeEnabled();
  await number(page, 'x', 0);
  await expect(page.locator('#validation')).toContainText('inside the walls');
  await expect(page.locator('#start')).toBeDisabled();
  await page.getByRole('button', { name: 'Randomize configuration', exact: true }).click();
  await expect(page.locator('#start')).toBeEnabled();
});

test('mouse placement and aim update visible coordinates before launch and never steer afterward', async ({
  page,
}) => {
  await setup(page, 'free', 2);
  const c = page.locator('#arena'),
    box = (await c.boundingBox())!;
  await page.mouse.click(box.x + (box.width * 260) / 720, box.y + (box.height * 300) / 720);
  await expect(page.locator('[data-property="x"]')).toHaveValue('260');
  await expect(page.locator('[data-property="y"]')).toHaveValue('300');
  await page.getByRole('button', { name: 'Aim launch', exact: true }).click();
  await page.mouse.click(box.x + (box.width * 260) / 720, box.y + (box.height * 500) / 720);
  await expect(page.locator('[data-property="angle"]')).toHaveValue('90');
  await launch(page);
  await expect(page.locator('[data-property]')).toHaveCount(0);
  await expect(page.locator('[data-skin]')).toHaveCount(0);
  await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.3);
  await expect(page.locator('#phase')).toContainText('motion');
});

test('real autonomous multi-ball movement, wall impacts and ball contacts are visible; pause freezes canvas/time exactly', async ({
  page,
}) => {
  await setup(page, 'free', 8);
  await page.locator('#preset').selectOption('pinball');
  const initial = await snapshot(page);
  await launch(page);
  await expect
    .poll(async () => Number(await page.locator('#contacts').textContent()), { timeout: 10000 })
    .toBeGreaterThan(0);
  await expect
    .poll(async () => Number(await page.locator('#walls').textContent()))
    .toBeGreaterThan(0);
  expect(await snapshot(page)).not.toBe(initial);
  await expect(page.locator('[data-speed="0"]')).toContainText('px/s');
  await page.locator('#pause').click();
  await expect(page.locator('#phase')).toContainText('Paused');
  await page.waitForTimeout(50);
  const paused = await snapshot(page),
    time = await page.locator('#elapsed').textContent();
  await page.waitForTimeout(300);
  expect(await snapshot(page)).toBe(paused);
  await expect(page.locator('#elapsed')).toHaveText(time!);
  await page.locator('#pause').click();
  await expect(page.locator('#phase')).toContainText('motion');
  await page.getByRole('button', { name: '↺ Restart', exact: true }).click();
  await expect(page.locator('#elapsed')).toHaveText(/0\.[0-4]s/);
});

for (const mode of ['time', 'last', 'tournament'] as const)
  test(`${mode}: completes by its physical rule, reports final positions and supports replay/setup`, async ({
    page,
  }) => {
    await setup(page, mode, 4);
    await number(page, 'duration', 3);
    await launch(page);
    await page.locator('[data-rate="2"]').click();
    await expect(page.locator('#results')).toBeVisible({ timeout: 12000 });
    await expect(page.locator('tbody tr')).toHaveCount(4);
    await expect(page.locator('.results-metrics')).toContainText('Total travel');
    await expect(page.locator('.results-metrics')).toContainText('Peak closing speed');
    if (mode === 'tournament') await expect(page.locator('.trial-results section')).toHaveCount(3);
    if (mode === 'last') await expect(page.locator('tbody')).toContainText('Outside safe zone');
    await page.getByRole('button', { name: 'Replay exact setup' }).click();
    await expect(page.locator('#phase')).toContainText('motion');
    await page.getByRole('button', { name: 'End experiment & view results' }).click();
    await expect(page.locator('#results')).toBeVisible();
    await page.getByRole('button', { name: 'Return to setup', exact: true }).click();
    await expect(page.locator('[data-config="mode"]')).toHaveValue(mode);
    await expect(page.locator('[data-property="duration"]')).toHaveValue('3');
  });

for (const mode of ['free', 'sandbox'])
  test(`${mode}: manual end produces results and restart works`, async ({ page }) => {
    await setup(page, mode, 3);
    await launch(page);
    await expect.poll(() => page.locator('#elapsed').textContent()).not.toBe('0.0s');
    await page.getByRole('button', { name: 'End experiment & view results' }).click();
    await expect(page.locator('#results')).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(3);
    await page.getByRole('button', { name: 'Restart', exact: true }).click();
    await expect(page.locator('#phase')).toContainText('motion');
  });

test('per-ball material settings, global drag and all arena themes update actual setup', async ({
  page,
}) => {
  await setup(page, 'sandbox', 2);
  const images = new Set<string>();
  for (const theme of ['neon', 'space', 'cyber', 'minimal']) {
    await page.locator('[data-config="theme"]').selectOption(theme);
    await expect(page.locator('#theme-label')).toContainText(theme.toUpperCase());
    await page.waitForTimeout(40);
    images.add(await snapshot(page));
  }
  expect(images.size).toBe(4);
  await page.getByRole('button', { name: 'Physics settings', exact: true }).click();
  await number(page, 'density', 4);
  await number(page, 'radius', 42);
  await expect(page.locator('#mass')).toHaveText('6.158');
  await number(page, 'friction', 0.3);
  await number(page, 'restitution', 0.6);
  await number(page, 'spin', 4);
  await number(page, 'linearDamping', 0.2);
  await number(page, 'angularDamping', 0.4);
  await number(page, 'floorFriction', 0.1);
  await page.getByRole('button', { name: 'Back to arena setup' }).click();
  await launch(page);
  await page.getByRole('button', { name: 'End experiment & view results' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export results' }).click();
  expect((await download).suggestedFilename()).toBe('anime-ball-results.json');
});

test('local save/load, export and validated import preserve config; corrupt import reports error', async ({
  page,
}) => {
  await setup(page, 'time', 5);
  await number(page, 'duration', 12);
  await number(page, 'angle', 90);
  await page.getByRole('button', { name: 'Save setup', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('saved');
  await page.reload();
  await page.getByRole('button', { name: 'Load saved configuration' }).click();
  await expect(page.locator('.slot')).toHaveCount(5);
  await expect(page.locator('[data-property="duration"]')).toHaveValue('12');
  await expect(page.locator('[data-property="angle"]')).toHaveValue('90');
  const config = await page.evaluate(() => localStorage.getItem('anime-lab-configuration-v2')!);
  await page
    .locator('#import-file')
    .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{bad') });
  await expect(page.locator('#toast')).toHaveClass('show');
  await expect(page.locator('#start')).toBeEnabled();
  const data = JSON.parse(config);
  data.theme = 'cyber';
  await page.locator('#import-file').setInputFiles({
    name: 'setup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await expect(page.locator('[data-config="theme"]')).toHaveValue('cyber');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
  expect((await download).suggestedFilename()).toBe('anime-ball-configuration.json');
});

test('independent audio sliders, mute/trails/shake persist and guide pauses simulation', async ({
  page,
}) => {
  await setup(page);
  await page.getByRole('button', { name: 'Physics settings', exact: true }).click();
  await page.locator('#effectsVolume').fill('.2');
  await page.locator('#uiVolume').fill('.7');
  await page.locator('#muted').check();
  await page.locator('#trails').uncheck();
  await page.locator('#shake').uncheck();
  await page.getByRole('button', { name: 'Test collision sound' }).click();
  await page.reload();
  await setup(page);
  await page.getByRole('button', { name: 'Physics settings', exact: true }).click();
  await expect(page.locator('#effectsVolume')).toHaveValue('0.2');
  await expect(page.locator('#uiVolume')).toHaveValue('0.7');
  await expect(page.locator('#muted')).toBeChecked();
  await expect(page.locator('#trails')).not.toBeChecked();
  await page.getByRole('button', { name: 'Back to arena setup' }).click();
  await launch(page);
  await page.getByRole('button', { name: 'How to play', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#phase')).toContainText('Paused');
  await page.getByRole('button', { name: 'Close guide' }).click();
  await page.locator('#pause').click();
  await expect(page.locator('#phase')).toContainText('motion');
});

test('background focus loss pauses without automatic resume; keyboard transport works from canvas', async ({
  page,
}) => {
  await setup(page);
  await launch(page);
  await page.locator('#arena').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#phase')).toContainText('Paused');
  await page.keyboard.press('Space');
  await expect(page.locator('#phase')).toContainText('motion');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.locator('#phase')).toContainText('Paused');
  const t = await page.locator('#elapsed').textContent();
  await page.waitForTimeout(250);
  await expect(page.locator('#elapsed')).toHaveText(t!);
  await page.locator('#arena').focus();
  await page.keyboard.press('KeyR');
  await expect(page.locator('#phase')).toContainText('motion');
});

test('denied storage is playable and save failure is disclosed', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('denied');
      },
    }),
  );
  await page.reload();
  await setup(page);
  await page.getByRole('button', { name: 'Save setup', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('Could not save');
  await launch(page);
  await expect.poll(() => page.locator('#elapsed').textContent()).not.toBe('0.0s');
});

test('cached production build can reload offline and run multiple physical bodies', async ({
  page,
  context,
}) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await setup(page, 'free', 8);
  await launch(page);
  await expect
    .poll(async () => Number(await page.locator('#walls').textContent()), { timeout: 10000 })
    .toBeGreaterThan(0);
});

test('390px touch viewport fits setup, positions a sphere by touch, launches and returns results', async ({
  page,
  browser,
}) => {
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    }),
    mobile = await context.newPage();
  const mobileErrors: string[] = [];
  mobile.on('pageerror', (e) => mobileErrors.push(e.message));
  await mobile.goto('/');
  await setup(mobile, 'time', 2);
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
  await mobile.locator('#arena').scrollIntoViewIfNeeded();
  const box = (await mobile.locator('#arena').boundingBox())!;
  await mobile.touchscreen.tap(box.x + (box.width * 260) / 720, box.y + (box.height * 300) / 720);
  await expect(mobile.locator('[data-property="x"]')).toHaveValue('260');
  await number(mobile, 'duration', 3);
  await launch(mobile);
  await mobile.locator('[data-rate="2"]').click();
  await expect(mobile.locator('#results')).toBeVisible({ timeout: 12000 });
  expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
  expect(mobileErrors).toEqual([]);
  await context.close();
});
