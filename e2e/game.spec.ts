import { expect, test } from '@playwright/test';
import { collectPageErrors, getState, startGame } from './helpers';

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
  await startGame(page, 'start=64');
  await expect(page.getByTestId('hint')).toHaveText('↓ Abtauchen!');
  await expect
    .poll(async () => (await getState(page)).camera.heading, { timeout: 15_000 })
    .toBeCloseTo(-Math.PI / 2);
  const before = (await getState(page)).camera;
  await expect.poll(async () => (await getState(page)).camera.y).toBeLessThan(before.y - 1);
  expect((await getState(page)).camera.x).toBeCloseTo(before.x);
});

test('reaches the goal and can dive again', async ({ page }) => {
  await startGame(page, 'start=219');
  const again = page.getByTestId('again');
  await expect(again).toBeVisible({ timeout: 15_000 });
  expect((await again.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await again.click();
  await expect(again).toBeHidden();
  expect((await getState(page)).distance).toBeLessThan(50);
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
