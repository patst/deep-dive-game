import type { Page } from '@playwright/test';
import type { SimState } from '../src/core';

/** Opens the game, e.g. with `start=60`. Low quality: CI renders WebGL in software. */
export async function startGame(page: Page, query = ''): Promise<void> {
  await page.goto(`/?quality=low&${query}`);
  await page.waitForSelector('body[data-ready=true]');
}

export function getState(page: Page): Promise<SimState> {
  return page.evaluate(() => window.__dive!.getState());
}

export function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}
