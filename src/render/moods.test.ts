import { expect, it } from 'vitest';
import { LEVELS } from '../core';
import { ENEMY_SHOT, moodOf } from './moods';

const channels = (color: number) => [color >> 16, (color >> 8) & 255, color & 255] as const;

it('gives every level its own colours', () => {
  expect(new Set(LEVELS.map(moodOf)).size).toBe(LEVELS.length);
});

it('has no plants in the colour of enemy shots', () => {
  const shot = channels(ENEMY_SHOT);
  for (const level of LEVELS) {
    const { weed, coral } = moodOf(level);
    for (const color of [...weed, ...coral]) {
      const distance = Math.hypot(...channels(color).map((c, i) => c - shot[i]!));
      expect(distance, `#${color.toString(16)} in ${level.id}`).toBeGreaterThan(75);
    }
  }
});
