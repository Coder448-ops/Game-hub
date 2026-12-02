import { test, expect, type Page } from '@playwright/test';
import { abilityDatabase } from '../../src/database/catalog';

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
  const before = await page.evaluate(() => Date.now());
  await page.keyboard.press('Escape');
  await expect(page.getByText('Battle paused.')).toBeVisible();
  await expect
    .poll(async () => (await checkpoint(page, id))?.updated ?? 0)
    .toBeGreaterThanOrEqual(before);
  return checkpoint(page, id);
}

// Install deterministic geometry through the real, validated checkpoint/resume UI.
// Inputs, fixed-step simulation, rendering and HUD updates still run in the browser.
async function prepareTechniqueArena(page: Page) {
  const record = await pausedRecord(page, 'anime-breakout');
  await page.locator('#leave-match').click();
  await page.locator('#confirm-exit').click();
  record.data.balls = [{ id: 20001, x: 537, y: 370, vx: 0, vy: 60, life: -1 }];
  record.data.bricks = [
    { id: 10001, x: 500, y: 200, w: 74, h: 23, hp: 100, maxHp: 100, row: 0 },
    { id: 10002, x: 900, y: 200, w: 74, h: 23, hp: 100, maxHp: 100, row: 0 },
  ];
  record.data.nextId = 30000;
  record.data.stageTotal = 2;
  record.data.paddle.x = 537;
  record.data.launched = true;
  record.data.boss = { x: 560, hp: 0, maxHp: 0, fire: 2 };
  record.data.message = '';
  record.data.messageTime = 0;
  await page.evaluate(async (record) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('nexus-rebuild-checkpoints', 1);
      r.onsuccess = () => resolve(r.result);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('runs', 'readwrite');
      tx.objectStore('runs').put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, record);
  await page.locator('.game-cover[data-launch="anime-breakout"]').click();
  await page.locator('#resume-checkpoint').click();
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('[data-energy]')).toHaveText('100 ENERGY');
}
// Read the rendered canvas, not an engine flag or draw-call spy. Track the maximum
// across frames so a narrow, fast projectile cannot slip between Playwright polls.
async function watchTechniquePixels(page: Page, color: string, region = { y: 90, height: 515 }) {
  return page.evaluate(
    ({ color, region }) => {
      const rgb = color.match(/[0-9a-f]{2}/gi)!.map((h) => parseInt(h, 16));
      const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
      const ctx = canvas.getContext('2d')!;
      const count = () => {
        const data = ctx.getImageData(52, region.y, 1016, region.height).data;
        let n = 0;
        for (let i = 0; i < data.length; i += 4)
          if (
            Math.abs(data[i] - rgb[0]) < 9 &&
            Math.abs(data[i + 1] - rgb[1]) < 9 &&
            Math.abs(data[i + 2] - rgb[2]) < 9
          )
            n++;
        return n;
      };
      const baseline = count();
      const observation = { max: baseline, baseline, active: true };
      (window as any).__techniquePixels = observation;
      const sample = () => {
        if (!observation.active) return;
        observation.max = Math.max(observation.max, count());
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      return baseline;
    },
    { color, region },
  );
}
async function expectCastHud(page: Page, slot: number, id: string) {
  const a = abilityDatabase[id],
    button = page.locator(`[data-slot="${slot}"][data-player="0"]`);
  await expect(button).toHaveClass(/cooling/);
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button.locator('b')).toBeVisible();
  const cooldown = Number(await button.locator('b').textContent());
  expect(cooldown).toBeGreaterThan(a.cooldown - 1);
  expect(cooldown).toBeLessThanOrEqual(a.cooldown);
  const energy = Number((await page.locator('[data-energy]').innerText()).split(' ')[0]);
  expect(energy).toBeGreaterThanOrEqual(100 - a.cost);
  expect(energy).toBeLessThanOrEqual(102 - a.cost);
}

test('launcher, roster filters, technique details and favorites', async ({ page }) => {
  await expect(page.locator('.game-card')).toHaveCount(2);
  await page.locator('[data-fav="anime-ball"]').click();
  await page.locator('.sidebar [data-page="Favorites"]').click();
  await expect(page.locator('.game-card')).toHaveCount(1);
  await page.reload();
  await page.locator('.sidebar [data-page="Character Roster"]').click();
  await expect(page.locator('.character-card')).toHaveCount(63);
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
  await expect(page.locator('.global-roster-summary h2')).toContainText('0 / 45');
  await expect(page.locator('.global-research details')).toHaveCount(4);
  await page.locator('#franchise-filter').selectOption('Re:Zero − Starting Life in Another World');
  await expect(page.locator('.character-card')).toHaveCount(5);
  await expect(page.locator('.global-research details')).toHaveCount(0);
  await expect(page.locator('.global-research img')).toHaveCount(0);
  await expect(page.locator('.global-research button')).toHaveCount(0);
  await page.locator('.character-card').filter({ hasText: 'Natsuki Subaru' }).click();
  await expect(page.locator('.profile-modal')).toContainText('Return by Death');
  await page.keyboard.press('Escape');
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
  await expect(page.locator('.global-roster-summary h2')).toContainText('0 / 45');
  expect(externalImages).toEqual([]);
  await context.setOffline(false);
});

for (const [character, ability] of [
  ['yuji', 'yuji:divergent-fist'],
  ['megumi', 'megumi:divine-dogs'],
]) {
  test(`JJK ${character}: selected kit executes in the offline browser build`, async ({
    page,
    context,
  }) => {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise<void>((resolve) =>
          navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
            once: true,
          }),
        );
    });
    await context.setOffline(true);
    await page.reload();
    await page.locator('.game-cover[data-launch="anime-breakout"]').click();
    await page.locator(`[data-pick="${character}"]`).click();
    if (character === 'megumi')
      await expect(page.locator('.preview-abilities')).toContainText('Divine Dog: Totality');
    await page.locator('#review-controls').click();
    await page.locator('#start-match').click();
    await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
    await page.keyboard.press('1'); // serve
    // Let the fixed-step loop consume the serve edge before pressing the same key again.
    await page.waitForTimeout(100);
    await page.keyboard.press('1'); // selected technique, edge-triggered
    await expect(page.locator('[data-slot="0"][data-player="0"]')).toHaveClass(/cooling/);
    await expectCastHud(page, 0, ability);
    const record = await pausedRecord(page, 'anime-breakout');
    expect(record.data.character).toBe(character);
    expect(record.data.lastAbility).toBe(ability);
    expect(record.data.cooldowns[0]).toBeGreaterThan(0);
    expect(record.data.casts.filter((id: string) => id === ability)).toHaveLength(1);
    if (character === 'megumi') expect(record.data.balls).toHaveLength(2);
    await context.setOffline(false);
  });
}

for (const [character, slot, ability] of [
  ['cha-hae-in', 0, 'cha-hae-in:sword-dance'],
  ['choi-jong-in', 0, 'choi-jong-in:flame-spear'],
  ['baek-yoonho', 1, 'baek-yoonho:eyes-of-the-beast'],
  ['igris', 1, 'igris:ruler-s-hand'],
  ['subaru', 0, 'subaru:shamak'],
  ['emilia', 1, 'emilia:huma'],
  ['rem', 0, 'rem:morningstar'],
  ['ram', 0, 'ram:fura'],
  ['beatrice', 0, 'beatrice:minya'],
  ['power', 0, 'power:blood-spear'],
  ['aki-hayakawa', 1, 'aki-hayakawa:future-devil-contract'],
  ['himeno', 0, 'himeno:ghost-devil-contract'],
  ['kishibe', 0, 'kishibe:knife-throw'],
] as const) {
  test(`${character}: actual browser cast renders and resumes the owned Breakout kit`, async ({
    page,
  }) => {
    await page.locator('.game-cover[data-launch="anime-breakout"]').click();
    await page.locator(`[data-pick="${character}"]`).click();
    await page.locator('#review-controls').click();
    await page.locator('#start-match').click();
    await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
    await prepareTechniqueArena(page);
    const color =
      character === 'rem'
        ? '#7c92ad'
        : character === 'igris'
          ? '#ab8dff'
          : character === 'subaru'
            ? '#c2b3dc'
            : character === 'baek-yoonho' || character === 'aki-hayakawa'
              ? '#f0ddb0'
              : character === 'himeno'
                ? '#769b9a' // Semi-transparent Ghost outline composited over the arena.
                : abilityDatabase[ability].color;
    const damaging = [
      'cha-hae-in',
      'choi-jong-in',
      'rem',
      'ram',
      'beatrice',
      'power',
      'kishibe',
    ].includes(character);
    const barPixel = () =>
      page
        .locator('#game-canvas')
        .evaluate((canvas: HTMLCanvasElement) =>
          Array.from(canvas.getContext('2d')!.getImageData(570, 201, 1, 1).data),
        );
    await expect.poll(barPixel).toEqual([166, 140, 237, 255]);
    // Traveling-weapon pixels must appear below the block rows, before any
    // target-centered explosion or paddle cast ring can satisfy it instead.
    const traveling = ['choi-jong-in', 'rem', 'ram', 'beatrice', 'power', 'kishibe'].includes(
      character,
    );
    const region = traveling
      ? { y: 300, height: 190 }
      : character === 'emilia'
        ? { y: 485, height: 25 }
        : character === 'himeno'
          ? { y: 350, height: 150 }
          : character === 'baek-yoonho' || character === 'aki-hayakawa'
            ? { y: 553, height: 50 }
            : character === 'subaru'
              ? { y: 505, height: 18 }
              : { y: 150, height: 150 };
    const baseline = await watchTechniquePixels(page, color, region);
    // Click the actual owned HUD control. Unit tests separately cover keyboard edges.
    await page.locator(`[data-slot="${slot}"][data-player="0"]`).click();
    await expectCastHud(page, slot, ability);
    await expect
      .poll(() => page.evaluate(() => (window as any).__techniquePixels.max), { timeout: 2500 })
      .toBeGreaterThan(baseline + 30);
    await page.evaluate(() => {
      (window as any).__techniquePixels.active = false;
    });
    if (damaging) {
      // The HP bar's formerly filled right edge must visibly empty after the hit.
      await expect
        .poll(
          async () => {
            const p = await barPixel();
            return p[0] < 120 && p[2] < 180;
          },
          { timeout: 2500 },
        )
        .toBe(true);
    }
    const record = await pausedRecord(page, 'anime-breakout');
    expect(record.data.character).toBe(character);
    if (damaging) {
      expect(record.data.bricks.find((b: any) => b.id === 10001).hp).toBe(
        100 - abilityDatabase[ability].damage,
      );
      expect(record.data.bricks.find((b: any) => b.id === 10002).hp).toBe(100);
    }

    expect(record.data.lastAbility).toBe(ability);
    expect(record.data.casts.filter((id: string) => id === ability)).toHaveLength(1);
    expect(record.data.cooldowns[slot]).toBeGreaterThan(0);
    if (character === 'emilia') expect(record.data.shields[0].hits).toBe(3);
    if (character === 'subaru') {
      expect(record.data.stageLoop).not.toBeNull();
      expect(record.data.loopUsed).toBe(false);
    }
    await page.locator('#leave-match').click();
    await page.locator('#confirm-exit').click();
    await page.locator('.game-cover[data-launch="anime-breakout"]').click();
    await expect(page.locator('#resume-checkpoint')).toBeVisible();
    await page.locator('#resume-checkpoint').click();
    await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
    const resumed = await pausedRecord(page, 'anime-breakout');
    expect(resumed.data.character).toBe(character);
    expect(resumed.data.casts).toContain(ability);
    expect(resumed.data.time).toBeGreaterThanOrEqual(record.data.time);
  });
}

test('owned cooldown visibly counts down, rejects repeated UI clicks, expires and allows another real cast', async ({
  page,
}) => {
  await page.locator('.game-cover[data-launch="anime-breakout"]').click();
  await page.locator('[data-pick="kishibe"]').click();
  await page.locator('#review-controls').click();
  await page.locator('#start-match').click();
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
  await prepareTechniqueArena(page);
  const button = page.locator('[data-slot="0"][data-player="0"]'),
    timer = button.locator('b');
  await button.click();
  await expectCastHud(page, 0, 'kishibe:knife-throw');
  const first = Number(await timer.textContent());
  // Playwright otherwise waits for aria-disabled to clear before issuing a click.
  // Force dispatch here to exercise immediate repeated user presses during cooldown.
  await button.click({ force: true });
  await button.click({ force: true });
  await expect.poll(async () => Number(await timer.textContent())).toBeLessThan(first - 0.2);
  const record = await pausedRecord(page, 'anime-breakout');
  expect(record.data.casts).toEqual(['kishibe:knife-throw']);
  expect(record.data.energy).toBeGreaterThanOrEqual(80);
  expect(record.data.energy).toBeLessThan(90);
  await page.locator('#resume-match').click();
  await expect(timer).toBeHidden({ timeout: 8500 });
  await expect(button).toHaveAttribute('aria-disabled', 'false');
  await expect(button).not.toHaveClass(/cooling/);
  await expect(page.locator('[data-energy]')).toHaveText('100 ENERGY');
  await button.click();
  await expectCastHud(page, 0, 'kishibe:knife-throw');
  expect((await pausedRecord(page, 'anime-breakout')).data.casts).toEqual([
    'kishibe:knife-throw',
    'kishibe:knife-throw',
  ]);
});

test('Power’s insufficient-blood cast is visibly unavailable and keyboard attempts cannot spend energy or start a cooldown', async ({
  page,
}) => {
  await page.locator('.game-cover[data-launch="anime-breakout"]').click();
  await page.locator('[data-pick="power"]').click();
  await page.locator('#review-controls').click();
  await page.locator('#start-match').click();
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
  // Checkpoint fixture only supplies starting resources; no ability is pre-applied.
  const record = await pausedRecord(page, 'anime-breakout');
  await page.locator('#leave-match').click();
  await page.locator('#confirm-exit').click();
  record.data.bloodReserve = 11;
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
  await page.locator('.game-cover[data-launch="anime-breakout"]').click();
  await page.locator('#resume-checkpoint').click();
  await expect(page.locator('#game-canvas')).toHaveAttribute('tabindex', '0');
  const button = page.locator('[data-slot="0"][data-player="0"]');
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).toHaveAttribute('title', /BLOOD SPEAR · NEED 12 BLOOD/);
  await expect(button.locator('b')).toBeHidden();
  await page.keyboard.press('1'); // Serve without granting a cast.
  await page.waitForTimeout(100);
  await page.keyboard.press('1'); // Insufficient-blood attempt through real input.
  await page.waitForTimeout(100);
  await expect(page.locator('[data-energy]')).toHaveText('100 ENERGY');
  await expect(button.locator('b')).toBeHidden();
  const rejected = await pausedRecord(page, 'anime-breakout');
  expect(rejected.data.bloodReserve).toBe(11);
  expect(rejected.data.cooldowns[0]).toBe(0);
  expect(rejected.data.casts).toEqual([]);
  expect(rejected.data.techniqueShots).toEqual([]);
  expect(rejected.data.bricks).toEqual(record.data.bricks);
});

test('a non-admitted profile opens its playable Breakout kit, never silently replaces it with Gojo', async ({
  page,
}) => {
  await page.locator('.sidebar [data-page="Character Roster"]').click();
  await page.locator('[data-character-info="rem"]').click();
  await page.locator('#profile-play').click();
  await expect(page.locator('.setup-heading h2')).toHaveText('Anime Breakout');
  await expect(page.locator('.fighter-preview h3')).toHaveText('Rem');
  await expect(page.locator('.preview-abilities')).toContainText('Morningstar');
});
