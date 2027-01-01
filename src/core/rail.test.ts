import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import { TEST_DIVE } from './level';
import { buildRail, sampleRail, turnAt, type Direction } from './rail';

const R = 10;
const ARC = (R * Math.PI) / 2;

describe('rail (GDD §3.2)', () => {
  it.each<[Direction, number, number]>([
    ['right', 5, 0],
    ['left', -5, 0],
    ['up', 0, 5],
    ['down', 0, -5],
  ])('travels %s', (direction, x, y) => {
    const pose = sampleRail(buildRail([{ direction, length: 20 }], R), 5);
    expect(pose.x).toBeCloseTo(x);
    expect(pose.y).toBeCloseTo(y);
  });

  it.each<[Direction, Direction, number, number]>([
    ['right', 'down', R, -R],
    ['right', 'up', R, R],
    ['left', 'up', -R, R],
    ['left', 'down', -R, -R],
    ['down', 'left', -R, -R],
    ['up', 'right', R, R],
  ])('turns from %s to %s', (a, b, x, y) => {
    const rail = buildRail(
      [
        { direction: a, length: 20 },
        { direction: b, length: 20 },
      ],
      R,
    );
    const before = sampleRail(rail, 20);
    const after = sampleRail(rail, 20 + ARC);
    expect(after.x - before.x).toBeCloseTo(x);
    expect(after.y - before.y).toBeCloseTo(y);
    // The heading at the end of the turn matches the direction that is travelled next.
    const next = sampleRail(rail, 20 + ARC + 1);
    expect(next.x - after.x).toBeCloseTo(Math.cos(after.heading));
    expect(next.y - after.y).toBeCloseTo(Math.sin(after.heading));
  });

  it('moves at a constant speed without jumps', () => {
    const rail = buildRail(TEST_DIVE.segments, BALANCE.rail.turnRadius);
    let last = sampleRail(rail, 0);
    for (let s = 0.1; s <= rail.length; s += 0.1) {
      const pose = sampleRail(rail, s);
      expect(Math.hypot(pose.x - last.x, pose.y - last.y)).toBeCloseTo(0.1, 3);
      expect(Math.abs(pose.heading - last.heading)).toBeLessThan(0.02);
      last = pose;
    }
  });

  it('clamps to both ends', () => {
    const rail = buildRail([{ direction: 'right', length: 20 }], R);
    expect(sampleRail(rail, -5).x).toBe(0);
    expect(sampleRail(rail, 99).x).toBe(20);
  });

  it('announces a turn ahead of time and until it ends', () => {
    const rail = buildRail(
      [
        { direction: 'right', length: 20 },
        { direction: 'down', length: 20 },
      ],
      R,
    );
    expect(turnAt(rail, 14, 5)).toBeNull();
    expect(turnAt(rail, 16, 5)).toBe('down');
    expect(turnAt(rail, 16)).toBeNull();
    expect(turnAt(rail, 20 + ARC / 2)).toBe('down');
    expect(turnAt(rail, 20 + ARC + 0.1, 5)).toBeNull();
  });

  it('rejects impossible rails', () => {
    expect(() => buildRail([], R)).toThrow();
    expect(() => buildRail([{ direction: 'up', length: 0 }], R)).toThrow();
    expect(() =>
      buildRail(
        [
          { direction: 'right', length: 5 },
          { direction: 'left', length: 5 },
        ],
        R,
      ),
    ).toThrow(/reverse/);
  });
});
