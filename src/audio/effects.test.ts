import { describe, expect, it } from 'vitest';
import { EFFECTS, renderEffect, SAMPLE_RATE } from './effects';

describe.each(EFFECTS)('sound effect %s', (name) => {
  const samples = renderEffect(name);

  it('can be heard and is never distorted', () => {
    const peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThanOrEqual(1);
    expect(samples.every(Number.isFinite)).toBe(true);
  });

  it('starts and ends silently, so that it does not click', () => {
    expect(Math.abs(samples[0]!)).toBeLessThan(0.05);
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.05);
  });

  it('is short', () => {
    expect(samples.length / SAMPLE_RATE).toBeLessThan(2);
  });
});
