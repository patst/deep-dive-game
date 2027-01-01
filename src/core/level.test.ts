import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { LEVEL_1 } from './level';
import { turnAt } from './rail';
import { createSim, stepSim } from './sim';
import { createBot } from './testing/bot';

describe.each([LEVEL_1])('level $id', (level) => {
  it('lets no enemy appear during a turn or right before one (GDD §3.2)', () => {
    const { rail, spawns } = createSim(level);
    for (const { at } of spawns) expect(turnAt(rail, at, 10), `spawn at ${at}`).toBeNull();
  });

  it('places everything inside the play area', () => {
    const { rail, spawns } = createSim(level);
    for (const { at, across } of [...spawns, ...level.coins, ...level.rocks]) {
      const sideways = Math.abs(Math.cos(createSim(level, { start: at }).state.camera.heading));
      const half = (sideways > 0.5 ? BALANCE.view.height : BALANCE.view.width) / 2;
      expect(Math.abs(across), `at ${at}`).toBeLessThanOrEqual(half);
      expect(at).toBeLessThan(rail.length);
    }
  });

  it('hides no coins inside rocks', () => {
    const { rocks, state } = createSim(level);
    for (const coin of state.coins) {
      for (const rock of rocks) {
        const gap = Math.hypot(coin.x - rock.x, coin.y - rock.y) - rock.radius;
        expect(gap, `coin at ${coin.until - 20}`).toBeGreaterThan(0.3);
      }
    }
  });

  it.each([1, 2, 3, 4, 5, 6])('can be won without upgrades (test bot, seed %d)', (seed) => {
    const sim = createSim(level, { seed });
    const bot = createBot();
    while (sim.state.status === 'playing') stepSim(sim, bot(sim));
    expect(sim.state.status).toBe('won');
    expect(sim.state.coinsCollected).toBeGreaterThan(60);
  });

  it('is lost by doing nothing', () => {
    const sim = createSim(level);
    const idle = { moveX: 0, moveY: 0, dragX: 0, dragY: 0 };
    while (sim.state.status === 'playing') stepSim(sim, idle);
    expect(sim.state.status).toBe('lost');
  });
});
