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
async function ringPosition(page: Page) {
  return page.locator('#arena').evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext('2d')!.getImageData(0, 0, 720, 720).data;
    let x = 0,
      y = 0,
      count = 0;
    for (let i = 0; i < data.length; i += 4)
      if (
        Math.abs(data[i] - 101) < 3 &&
        Math.abs(data[i + 1] - 138) < 3 &&
        Math.abs(data[i + 2] - 203) < 3
      ) {
        const pixel = i / 4;
        x += pixel % 720;
        y += Math.floor(pixel / 720);
        count++;
      }
    return { x: x / count, y: y / count, count };
  });
}

test('one physics game replaces the entire hub; four actual local ball skins load', async ({
  page,
}) => {
  await expect(page).toHaveTitle('Anime Ball vs Anime Ball — Just physics.');
  await expect(page.locator('h1')).toHaveText('Anime ball vs anime ball.');
  await expect(page.locator('[data-skin]')).toHaveCount(4);
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Launch both balls' })).toBeVisible();
  await expect(page.getByText('Anime Breakout', { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-slot],.game-card,.ability-hud')).toHaveCount(0);
  expect(
    await page
      .locator('.skin-art img')
      .evaluateAll((images) =>
        images.every(
          (image) =>
            (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0,
        ),
      ),
  ).toBe(true);
});

test('launch produces visible ball motion, real contacts and conserved energy; pause freezes canvas and reset restores it', async ({
  page,
}) => {
  const before = await ringPosition(page);
  expect(before.count).toBeGreaterThan(100);
  expect(before.x).toBeCloseTo(190, -1);
  await page.locator('#launch').click();
  await expect
    .poll(async () => Number(await page.locator('#contacts').textContent()))
    .toBeGreaterThan(0);
  await expect(page.locator('#energy')).toHaveText('100.0%');
  await expect
    .poll(async () => {
      const after = await ringPosition(page);
      return Math.hypot(after.x - before.x, after.y - before.y);
    })
    .toBeGreaterThan(30);
  await expect(page.locator('#angle')).toBeDisabled();
  await page.locator('#launch').click();
  await expect(page.locator('#phase')).toHaveText('Taking a breather');
  await page.waitForTimeout(50);
  const paused = await page
    .locator('#arena')
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const time = await page.locator('#elapsed').textContent();
  await page.waitForTimeout(350);
  expect(
    await page.locator('#arena').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()),
  ).toBe(paused);
  await expect(page.locator('#elapsed')).toHaveText(time!);
  await page.locator('#launch').click();
  await expect(page.locator('#phase')).toHaveText('In motion');
  await page.locator('#reset').click();
  await expect(page.locator('#contacts')).toHaveText('00');
  await expect(page.locator('#elapsed')).toHaveText('0:00');
  await expect(page.locator('#angle')).toBeEnabled();
  await expect(page.locator('#energy')).toHaveText('At rest');
  const reset = await ringPosition(page);
  expect(reset.x).toBeCloseTo(before.x, 0);
  expect(reset.y).toBeCloseTo(before.y, 0);
});

test('skin choices and initial angles persist, duplicate skins are prevented and launch locks choices', async ({
  page,
}) => {
  await page.locator('[data-skin="naruto"]').click();
  await expect(page.locator('[data-player-name="0"]')).toHaveText('Naruto');
  await page.locator('#angle').focus();
  await page.locator('#angle').press('Home');
  await page.locator('#angle').press('ArrowRight');
  await expect(page.locator('#angle-value')).toHaveText('1°');
  await page.locator('[data-player="1"]').click();
  await expect(page.locator('[data-skin="naruto"]')).toBeDisabled();
  await page.locator('[data-skin="luffy"]').click();
  await page.reload();
  await expect(page.locator('[data-player-name="0"]')).toHaveText('Naruto');
  await expect(page.locator('[data-player-name="1"]')).toHaveText('Luffy');
  await expect(page.locator('#angle')).toHaveValue('1');
  await page.locator('#launch').click();
  await expect(page.locator('[data-player="1"]')).toBeDisabled();
  await expect(page.locator('#shuffle')).toBeDisabled();
});

test('dragging the real arena changes only the selected setup direction; after launch there is no steering', async ({
  page,
}) => {
  const canvas = page.locator('#arena'),
    box = (await canvas.boundingBox())!;
  const x = box.x + box.width * (190 / 720),
    y = box.y + box.height * (500 / 720);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator('#angle-value')).toHaveText('90°');
  await page.locator('#launch').click();
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.2);
  await page.keyboard.press('w');
  await page.keyboard.press('1');
  await expect(page.locator('#angle-value')).toHaveText('90°');
  await expect(page.locator('#phase')).toHaveText('In motion');
  await expect(page.locator('#energy')).toHaveText('100.0%');
});

test('2x playback advances simulation time faster; tab loss pauses without auto-resuming', async ({
  page,
}) => {
  await page.locator('[data-rate="2"]').click();
  await expect(page.locator('[data-rate="2"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#launch').click();
  await page.waitForTimeout(1400);
  await expect.poll(() => page.locator('#elapsed').textContent()).not.toBe('0:00');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.locator('#phase')).toHaveText('Taking a breather');
  const time = await page.locator('#elapsed').textContent();
  await page.waitForTimeout(500);
  await expect(page.locator('#elapsed')).toHaveText(time!);
  await expect(page.locator('#transport-note')).toContainText('Paused while you were away');
});

test('cached single-bundle app launches and physically bounces with browser networking disabled', async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#arena')).toBeVisible();
  await page.locator('#launch').click();
  await expect
    .poll(async () => Number(await page.locator('#contacts').textContent()))
    .toBeGreaterThan(0);
  await expect(page.locator('#energy')).toHaveText('100.0%');
});

test('denied storage does not prevent selecting and launching', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('storage denied');
      },
    });
  });
  await page.reload();
  await page.locator('[data-skin="luffy"]').click();
  await page.locator('#launch').click();
  await expect
    .poll(async () => Number(await page.locator('#contacts').textContent()))
    .toBeGreaterThan(0);
});

test('help opens as an accessible dismissible dialog and pauses the simulation', async ({
  page,
}) => {
  await page.locator('#launch').click();
  await page.locator('#help').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#phase')).toHaveText('Taking a breather');
  await page.getByRole('button', { name: 'Close guide' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.locator('#launch').click();
  await expect(page.locator('#phase')).toHaveText('In motion');
});

test('390px portrait layout fits the screen and touch-sized launch controls remain accessible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('h1')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.locator('#launch').scrollIntoViewIfNeeded();
  await expect(page.locator('#launch')).toBeInViewport();
  const box = (await page.locator('#launch').boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.locator('#launch').click();
  await expect
    .poll(async () => Number(await page.locator('#contacts').textContent()))
    .toBeGreaterThan(0);
});
