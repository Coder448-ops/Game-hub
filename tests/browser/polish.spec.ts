import { test, expect, type Page } from '@playwright/test';
async function start(page: Page, id = 'anime-breakout') {
  await page.goto('/');
  await page.locator(`.game-cover[data-launch="${id}"]`).click();
  await page.locator('#review-controls').click();
  await page.locator('#start-match').click();
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
}
async function pause(page: Page, id = 'anime-breakout') {
  const before = Date.now();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Battle paused.')).toBeVisible();
  const read = () =>
    page.evaluate(async (id) => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const r = indexedDB.open('nexus-rebuild-checkpoints', 1);
        r.onsuccess = () => resolve(r.result);
      });
      const value = await new Promise<any>((resolve) => {
        const r = db.transaction('runs').objectStore('runs').get(id);
        r.onsuccess = () => resolve(r.result);
      });
      db.close();
      return value;
    }, id);
  await expect.poll(async () => (await read())?.updated ?? 0).toBeGreaterThanOrEqual(before);
  return read();
}
async function resumeFixture(page: Page, record: any) {
  await page.locator('#leave-match').click();
  await page.locator('#confirm-exit').click();
  await page.evaluate(async (record) => {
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
  await page.locator(`.game-cover[data-launch="${record.id}"]`).click();
  await page.locator('#resume-checkpoint').click();
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
}

test('precision serve slider shows a guide, launches left and cannot change an active trajectory', async ({
  page,
}) => {
  await start(page);
  const slider = page.getByRole('slider', { name: 'Serve angle' });
  await expect(slider).toBeEnabled();
  await slider.focus();
  await slider.press('Home');
  await expect(slider).toHaveValue('-1');
  // The preview is rendered in the actual game canvas, not only a stored angle.
  await expect
    .poll(() =>
      page.locator('#game-canvas').evaluate((canvas: HTMLCanvasElement) => {
        const pixels = canvas.getContext('2d')!.getImageData(360, 400, 200, 140).data;
        let n = 0;
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i] < 130 && pixels[i + 1] > 190 && pixels[i + 2] > 150) n++;
        return n;
      }),
    )
    .toBeGreaterThan(35);
  await page.getByRole('button', { name: 'Serve Space' }).click();
  await expect(slider).toBeDisabled();
  const record = await pause(page);
  expect(record.data.launched).toBe(true);
  expect(record.data.balls[0].vx).toBeLessThan(-300);
  expect(record.data.serveAim).toBe(-1);
  expect(record.data.casts).toEqual([]);
  expect(record.data.energy).toBe(100);
});

test('Space serves without spending a technique and a five-return reward visibly rescues a missed ball', async ({
  page,
}) => {
  await start(page);
  await page.keyboard.press('Space');
  await expect(page.locator('#serve-ball')).toBeDisabled();
  let record = await pause(page);
  expect(record.data.launched).toBe(true);
  expect(record.data.casts).toEqual([]);
  record.data.rally = 4;
  record.data.paddleReturns = 4;
  record.data.rescueReady = false;
  record.data.paddle.x = 560;
  record.data.balls = [{ id: 20001, x: 560, y: 540, vx: 0, vy: 350, life: -1 }];
  record.data.bricks = [{ id: 10001, x: 500, y: 200, w: 74, h: 23, hp: 1000, maxHp: 1000, row: 0 }];
  record.data.nextId = 30000;
  record.data.bullets = [];
  record.data.statuses = {};
  await resumeFixture(page, record);
  await expect(page.locator('[data-rally-label]')).toHaveText('RESCUE READY · one save');
  await expect(page.getByRole('progressbar', { name: 'Rally rescue charge' })).toHaveAttribute(
    'value',
    '5',
  );
  record = await pause(page);
  expect(record.data.rescueReady).toBe(true);
  expect(record.data.paddleReturns).toBe(5);
  record.data.balls = [{ id: 20001, x: 950, y: 612, vx: 0, vy: 400, life: -1 }];
  await resumeFixture(page, record);
  await expect(page.locator('[data-rally-label]')).toHaveText('0 / 5 returns');
  const rescued = await pause(page);
  expect(rescued.data.rescues).toBe(1);
  expect(rescued.data.lives).toBe(record.data.lives);
  expect(rescued.data.balls[0].vy).toBeLessThan(0);
  expect(rescued.data.rescueReady).toBe(false);
});

test('spectator speed changes elapsed battle time, battle log reports actual AI casts and damage without combat buttons', async ({
  page,
}) => {
  await start(page, 'anime-ball');
  const initial = await pause(page, 'anime-ball');
  initial.data.phase = 'playing';
  initial.data.countdown = 0;
  await resumeFixture(page, initial);
  await page.locator('[data-speed="0.5"]').click();
  await expect(page.locator('[data-speed="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1200);
  const slow = await pause(page, 'anime-ball');
  expect(slow.data.time - initial.data.time).toBeGreaterThan(0.3);
  expect(slow.data.time - initial.data.time).toBeLessThan(1.1);
  await page.locator('#resume-match').click();
  await page.locator('[data-speed="2"]').click();
  await page.waitForTimeout(1200);
  const fast = await pause(page, 'anime-ball');
  expect(fast.data.time - slow.data.time).toBeGreaterThan(1.6);
  expect(fast.data.time - slow.data.time).toBeLessThan(3.8);
  await page.locator('#resume-match').click();
  await page.locator('.battle-journal summary').click();
  expect((await page.locator('.game-top').boundingBox())!.y).toBeGreaterThanOrEqual(0);
  await expect(page.locator('.battle-journal li').first()).toBeVisible();
  expect(await page.locator('.battle-journal li').count()).toBeLessThanOrEqual(6);
  await expect(page.locator('.battle-journal ol')).toContainText(/Gojo|Goku/);
  await expect(page.locator('.battle-journal li.hit').first()).toBeVisible({ timeout: 15000 });
  const battle = await pause(page, 'anime-ball');
  expect(battle.data.fighters.some((f: any) => f.hp < f.maxHp)).toBe(true);
  await expect(page.locator('#ability-hud button')).toHaveCount(0);
});

test('mobile serve, angle and rally tools fit the viewport with usable controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await expect(page.getByRole('slider', { name: 'Serve angle' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Serve Space' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const box = await page.getByRole('button', { name: 'Serve Space' }).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  const header = await page.locator('.game-top').boundingBox();
  expect(header!.y).toBeGreaterThanOrEqual(0);
  expect((await page.locator('.canvas-wrap').boundingBox())!.y).toBeLessThan(100);
});
