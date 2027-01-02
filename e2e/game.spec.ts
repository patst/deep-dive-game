import { expect, test } from '@playwright/test';
import { collectPageErrors, getSave, getState, openGame, openWithSave, startGame } from './helpers';

test('starts without errors, scrolls and fires', async ({ page, isMobile }) => {
  const errors = collectPageErrors(page);
  await startGame(page);
  await expect(page.getByTestId('hint')).toContainText(isMobile ? 'Finger' : 'Pfeiltasten');
  await expect.poll(async () => (await getState(page)).distance).toBeGreaterThan(3);
  expect((await getState(page)).bullets.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('steers with the keys', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await startGame(page);
  const before = (await getState(page)).sub;
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => (await getState(page)).sub.oy).toBeGreaterThan(before.oy + 3);
  await page.keyboard.up('ArrowUp');
  expect((await getState(page)).sub.ox).toBeCloseTo(before.ox);
});

test('steers by dragging with a finger or the mouse', async ({ page, isMobile }) => {
  await startGame(page);
  const before = (await getState(page)).sub;
  const from = { x: 200, y: 200 };
  const to = { x: 280, y: 160 };
  if (isMobile) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: object[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points as never });
    await send('touchStart', [{ ...from, id: 1 }]);
    await send('touchMove', [{ x: 240, y: 180, id: 1 }]);
    await send('touchMove', [{ ...to, id: 1 }]);
    await send('touchEnd', []);
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();
  }
  await expect.poll(async () => (await getState(page)).sub.ox).toBeGreaterThan(before.ox + 1);
  expect((await getState(page)).sub.oy).toBeGreaterThan(before.oy + 0.5);
});

test('turns from sideways to downwards', async ({ page }) => {
  await startGame(page, 'start=144');
  await expect(page.getByTestId('hint')).toHaveText('↓ Abtauchen!');
  await expect
    .poll(async () => (await getState(page)).camera.heading, { timeout: 15_000 })
    .toBeCloseTo(-Math.PI / 2);
  const before = (await getState(page)).camera;
  await expect.poll(async () => (await getState(page)).camera.y).toBeLessThan(before.y - 1);
  expect((await getState(page)).camera.x).toBeCloseTo(before.x);
});

test('keeps the coins after a loss and a reload', async ({ page }) => {
  await startGame(page, 'start=180&health=1');
  await expect(page.getByTestId('panel-lost')).toBeVisible({ timeout: 25_000 });
  const { coinsCollected } = await getState(page);
  expect(coinsCollected).toBeGreaterThan(0);
  expect((await getSave(page)).coins).toBe(coinsCollected);
  await openGame(page);
  await expect(page.getByTestId('purse')).toHaveText(String(coinsCollected));
});

test('winning level 1 explains the shop and opens level 2', async ({ page }) => {
  await openGame(page, 'start=403');
  await expect(page.getByTestId('dive-2')).toBeDisabled();
  await expect(page.getByTestId('shop')).toHaveCount(0);
  await page.getByTestId('dive-1').click();
  await expect(page.getByTestId('panel-won')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('menu').click();
  await expect(page.getByTestId('panel-feature')).toContainText('Werft');
  await page.getByTestId('feature-open').click();
  await expect(page.getByTestId('upgrade-health')).toBeVisible();
  await expect(page.getByTestId('upgrade-attack')).toHaveCount(0);
  await page.getByTestId('back').click();
  await expect(page.getByTestId('panel-map')).toBeVisible(); // explained only once
  await page.getByTestId('dive-2').click();
  await expect.poll(async () => (await getState(page)).tick).toBeGreaterThan(5);
});

test('an upgrade costs coins, lasts and changes the boat', async ({ page }) => {
  await openWithSave(page, { version: 5, coins: 100, seen: ['shop'] });
  await page.getByTestId('shop').click();
  const buy = page.getByTestId('buy-health');
  expect((await buy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await buy.click();
  await expect(page.getByTestId('purse')).toHaveText('40');
  await expect(buy).toBeDisabled();
  await openGame(page);
  await expect(page.getByTestId('purse')).toHaveText('40');
  await page.getByTestId('dive-1').click();
  await expect(page.getByTestId('health')).toHaveText('♥♥♥♥');
});

test('explains a new enemy once', async ({ page }) => {
  await openWithSave(page, { version: 5, seen: ['tip:fish', 'tip:rock'] }, 'start=50');
  await page.getByTestId('dive-1').click();
  await expect(page.getByTestId('hint')).toContainText('Seeminen', { timeout: 15_000 });
  expect((await getSave(page)).seen).toContain('tip:mine');
});

const BOSS_READY = {
  version: 5,
  levelsWon: ['reef-and-trench', 'chimney'],
  upgrades: { attack: 5, fireRate: 5 },
  seen: ['shop', 'attack'],
} as const;

test('the first victory over the boss gives a skill point', async ({ page }) => {
  test.slow();
  const save = { ...BOSS_READY, levelsWon: [...BOSS_READY.levelsWon], seen: [...BOSS_READY.seen] };
  await openWithSave(page, save, 'start=9999&health=30');
  await expect(page.getByTestId('skill-points')).toHaveCount(0);
  await page.getByTestId('dive-3').click();
  await expect(page.getByTestId('boss')).toContainText('Anglerfisch');
  await expect(page.getByTestId('hint')).toContainText('Angel');
  await expect(page.getByTestId('panel-won')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('panel-won')).toContainText('1 Fähigkeitspunkt');
  expect((await getSave(page)).bossesDefeated).toEqual(['anglerfish']);
  await page.getByTestId('menu').click();
  // The new feature is explained, and the point can be used right away.
  await expect(page.getByTestId('panel-feature')).toContainText('Fähigkeiten');
  await page.getByTestId('feature-open').click();
  await expect(page.getByTestId('skill-points')).toHaveText('✦ 1');
  await page.getByTestId('take-shield').click();
  await expect(page.getByTestId('take-sonar')).toBeDisabled();
  await page.getByTestId('take-shield').click();
  await page.getByTestId('take-sonar').click();
  expect((await getSave(page)).skills).toEqual(['sonar']);
});

test('a later victory over the boss gives coins, but no skill point', async ({ page }) => {
  test.slow();
  const levelsWon = [...BOSS_READY.levelsWon, 'deep-sea'];
  const save = { ...BOSS_READY, levelsWon, seen: [...BOSS_READY.seen, 'skills'] };
  await openWithSave(page, { ...save, bossesDefeated: ['anglerfish'] }, 'start=9999&health=30');
  await page.getByTestId('dive-3').click();
  await expect(page.getByTestId('panel-won')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('panel-won')).toContainText('60 Münzen');
  await expect(page.getByTestId('panel-won')).not.toContainText('Fähigkeitspunkt');
  const { coinsCollected } = await getState(page);
  expect((await getSave(page)).coins).toBe(coinsCollected + 60);
  await page.getByTestId('menu').click();
  await expect(page.getByTestId('skill-points')).toHaveText('✦ 1');
});

for (const [i, id] of (['seeker', 'shield', 'sonar'] as const).entries()) {
  test(`uses a skill by touch and keyboard: ${id}`, async ({ page, isMobile }) => {
    const seen = ['shop', 'skills'];
    await openWithSave(page, { version: 5, bossesDefeated: ['anglerfish'], skills: [id], seen });
    await page.getByTestId('dive-1').click();
    await expect(page.getByTestId('hint')).toContainText(isMobile ? 'Tippe' : 'Leertaste');
    const button = page.getByTestId(`skill-${id}`);
    await expect(button).toHaveClass(/ready/);
    const charging = async () => (await getState(page)).skills[0]!.left;
    expect(await charging()).toBe(0);
    if (isMobile) await button.tap();
    else await page.keyboard.press(i === 0 ? 'Space' : 'Digit1');
    await expect.poll(charging).toBeGreaterThan(0);
    await expect(button).not.toHaveClass(/ready/);
    if (id === 'shield') expect((await getState(page)).shield).toBeGreaterThan(0);
  });
}

test('a skill can be used with one finger while the other one steers', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'touch');
  const seen = ['shop', 'skills'];
  await openWithSave(page, {
    version: 5,
    bossesDefeated: ['anglerfish'],
    skills: ['shield'],
    seen,
  });
  await page.getByTestId('dive-1').click();
  const box = (await page.getByTestId('skill-shield').boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  const second = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 };
  const before = (await getState(page)).sub;
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: object[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points as never });
  await send('touchStart', [{ x: 200, y: 200, id: 1 }]);
  await send('touchStart', [{ x: 200, y: 200, id: 1 }, second]);
  await send('touchMove', [{ x: 240, y: 180, id: 1 }, second]);
  await send('touchMove', [{ x: 280, y: 160, id: 1 }, second]);
  await send('touchEnd', []);
  await expect.poll(async () => (await getState(page)).shield).toBeGreaterThan(0);
  await expect.poll(async () => (await getState(page)).sub.ox).toBeGreaterThan(before.ox + 1);
});

test('pauses, resumes and quits without losing coins', async ({ page }) => {
  await startGame(page);
  const pause = page.getByTestId('pause');
  expect((await pause.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await expect
    .poll(async () => (await getState(page)).coinsCollected, { timeout: 15_000 })
    .toBeGreaterThan(0);
  await pause.click();
  const { tick } = await getState(page);
  await page.waitForTimeout(300);
  expect((await getState(page)).tick).toBe(tick);
  await page.getByTestId('resume').click();
  await expect.poll(async () => (await getState(page)).tick).toBeGreaterThan(tick);
  await pause.click();
  const { coinsCollected } = await getState(page);
  await page.getByTestId('quit').click();
  await expect(page.getByTestId('panel-map')).toBeVisible();
  expect((await getSave(page)).coins).toBe(coinsCollected);
});

test('keeps the coins when the page is closed during a dive', async ({ page }) => {
  await startGame(page);
  await expect
    .poll(async () => (await getState(page)).coinsCollected, { timeout: 15_000 })
    .toBeGreaterThan(0);
  await page.reload();
  expect((await getSave(page)).coins).toBeGreaterThan(0);
});

test('shows the frame rate with the bullet test load', async ({ page }) => {
  await startGame(page, 'bullets=300');
  await expect(page.getByTestId('load')).toContainText('Bilder/s', { timeout: 15_000 });
  const { bullets } = await getState(page);
  expect(bullets.filter((b) => b.kind === 'test')).toHaveLength(300);
});

test('pauses in portrait on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await startGame(page);
  await page.setViewportSize({ width: 412, height: 839 });
  await expect(page.getByTestId('rotate')).toBeVisible();
  const { tick } = await getState(page);
  await page.waitForTimeout(300);
  expect((await getState(page)).tick).toBe(tick);
  await page.setViewportSize({ width: 839, height: 412 });
  await expect(page.getByTestId('rotate')).toBeHidden();
  await expect.poll(async () => (await getState(page)).tick).toBeGreaterThan(tick);
});

test('shows how much of the level is done, and the boss instead at the end', async ({ page }) => {
  await openWithSave(page, {
    version: 5,
    levelsWon: ['reef-and-trench', 'chimney'],
    seen: ['shop', 'attack'],
  });
  await page.getByTestId('dive-1').click();
  const way = page.getByTestId('way');
  const done = async () => Number(await way.getAttribute('aria-valuenow'));
  expect(await done()).toBeLessThan(5);
  await expect(page.getByTestId('way-goal')).toHaveText('🏁');
  const before = await done();
  await expect.poll(done, { timeout: 15_000 }).toBeGreaterThan(before);

  await openGame(page, 'start=9999&health=8');
  await page.getByTestId('dive-3').click();
  await expect(page.getByTestId('boss')).toBeVisible();
  await expect(way).toBeHidden();
});

test('plays sound from the first tap on, and remembers that it is off', async ({ page }) => {
  const sound = () => page.evaluate(() => window.__dive!.getSound());
  await openGame(page);
  expect((await sound()).running).toBe(false);
  await page.getByTestId('dive-1').click();
  await expect.poll(async () => (await sound()).running).toBe(true);
  await expect.poll(async () => (await sound()).played).toBeGreaterThan(2);

  await page.getByTestId('pause').click();
  await page.getByTestId('sound').click();
  await expect(page.getByTestId('sound')).toContainText('Ton aus');
  await expect.poll(async () => (await sound()).running).toBe(false);
  expect((await getSave(page)).muted).toBe(true);

  await openGame(page);
  await page.getByTestId('dive-1').click();
  await expect.poll(async () => (await getState(page)).distance).toBeGreaterThan(2);
  expect((await sound()).running).toBe(false);
});

test('can be played without a connection after the first visit', async ({ page, context }) => {
  await openGame(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  const errors = collectPageErrors(page);
  await openGame(page);
  await page.getByTestId('dive-1').click();
  await expect.poll(async () => (await getState(page)).distance).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});
