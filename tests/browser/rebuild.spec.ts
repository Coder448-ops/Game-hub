import { test, expect, type Page } from '@playwright/test';

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on('pageerror', (e) => list.push(e.message));
  await page.goto('/');
});
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});
async function setup(page: Page, game = 'anime-ball', local = true) {
  await page.locator(`.game-cover[data-launch="${game}"]`).click();
  await page.locator('#review-controls').click();
  await page.locator('#start-match').click();
  await expect(page.locator('#game-canvas')).toBeVisible();
  // Canvas markup precedes lazy world creation; don't send keys before BrowserInput attaches.
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
}
async function checkpoint(page: Page, id = 'anime-ball') {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('nexus-rebuild-checkpoints', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const data = await new Promise<any>((resolve) => {
      const r = db.transaction('runs').objectStore('runs').get(id);
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return data;
  }, id);
}
async function pausedRecord(page: Page, id = 'anime-ball') {
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Battle paused.')).toBeVisible();
  await expect.poll(async () => Boolean(await checkpoint(page, id))).toBe(true);
  return checkpoint(page, id);
}

test('launcher, roster filters, technique details and favorites', async ({ page }) => {
  await expect(page.locator('.game-card')).toHaveCount(2);
  await page.locator('[data-fav="anime-ball"]').click();
  await page.locator('.sidebar [data-page="Favorites"]').click();
  await expect(page.locator('.game-card')).toHaveCount(1);
  await page.reload();
  await page.locator('.sidebar [data-page="Character Roster"]').click();
  await expect(page.locator('.character-card')).toHaveCount(50);
  await page.locator('#roster-search').fill('Gojo');
  await expect(page.locator('.character-card')).toHaveCount(1);
  await page.locator('.character-card').click();
  await expect(page.locator('.ability-info')).toHaveCount(5);
  await expect(page.locator('.ability-list')).toContainText('Unlimited Void');
  await page.keyboard.press('Escape');
  await page.locator('.sidebar [data-page="Ability Codex"]').click();
  await page.locator('#codex-search').fill('Kamehameha');
  await expect(page.locator('.codex-card')).toHaveCount(2);
  await expect(page.locator('.codex-card .owner')).toContainText(['Goku', 'Cell']);
});

test('READY countdown, autonomous spheres, ignored manual combat and pause', async ({ page }) => {
  await page.locator('.game-cover[data-launch="anime-ball"]').click();
  await expect(page.locator('[data-mode="local"]')).toHaveCount(0);
  await expect(page.locator('.picker-character')).toHaveCount(2);
  await expect(page.locator('.fighter-preview img')).toHaveAttribute('src', /spheres\/gojo.svg/);
  await page.locator('#review-controls').click();
  await expect(page.locator('#start-match')).toHaveText(/READY/);
  await page.locator('#start-match').click();
  await expect(page.locator('#game-canvas')).toBeVisible();
  await expect(page.locator('#ability-hud button')).toHaveCount(0);
  await page.keyboard.down('d');
  await page.keyboard.down('1');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(4200);
  await page.keyboard.up('d');
  await page.keyboard.up('1');
  await page.keyboard.up('ArrowLeft');
  const record = await pausedRecord(page);
  expect(record.data.model).toBe('spherical-autobattle-v1');
  expect(record.data.phase).toBe('playing');
  expect(
    record.data.fighters.every((f: any) => f.player === null && f.radius === 34 && f.casts > 0),
  ).toBe(true);
  expect(record.data.fighters[0].position.x).not.toBe(240);
  expect(record.data.fighters[1].position.x).not.toBe(880);
  const time = record.data.time;
  await page.waitForTimeout(300);
  expect((await checkpoint(page)).data.time).toBe(time);
  await page.locator('#resume-match').click();
  await page.waitForTimeout(120);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await checkpoint(page)).data.time).toBeGreaterThan(time);
});

test('pause restart, checkpoint resume and exit preserve sphere physics', async ({ page }) => {
  await setup(page);
  const record = await pausedRecord(page);
  expect(record.data.model).toBe('spherical-autobattle-v1');
  expect(record.data.fighters[0].position).toBeTruthy();
  await page.locator('#leave-match').click();
  await page.locator('#confirm-exit').click();
  await page.locator('.game-cover[data-launch="anime-ball"]').click();
  await expect(page.locator('#resume-checkpoint')).toBeVisible();
  await page.locator('#resume-checkpoint').click();
  await expect(page.locator('#game-canvas')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#restart-match').click();
  await expect(page.locator('#game-canvas')).toBeVisible();
  const restarted = await pausedRecord(page);
  expect(restarted.data.time).toBeLessThan(2);
  expect(restarted.data.fighters[0].hp).toBe(restarted.data.fighters[0].maxHp);
});

test('persisted end-state reaches results, saves one record and rematches cleanly', async ({
  page,
}) => {
  await setup(page);
  const record = await pausedRecord(page);
  await page.locator('#leave-match').click();
  await page.locator('#confirm-exit').click();
  await page.evaluate(async (record) => {
    record.data.phase = 'playing';
    record.data.countdown = 0;
    record.data.fighters[1].hp = 0;
    record.data.fighters[1].dead = true;
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('nexus-rebuild-checkpoints', 1);
      r.onsuccess = () => resolve(r.result);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction('runs', 'readwrite');
      tx.objectStore('runs').put(record);
      tx.oncomplete = () => resolve();
    });
    db.close();
  }, record);
  await page.locator('.game-cover[data-launch="anime-ball"]').click();
  await page.locator('#resume-checkpoint').click();
  await expect(page.locator('.result h2')).toHaveText('SATORU GOJO WINS');
  const matches = await page.evaluate(
    () => JSON.parse(localStorage.getItem('nexus-rebuild-v2')!).records['anime-ball'].matches,
  );
  expect(matches).toBe(1);
  expect(await checkpoint(page)).toBeUndefined();
  await page.locator('#rematch').click();
  await expect(page.locator('.result')).toHaveCount(0);
  const next = await pausedRecord(page);
  expect(next.data.fighters.every((f: any) => !f.dead)).toBe(true);
});

test('Breakout launches, moves, casts an owned ability and resumes its checkpoint', async ({
  page,
}) => {
  await setup(page, 'anime-breakout');
  await page.keyboard.press('1');
  await page.keyboard.down('d');
  await page.waitForTimeout(200);
  await page.keyboard.up('d');
  await page.keyboard.press('4');
  await expect(page.locator('[data-slot="3"]')).toHaveClass(/cooling/);
  const record = await pausedRecord(page, 'anime-breakout');
  expect(record.data.launched).toBe(true);
  expect(record.data.paddle.x).toBeGreaterThan(560);
  expect(record.data.statuses.barrier).toBeGreaterThan(0);
  await page.locator('#leave-match').click();
  await page.locator('#confirm-exit').click();
  await page.locator('.game-cover[data-launch="anime-breakout"]').click();
  await page.locator('#resume-checkpoint').click();
  await expect(page.locator('#game-canvas')).toBeVisible();
});

test('rebinding rejects conflicts, saves a new key and restores exact defaults', async ({
  page,
}) => {
  await page.locator('.sidebar .nav-item[data-page="Settings"]').click();
  await page.locator('[data-rebind="0:slot:0"]').click();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#toast')).toContainText('conflicts');
  await page.locator('[data-rebind="0:slot:0"]').click();
  await page.keyboard.press('t');
  await expect(page.locator('[data-rebind="0:slot:0"]')).toHaveText('T');
  await page.reload();
  await page.locator('.sidebar .nav-item[data-page="Settings"]').click();
  await expect(page.locator('[data-rebind="0:slot:0"]')).toHaveText('T');
  await page.locator('#reset-bindings').click();
  await expect(page.locator('[data-rebind="0:slot:0"]')).toHaveText('1');
  await expect(page.locator('[data-rebind="1:slot:0"]')).toHaveText('Shift');
});

test('offline precache launches both games without previously visiting either', async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.game-card')).toHaveCount(2);
  const sphereAssets = await page.evaluate(async () =>
    Promise.all(
      ['gojo', 'goku'].map(async (id) => {
        const r = await fetch(`./assets/spheres/${id}.svg`);
        return r.ok && (await r.text()).includes('<clipPath');
      }),
    ),
  );
  expect(sphereAssets).toEqual([true, true]);
  await setup(page);
  await pausedRecord(page);
  await page.locator('#leave-match').click();
  await page.locator('#confirm-exit').click();
  await setup(page, 'anime-breakout');
  await page.keyboard.press('1');
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Battle paused.')).toBeVisible();
});

test('mobile navigation and setup remain within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.mobile-menu').click();
  await page.locator('.sidebar [data-page="All Games"]').click();
  await expect(page.locator('.game-card')).toHaveCount(2);
  await page.locator('.game-cover[data-launch="anime-ball"]').click();
  await expect(page.locator('#review-controls')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.arena/rebuild-mobile-setup.png' });
});

test('drop weights and calmer-effects preference persist without changing keyboard defaults', async ({
  page,
}) => {
  await page.locator('.sidebar .nav-item[data-page="Settings"]').click();
  await page.getByLabel('Secret drop weight', { exact: true }).fill('50');
  await page.getByLabel('Secret drop weight', { exact: true }).press('Tab');
  await expect(page.locator('#drop-weight-status')).toContainText('Saved');
  await page.getByLabel('Impact effects', { exact: true }).uncheck();
  await page.reload();
  await page.locator('.sidebar .nav-item[data-page="Settings"]').click();
  await expect(page.getByLabel('Secret drop weight', { exact: true })).toHaveValue('50');
  await expect(page.getByLabel('Impact effects', { exact: true })).not.toBeChecked();
  await expect(page.locator('[data-rebind="0:slot:0"]')).toHaveText('1');
  await page.locator('#reset-drop-weights').click();
  await expect(page.getByLabel('Secret drop weight', { exact: true })).toHaveValue('0.3');
});

test('mouse paddle movement and clicking to serve are real gameplay inputs', async ({ page }) => {
  await setup(page, 'anime-breakout');
  const canvas = page.locator('#game-canvas');
  await expect(canvas).toHaveAttribute('tabindex', '0');
  const r = (await canvas.boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.72, r.y + r.height * 0.75);
  await page.mouse.click(r.x + r.width * 0.72, r.y + r.height * 0.75);
  await page.waitForTimeout(150);
  const record = await pausedRecord(page, 'anime-breakout');
  expect(record.data.paddle.x).toBeGreaterThan(750);
  expect(record.data.launched).toBe(true);
});

test('HUD focus survives timer updates instead of rebuilding ability buttons', async ({ page }) => {
  await setup(page, 'anime-breakout');
  await page.keyboard.press('1'); // Serve before testing active-slot cooldown.
  const first = page.locator('[data-slot="0"][data-player="0"]');
  await first.focus();
  await page.waitForTimeout(250);
  await expect(first).toBeFocused();
  await page.keyboard.press('1');
  await expect(first).toHaveClass(/cooling/);
  await expect(first).toBeFocused();
});

test('either admitted character can be chosen as your ball without duplicate identities', async ({
  page,
}) => {
  await page.locator('.game-cover[data-launch="anime-ball"]').click();
  await page.locator('[data-pick="goku"]').click();
  await expect(page.locator('[data-select-player="0"]')).toContainText('Goku');
  await expect(page.locator('[data-select-player="1"]')).toContainText('Satoru Gojo');
  await expect(page.locator('.fighter-preview img')).toHaveAttribute('src', /spheres\/goku.svg/);
  await expect(page.locator('.preview-abilities')).toContainText('Spirit Bomb');
  await expect(page.locator('.preview-abilities')).not.toContainText('Instant Transmission');
  await page.locator('#review-controls').click();
  await page.locator('#start-match').click();
  const record = await pausedRecord(page);
  expect(record.data.fighters.map((f: any) => f.character)).toEqual(['goku', 'gojo']);
});

test('global roster reports nine franchises and keeps incomplete research out of games, offline', async ({
  page,
  context,
}) => {
  const externalImages: string[] = [];
  page.on('request', (request) => {
    if (
      request.resourceType() === 'image' &&
      /^https?:/.test(request.url()) &&
      !request.url().startsWith(new URL(page.url()).origin)
    )
      externalImages.push(request.url());
  });
  await page.locator('.sidebar [data-page="Character Roster"]').click();
  await expect(page.locator('.global-roster-summary tbody tr')).toHaveCount(9);
  await expect(page.locator('.global-roster-summary h2')).toContainText('0 / 315');
  await expect(page.locator('.global-research details')).toHaveCount(20);
  await page.locator('#franchise-filter').selectOption('Re:Zero − Starting Life in Another World');
  await expect(page.locator('.character-card')).toHaveCount(0);
  await expect(page.locator('.global-research details')).toHaveCount(8);
  await expect(page.locator('.global-research img')).toHaveCount(0);
  await expect(page.locator('.global-research button')).toHaveCount(0);
  await page.locator('.global-research summary').filter({ hasText: 'Natsuki Subaru' }).click();
  await expect(page.locator('.global-research')).toContainText('Return by Death');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await new Promise<void>((resolve) => {
      if (navigator.serviceWorker.controller) return resolve();
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
    });
  });
  await context.setOffline(true);
  await page.reload();
  await page.locator('.sidebar [data-page="Character Roster"]').click();
  await page.locator('#franchise-filter').selectOption('Death Note');
  await expect(page.locator('.global-research details')).toHaveCount(1);
  await expect(page.locator('.global-research')).toContainText('Light Yagami');
  await expect(page.locator('.global-research img')).toHaveCount(0);
  await expect(page.locator('.character-card')).toHaveCount(0);
  await expect(page.locator('.global-roster-summary h2')).toContainText('0 / 315');
  expect(externalImages).toEqual([]);
  await context.setOffline(false);
});
