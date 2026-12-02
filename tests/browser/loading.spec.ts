import { test, expect } from '@playwright/test';

async function launch(page: import('@playwright/test').Page) {
  await page.locator('.game-cover[data-launch="anime-ball"]').click();
  await page.locator('#review-controls').click();
  await page.locator('#start-match').click();
}

test.describe('failed game downloads', () => {
  test.use({ serviceWorkers: 'block' });

  test('a missing lazy chunk reloads once to a usable current build without clearing saves', async ({
    page,
  }) => {
    let blocked = false;
    await page.route('**/assets/GameSession-*.js', async (route) => {
      if (!blocked) {
        blocked = true;
        await route.abort();
      } else await route.continue();
    });
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('load-regression-progress', 'preserved'));
    await launch(page);
    await expect(page.locator('.game-cover[data-launch="anime-ball"]')).toBeVisible();
    expect(blocked).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('load-regression-progress'))).toBe(
      'preserved',
    );
    await launch(page);
    await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
    await expect(page.locator('#game-pause')).toBeVisible();
  });

  test('persistent download failure offers recovery instead of silently closing the game or reload looping', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => sessionStorage.setItem('nexus-chunk-reload', String(Date.now())));
    await page.route('**/assets/GameSession-*.js', (route) => route.abort());
    await launch(page);
    await expect(page.getByRole('heading', { name: 'The game could not load.' })).toBeVisible();
    await expect(page.locator('#reload-game')).toBeVisible();
    await page.locator('#load-back').click();
    await expect(page.locator('.game-cover[data-launch="anime-ball"]')).toBeVisible();
    await page.unroute('**/assets/GameSession-*.js');
    await page.reload();
    await launch(page);
    await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
  });
});

test('worker activation retains old lazy chunks, prefers current assets and refreshes stale navigation', async ({
  page,
}) => {
  // Seed a previous build before the new worker activates, as happens on redeploy.
  await page.addInitScript(() => {
    (window as any).oldCacheReady = caches.open('nexus-old-open-tab').then(async (cache) => {
      await cache.put(
        './assets/old-game-chunk.js',
        new Response('export const oldGame = true;', {
          headers: { 'Content-Type': 'text/javascript' },
        }),
      );
      await cache.put('./index.html', new Response('STALE OLD HOMEPAGE'));
      await cache.put('./assets/spheres/gojo.svg', new Response('STALE ART'));
    });
  });
  await page.goto('/');
  await page.evaluate(async () => {
    await (window as any).oldCacheReady;
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const result = await page.evaluate(async () => ({
    old: await (await fetch('./assets/old-game-chunk.js')).text(),
    art: await (await fetch('./assets/spheres/gojo.svg')).text(),
  }));
  expect(result.old).toContain('export const oldGame = true');
  expect(result.art).toContain('<clipPath');
  await page.reload();
  await expect(page.locator('.game-cover[data-launch="anime-ball"]')).toBeVisible();
  await launch(page);
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
});
