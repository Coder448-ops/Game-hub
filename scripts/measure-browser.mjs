import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.BROWSER_PATH
    ? {
        executablePath: process.env.BROWSER_PATH,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      }
    : {}),
});
try {
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: 'no-preference',
    }),
    page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.TEST_URL || 'http://localhost:4190');
  await page.getByRole('button', { name: 'The lab', exact: true }).click();
  await page.locator('[data-config="count"]').selectOption('8');
  await page.locator('[data-config="mode"]').selectOption('sandbox');
  await page.locator('#preset').selectOption('ideal');
  await page.locator('#start').click();
  await page.waitForTimeout(1500);
  const samples = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const times = [];
        let previous = performance.now();
        const next = (now) => {
          times.push(now - previous);
          previous = now;
          if (times.length < 600) requestAnimationFrame(next);
          else resolve(times);
        };
        requestAnimationFrame(next);
      }),
  );
  const sorted = [...samples].sort((a, b) => a - b),
    mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const report = {
    environment:
      'Linux sandbox, headless Chromium, 1440x1000, 8 bodies, ideal preset, trails/particles/shake enabled, 600 RAF intervals; not target Windows hardware',
    userAgent: await page.evaluate(() => navigator.userAgent),
    samples: samples.length,
    meanFrameMs: mean,
    p50FrameMs: sorted[Math.floor(sorted.length * 0.5)],
    p95FrameMs: sorted[Math.floor(sorted.length * 0.95)],
    observedFramesPerSecond: 1000 / mean,
    visibleCounters: await page.locator('.live-strip').innerText(),
    errors,
  };
  await mkdir('test-results', { recursive: true });
  await writeFile('test-results/performance.json', JSON.stringify(report, null, 2));
  await page.screenshot({ path: 'test-results/performance-gameplay.png', fullPage: true });
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
