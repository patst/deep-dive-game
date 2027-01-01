import { expect, it } from 'vitest';
import { createSim, LEVEL_1, LEVEL_3, stepSim } from '../core';
import { tipInView, tipKey } from './tips';

it('explains each new thing once, when it comes into view (GDD §5.2)', () => {
  const sim = createSim(LEVEL_1);
  sim.state.sub.health = 99;
  const seen: string[] = [];
  while (sim.state.status === 'playing') {
    stepSim(sim, { moveX: 0, moveY: 0, dragX: 0, dragY: 0 });
    const tip = tipInView(sim, seen);
    if (tip) seen.push(tipKey(tip));
  }
  expect(seen).toEqual(['tip:fish', 'tip:mine', 'tip:rock', 'tip:puffer']);
});

it('explains the boss when it shows up (GDD §4.3)', () => {
  const sim = createSim(LEVEL_3, { start: Infinity });
  while (!tipInView(sim, [])) stepSim(sim, { moveX: 0, moveY: 0, dragX: 0, dragY: 0 });
  expect(tipInView(sim, [])).toBe('boss');
});
