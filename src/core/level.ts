import type { BALANCE } from './balance';
import type { RailSegment } from './rail';

export type EnemyKind = keyof typeof BALANCE.enemies;

/**
 * Everything in a level is placed by distance along the rail (ADR-0004). `across` is the offset
 * in units to the left of the direction of travel: up while travelling right, right while diving.
 */
export interface Spawn {
  /** Camera distance at which the (first) enemy appears ahead of the play area. */
  at: number;
  enemy: EnemyKind;
  across: number;
  /** A group: this many, one every `gap` units. */
  count?: number;
  gap?: number;
}

/** A round obstacle that hurts (GDD §4.5). It is beside the camera centre at distance `at`. */
export interface RockDef {
  at: number;
  across: number;
  radius: number;
}

export interface CoinTrail {
  at: number;
  across: number;
  count: number;
  /** Amplitude of a wave across the direction of travel. */
  wave?: number;
}

export interface LevelDef {
  id: string;
  segments: readonly RailSegment[];
  spawns: readonly Spawn[];
  rocks: readonly RockDef[];
  coins: readonly CoinTrail[];
}

export const COIN_GAP = 2;

/** Rocks stacked from one side of the play area inwards. `halfWidth`: 9 sideways, 16 diving. */
function pillar(at: number, side: 'left' | 'right', halfWidth: number, length: number): RockDef[] {
  const sign = side === 'left' ? 1 : -1;
  const rocks: RockDef[] = [];
  for (let along = 0, i = 0; along < length; along += 1.7, i++) {
    // Narrower towards the tip, slightly crooked.
    const radius = 2 - (0.9 * along) / length;
    rocks.push({ at: at + (i % 2) * 0.7, across: sign * (halfWidth - along), radius });
  }
  return rocks;
}

/**
 * Level 1: an open reef, a trench downwards, then a narrow cave. About 70 seconds.
 * Right 0–150, turn, down 169–279, turn, right 298–408.
 */
export const LEVEL_1: LevelDef = {
  id: 'reef-and-trench',
  segments: [
    { direction: 'right', length: 150 },
    { direction: 'down', length: 110 },
    { direction: 'right', length: 110 },
  ],
  spawns: [
    // Reef
    { at: 12, enemy: 'fish', across: 0, count: 3, gap: 3 },
    { at: 30, enemy: 'fish', across: 4, count: 3, gap: 2.5 },
    { at: 42, enemy: 'fish', across: -4, count: 3, gap: 2.5 },
    { at: 52, enemy: 'mine', across: 3 },
    { at: 57, enemy: 'mine', across: -2 },
    { at: 84, enemy: 'puffer', across: 0 },
    { at: 104, enemy: 'fish', across: -5, count: 4, gap: 2 },
    { at: 112, enemy: 'fish', across: 5, count: 4, gap: 2 },
    { at: 122, enemy: 'mine', across: 0 },
    // Trench
    { at: 171, enemy: 'fish', across: -6, count: 4, gap: 2.5 },
    { at: 180, enemy: 'fish', across: 6, count: 4, gap: 2.5 },
    { at: 196, enemy: 'mine', across: -7 },
    { at: 199, enemy: 'mine', across: 0 },
    { at: 202, enemy: 'mine', across: 7 },
    { at: 214, enemy: 'puffer', across: -5 },
    { at: 222, enemy: 'puffer', across: 5 },
    { at: 244, enemy: 'fish', across: 0, count: 6, gap: 2 },
    // Cave
    { at: 300, enemy: 'fish', across: 3, count: 4, gap: 2 },
    { at: 308, enemy: 'fish', across: -3, count: 4, gap: 2 },
    { at: 326, enemy: 'puffer', across: 3 },
    { at: 334, enemy: 'mine', across: -4 },
    { at: 352, enemy: 'puffer', across: -3 },
    { at: 360, enemy: 'puffer', across: 4 },
    { at: 372, enemy: 'fish', across: 0, count: 6, gap: 1.8 },
  ],
  rocks: [
    ...pillar(92, 'right', 9, 7),
    ...pillar(112, 'left', 9, 7),
    ...pillar(216, 'left', 16, 12),
    ...pillar(240, 'right', 16, 12),
    ...pillar(262, 'left', 16, 10),
    ...pillar(322, 'left', 9, 6),
    ...pillar(322, 'right', 9, 5),
    ...pillar(346, 'right', 9, 9),
    ...pillar(366, 'left', 9, 9),
    ...pillar(390, 'left', 9, 6),
    ...pillar(390, 'right', 9, 6),
  ],
  coins: [
    { at: 14, across: 0, count: 6 },
    { at: 46, across: 0, count: 10, wave: 4 },
    { at: 86, across: 4, count: 7 },
    { at: 106, across: -4, count: 7 },
    { at: 144, across: 0, count: 14 },
    { at: 180, across: 0, count: 10, wave: 6 },
    { at: 210, across: -4, count: 7 },
    { at: 234, across: 4, count: 7 },
    { at: 274, across: 0, count: 14 },
    { at: 316, across: 0, count: 7 },
    { at: 340, across: 4, count: 7 },
    { at: 360, across: -4, count: 7 },
    { at: 382, across: 0, count: 10 },
  ],
};
