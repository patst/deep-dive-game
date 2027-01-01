import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import type { LevelDef } from './level';
import { createSim, stepSim, type Sim, type TickInput } from './sim';
import { computeStats } from './stats';

/** Empty water: right 0–70, down 89–144, right again until 223. */
const TEST_DIVE: LevelDef = {
  id: 'test',
  startDepth: 10,
  toughness: 1,
  segments: [
    { direction: 'right', length: 70 },
    { direction: 'down', length: 55 },
    { direction: 'right', length: 60 },
  ],
  spawns: [],
  rocks: [],
  coins: [],
};

const IDLE: TickInput = { moveX: 0, moveY: 0, dragX: 0, dragY: 0 };
const run = (sim: Sim, ticks: number, input: Partial<TickInput> = {}) => {
  for (let i = 0; i < ticks; i++) stepSim(sim, { ...IDLE, ...input });
};
const seconds = (s: number) => Math.round(s / BALANCE.tickSeconds);

describe('steering (GDD §3.3)', () => {
  it('stays in place relative to the camera without input', () => {
    const sim = createSim(TEST_DIVE);
    const { ox, oy } = sim.state.sub;
    run(sim, 60);
    expect(sim.state.sub.ox).toBeCloseTo(ox);
    expect(sim.state.sub.oy).toBeCloseTo(oy);
    expect(sim.state.camera.x).toBeCloseTo(BALANCE.rail.scrollSpeed);
  });

  it('moves with the keys, and not faster on diagonals', () => {
    const straight = createSim(TEST_DIVE);
    run(straight, 12, { moveX: 1 });
    const diagonal = createSim(TEST_DIVE);
    run(diagonal, 12, { moveX: 1, moveY: 1 });
    const start = createSim(TEST_DIVE).state.sub;
    const moved = (sim: Sim) =>
      Math.hypot(sim.state.sub.ox - start.ox, sim.state.sub.oy - start.oy);
    expect(moved(straight)).toBeCloseTo(BALANCE.sub.keySpeed * 12 * BALANCE.tickSeconds);
    expect(moved(diagonal)).toBeCloseTo(moved(straight));
  });

  it('follows a drag by exactly its length, at a limited speed', () => {
    const sim = createSim(TEST_DIVE);
    const { ox } = sim.state.sub;
    run(sim, 1, { dragX: 10 });
    expect(sim.state.sub.ox - ox).toBeCloseTo(BALANCE.sub.dragSpeed * BALANCE.tickSeconds);
    run(sim, 60);
    expect(sim.state.sub.ox - ox).toBeCloseTo(10);
  });

  it('never leaves the play area, in any scroll direction', () => {
    for (const start of [0, 70, 100]) {
      for (const [moveX, moveY] of [
        [1, 1],
        [-1, -1],
      ] as const) {
        const sim = createSim(TEST_DIVE, { start });
        run(sim, 180, { moveX, moveY, dragX: moveX, dragY: moveY });
        const { sub, camera } = sim.state;
        const { width, height } = BALANCE.view;
        expect(Math.abs(sub.x - camera.x)).toBeCloseTo(width / 2 - BALANCE.sub.edgeMargin);
        expect(Math.abs(sub.y - camera.y)).toBeCloseTo(height / 2 - BALANCE.sub.edgeMargin);
      }
    }
  });
});

describe('torpedoes (GDD §4.1)', () => {
  it('fires by itself at the fire rate', () => {
    const sim = createSim(TEST_DIVE);
    run(sim, seconds(0.7));
    expect(sim.state.bullets).toHaveLength(3); // at 0, 0.25 and 0.5 s
  });

  it.each([
    [0, 1, 0],
    [95, 0, -1],
  ])('fires in the direction of travel (start %d)', (start, x, y) => {
    const sim = createSim(TEST_DIVE, { start });
    run(sim, 1);
    const { vx, vy } = sim.state.bullets[0]!;
    expect(vx / BALANCE.torpedo.speed).toBeCloseTo(x);
    expect(vy / BALANCE.torpedo.speed).toBeCloseTo(y);
  });

  it('removes torpedoes outside the play area', () => {
    const sim = createSim(TEST_DIVE);
    run(sim, seconds(10));
    expect(sim.state.bullets.length).toBeLessThan(8);
  });
});

describe('a run', () => {
  it('ends at the end of the rail and then stands still', () => {
    const sim = createSim(TEST_DIVE, { start: 1e6 });
    run(sim, 1);
    expect(sim.state.status).toBe('won');
    run(sim, 1);
    const before = structuredClone(sim.state);
    run(sim, 10, { moveX: 1 });
    expect(sim.state).toEqual(before);
  });

  it('keeps the requested number of test bullets and counts touches', () => {
    const sim = createSim(TEST_DIVE, { testBullets: 300 });
    for (let i = 0; i < seconds(10); i++) {
      stepSim(sim, IDLE);
      expect(sim.state.bullets.filter((b) => b.kind === 'test')).toHaveLength(300);
    }
    expect(sim.state.testHits).toBeGreaterThan(0);
  });

  it('is deterministic for the same seed and inputs (ADR-0003)', () => {
    const play = (seed: number) => {
      const sim = createSim(TEST_DIVE, { seed, testBullets: 50 });
      for (let i = 0; i < 600; i++) stepSim(sim, { ...IDLE, moveY: Math.sin(i / 20) });
      return sim.state;
    };
    expect(play(7)).toEqual(play(7));
    expect(play(7)).not.toEqual(play(8));
  });
});

describe('enemies (GDD §4.4)', () => {
  const withEnemy = (enemy: 'fish' | 'mine' | 'puffer', across = 0, at = 1) =>
    createSim({ ...TEST_DIVE, spawns: [{ at, enemy, across }] }, { start: at });

  it('appears ahead of the play area in every scroll direction', () => {
    for (const at of [1, 95]) {
      const sim = withEnemy('mine', 3, at);
      run(sim, 1);
      const { enemies, camera } = sim.state;
      const dx = enemies[0]!.x - camera.x;
      const dy = enemies[0]!.y - camera.y;
      if (at === 1) {
        expect(dx).toBeCloseTo(BALANCE.view.width / 2 + BALANCE.spawnMargin);
        expect(dy).toBeCloseTo(3);
      } else {
        expect(dx).toBeCloseTo(3);
        expect(dy).toBeCloseTo(-BALANCE.view.height / 2 - BALANCE.spawnMargin);
      }
    }
  });

  it('is destroyed by torpedoes and drops its coins', () => {
    const sim = withEnemy('mine');
    let destroyed = false;
    for (let i = 0; i < seconds(4) && !destroyed; i++) {
      stepSim(sim, IDLE);
      destroyed = sim.state.events.some((e) => e.type === 'destroyed');
    }
    expect(destroyed).toBe(true);
    expect(sim.state.enemies).toHaveLength(0);
    expect(sim.state.coins).toHaveLength(BALANCE.enemies.mine.coins);
    run(sim, seconds(4));
    expect(sim.state.coinsCollected).toBe(BALANCE.enemies.mine.coins);
  });

  it('puffers stop, aim at the boat and leave again', () => {
    const sim = withEnemy('puffer', 6);
    sim.state.sub.health = 99; // it stays in the line of fire
    run(sim, seconds(3));
    expect(sim.state.enemies[0]!.mode).toBe('hold');
    const shot = sim.state.bullets.find((b) => b.kind === 'enemy')!;
    const { sub } = sim.state;
    const aim = Math.atan2(sub.y - shot.y, sub.x - shot.x);
    expect(Math.atan2(shot.vy, shot.vx)).toBeCloseTo(aim, 1);
    run(sim, seconds(10));
    expect(sim.state.enemies).toHaveLength(0);
  });

  it('puffers leave when the scroll direction changes', () => {
    const sim = withEnemy('puffer', 6, 45);
    run(sim, seconds(4.5)); // distance 72: in the turn
    expect(sim.state.enemies.every((e) => e.mode === 'leave')).toBe(true);
  });
});

describe('health (GDD §4.2)', () => {
  const rockAhead: LevelDef = { ...TEST_DIVE, rocks: [{ at: 10, across: 0, radius: 2 }] };

  it('starts at 3', () => {
    expect(createSim(TEST_DIVE).state.sub.health).toBe(3);
  });

  it('loses 1 at a rock and is then invulnerable for a moment', () => {
    const sim = createSim(rockAhead);
    while (sim.state.sub.health === 3) stepSim(sim, IDLE);
    expect(sim.state.sub.health).toBe(2);
    run(sim, seconds(0.5)); // still touching it
    expect(sim.state.sub.health).toBe(2);
  });

  it('rocks stop torpedoes', () => {
    const sim = createSim(rockAhead);
    let blocked = false;
    for (let i = 0; i < 60; i++) {
      stepSim(sim, IDLE);
      blocked ||= sim.state.events.some((e) => e.type === 'blocked');
    }
    expect(blocked).toBe(true);
  });

  it('enemy bullets cost 1', () => {
    const sim = createSim(TEST_DIVE);
    const { x, y } = sim.state.sub;
    sim.state.bullets.push({ kind: 'enemy', x: x + 1, y, px: x, py: y, vx: -9, vy: 0 });
    run(sim, 10);
    expect(sim.state.sub.health).toBe(2);
    expect(sim.state.bullets.some((b) => b.kind === 'enemy')).toBe(false);
  });

  it('ramming a mine costs 2 and gives no coins', () => {
    const sim = createSim(TEST_DIVE);
    const { x, y } = sim.state.sub;
    run(sim, 1);
    sim.state.enemies.push({
      ...{ id: 0, kind: 'mine', health: 3, x, y, px: x, py: y, age: 0, heading: 0, phase: 0 },
      ...{ mode: 'arrive', modeTime: 0, shotTime: 0 },
    });
    run(sim, 1);
    expect(sim.state.sub.health).toBe(1);
    expect(sim.state.enemies).toHaveLength(0);
    expect(sim.state.coins).toHaveLength(0);
  });

  it('the level is lost at zero, and the collected coins stay counted', () => {
    const sim = createSim(rockAhead);
    sim.state.sub.health = 1;
    sim.state.coinsCollected = 7;
    run(sim, seconds(4));
    expect(sim.state.status).toBe('lost');
    expect(sim.state.sub.health).toBe(0);
    expect(sim.state.coinsCollected).toBe(7);
  });
});

describe('stats (GDD §5.1)', () => {
  it('a faster fire rate means more torpedoes', () => {
    const stats = { ...computeStats([]), fireRate: 8 };
    const sim = createSim(TEST_DIVE, { stats });
    run(sim, seconds(0.7));
    expect(sim.state.bullets).toHaveLength(6);
  });

  it('attack and toughness decide how many torpedoes an enemy takes', () => {
    const hits = (attack: number, toughness: number) => {
      const level = {
        ...TEST_DIVE,
        toughness,
        spawns: [{ at: 1, enemy: 'mine', across: 0 }] as const,
      };
      const sim = createSim(level, { start: 1, stats: { ...computeStats([]), attack } });
      let count = 0;
      while (sim.state.coins.length === 0) {
        stepSim(sim, IDLE);
        count += sim.state.events.filter((e) => e.type === 'hit' || e.type === 'destroyed').length;
      }
      return count;
    };
    expect(hits(1, 1)).toBe(3);
    expect(hits(1.5, 1)).toBe(2);
    expect(hits(1, 2)).toBe(6);
    expect(hits(2, 2)).toBe(3);
  });
});

describe('coins (GDD §5)', () => {
  const one = (across: number) => createSim({ ...TEST_DIVE, coins: [{ at: 5, across, count: 1 }] });

  it('are collected, also from a little further away', () => {
    for (const across of [0, 2.5]) {
      const sim = one(across);
      run(sim, seconds(4));
      expect(sim.state.coinsCollected).toBe(1);
      expect(sim.state.coins).toHaveLength(0);
    }
  });

  it('are left behind when out of reach', () => {
    const sim = one(7);
    run(sim, seconds(6));
    expect(sim.state.coinsCollected).toBe(0);
    expect(sim.state.coins).toHaveLength(0);
  });
});
