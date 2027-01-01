import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { LEVEL_3, LEVELS, type LevelDef } from './level';
import { turnAt } from './rail';
import { createSim, stepSim } from './sim';
import { computeStats } from './stats';
import { createBot } from './testing/bot';
import { upgradeModifiers, type UpgradeLevels } from './upgrades';

/** Upgrades that players are expected to have when they get there. */
const EXPECTED: UpgradeLevels[] = [{}, {}, { health: 2, fireRate: 2, attack: 1 }];

function play(level: LevelDef, seed: number, upgrades: UpgradeLevels) {
  const sim = createSim(level, { seed, stats: computeStats(upgradeModifiers(upgrades)) });
  const bot = createBot();
  const limit = 5 * 60 * 60; // five minutes
  while (sim.state.status === 'playing' && sim.state.tick < limit) stepSim(sim, bot(sim));
  return sim.state;
}

describe.each([...LEVELS])('level $id', (level) => {
  it('lets no enemy appear during a turn or right before one (GDD §3.2)', () => {
    const { rail, spawns } = createSim(level);
    for (const { at } of spawns) expect(turnAt(rail, at, 10), `spawn at ${at}`).toBeNull();
  });

  it('ends to the right if it has a boss', () => {
    if (level.boss) expect(level.segments.at(-1)!.direction).toBe('right');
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

  it.each([1, 2, 3, 4, 5, 6])('can be won (test bot, seed %d)', (seed) => {
    const state = play(level, seed, EXPECTED[LEVELS.indexOf(level)]!);
    expect(state.status).toBe('won');
    expect(state.coinsCollected).toBeGreaterThan(60);
  });

  it('is lost by doing nothing', () => {
    const sim = createSim(level);
    const idle = { moveX: 0, moveY: 0, dragX: 0, dragY: 0 };
    while (sim.state.status === 'playing') stepSim(sim, idle);
    expect(sim.state.status).toBe('lost');
  });
});

it('upgrades noticeably help on level 3 (M2)', () => {
  const coins = (upgrades: UpgradeLevels) =>
    [2, 3, 4].reduce((sum, seed) => sum + play(LEVEL_3, seed, upgrades).coinsCollected, 0);
  // Coins measure how many enemies were defeated; the trails are the same for both.
  expect(coins({ health: 5, fireRate: 5, attack: 5 })).toBeGreaterThan(coins({}) * 1.2);
});
