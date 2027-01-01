import type { Page } from '@playwright/test';
import type { SaveData } from '../src/app/save';
import type { SimState } from '../src/core';

/** Opens the start screen. Low quality: CI renders WebGL in software. */
export async function openGame(page: Page, query = ''): Promise<void> {
  await page.goto(`/?quality=low&seed=1&${query}`);
  await page.waitForSelector('body[data-ready=true]');
}

/** Opens the game and starts a dive in level 1, e.g. with `start=60`. */
export async function startGame(page: Page, query = ''): Promise<void> {
  await openGame(page, query);
  await page.getByTestId('dive-1').click();
}

/** Opens the game with a save, like a player who comes back. */
export async function openWithSave(page: Page, save: Partial<SaveData>, query = '') {
  await page.goto('/');
  await page.evaluate((data) => localStorage.setItem('deep-dive-save', data), JSON.stringify(save));
  await openGame(page, query);
}

export function getSave(page: Page): Promise<SaveData> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('deep-dive-save')!) as SaveData);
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
