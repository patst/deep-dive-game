import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { TEST_DIVE } from './level';
import { createSim, stepSim, type Sim, type TickInput } from './sim';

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
    expect(sim.state.status).toBe('finished');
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
