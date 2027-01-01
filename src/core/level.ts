import { BALANCE } from './balance';
import type { BossKind } from './boss';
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
  /** Depth in metres at the start; for the display and the light only. */
  startDepth: number;
  /** Multiplies the health of all enemies (GDD §4.4). */
  toughness: number;
  segments: readonly RailSegment[];
  spawns: readonly Spawn[];
  rocks: readonly RockDef[];
  coins: readonly CoinTrail[];
  /** Waits at the end, where the camera stops. The last stretch must go to the right. */
  boss?: BossKind;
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
  startDepth: 10,
  toughness: 1,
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

type Section = Pick<LevelDef, 'spawns' | 'rocks' | 'coins'>;

/** Joins sections, one per straight stretch. Their `at` counts from the start of the stretch. */
function inSections(segments: readonly RailSegment[], sections: readonly Section[]): Section {
  const arc = (BALANCE.rail.turnRadius * Math.PI) / 2;
  let from = 0;
  const moved = sections.map(({ spawns, rocks, coins }, i) => {
    const shift = <T extends { at: number }>(items: readonly T[]) =>
      items.map((item) => ({ ...item, at: item.at + from }));
    const result = { spawns: shift(spawns), rocks: shift(rocks), coins: shift(coins) };
    from += segments[i]!.length + arc;
    return result;
  });
  return {
    spawns: moved.flatMap((s) => s.spawns),
    rocks: moved.flatMap((s) => s.rocks),
    coins: moved.flatMap((s) => s.coins),
  };
}

const CHIMNEY: readonly RailSegment[] = [
  { direction: 'right', length: 110 },
  { direction: 'down', length: 80 },
  { direction: 'right', length: 60 },
  { direction: 'up', length: 90 },
  { direction: 'right', length: 80 },
];

/** Level 2: more at once, and the first way up. About 80 seconds. */
export const LEVEL_2: LevelDef = {
  id: 'chimney',
  startDepth: 40,
  toughness: 1,
  segments: CHIMNEY,
  ...inSections(CHIMNEY, [
    {
      spawns: [
        { at: 6, enemy: 'fish', across: 4, count: 4, gap: 2 },
        { at: 14, enemy: 'fish', across: -4, count: 4, gap: 2 },
        { at: 26, enemy: 'mine', across: 0 },
        { at: 30, enemy: 'mine', across: 5 },
        { at: 30, enemy: 'mine', across: -5 },
        { at: 42, enemy: 'puffer', across: 4 },
        { at: 48, enemy: 'puffer', across: -4 },
        { at: 72, enemy: 'fish', across: 0, count: 6, gap: 1.6 },
        { at: 90, enemy: 'mine', across: 3 },
      ],
      rocks: [
        ...pillar(62, 'left', 9, 8),
        ...pillar(84, 'right', 9, 8),
        ...pillar(104, 'left', 9, 7),
      ],
      coins: [
        { at: 12, across: 0, count: 10, wave: 4 },
        { at: 56, across: -4, count: 7 },
        { at: 78, across: 4, count: 7 },
        { at: 98, across: -4, count: 8 },
      ],
    },
    {
      spawns: [
        { at: 2, enemy: 'fish', across: -8, count: 4, gap: 2 },
        { at: 8, enemy: 'fish', across: 8, count: 4, gap: 2 },
        { at: 22, enemy: 'mine', across: -10 },
        { at: 22, enemy: 'mine', across: -3 },
        { at: 22, enemy: 'mine', across: 4 },
        { at: 22, enemy: 'mine', across: 11 },
        { at: 32, enemy: 'puffer', across: 0 },
        { at: 54, enemy: 'fish', across: 4, count: 6, gap: 1.8 },
      ],
      rocks: [...pillar(44, 'left', 16, 15), ...pillar(66, 'right', 16, 15)],
      coins: [
        { at: 6, across: 0, count: 12, wave: 7 },
        { at: 38, across: -7, count: 7 },
        { at: 60, across: 7, count: 7 },
      ],
    },
    {
      spawns: [
        { at: 1, enemy: 'puffer', across: 0 },
        { at: 12, enemy: 'fish', across: 5, count: 4, gap: 1.8 },
        { at: 16, enemy: 'fish', across: -5, count: 4, gap: 1.8 },
        { at: 34, enemy: 'mine', across: 0 },
      ],
      rocks: [
        ...pillar(28, 'left', 9, 6),
        ...pillar(28, 'right', 9, 6),
        ...pillar(50, 'right', 9, 9),
      ],
      coins: [
        { at: 20, across: 0, count: 8 },
        { at: 46, across: 4, count: 8 },
      ],
    },
    {
      spawns: [
        { at: 2, enemy: 'fish', across: 0, count: 6, gap: 1.8 },
        { at: 16, enemy: 'puffer', across: 7 },
        { at: 22, enemy: 'puffer', across: -7 },
        { at: 44, enemy: 'mine', across: -8 },
        { at: 44, enemy: 'mine', across: 0 },
        { at: 44, enemy: 'mine', across: 8 },
        { at: 56, enemy: 'fish', across: -6, count: 5, gap: 1.8 },
        { at: 62, enemy: 'fish', across: 6, count: 5, gap: 1.8 },
      ],
      rocks: [
        ...pillar(30, 'right', 16, 14),
        ...pillar(52, 'left', 16, 14),
        ...pillar(78, 'right', 16, 12),
      ],
      coins: [
        { at: 8, across: 0, count: 8, wave: 6 },
        { at: 26, across: 6, count: 6 },
        { at: 48, across: -6, count: 6 },
        { at: 70, across: 4, count: 9 },
      ],
    },
    {
      spawns: [
        { at: 2, enemy: 'puffer', across: 5 },
        { at: 6, enemy: 'puffer', across: -5 },
        { at: 24, enemy: 'fish', across: 0, count: 8, gap: 1.5 },
        { at: 40, enemy: 'mine', across: 4 },
        { at: 40, enemy: 'mine', across: -4 },
        { at: 46, enemy: 'puffer', across: 0 },
      ],
      rocks: [
        ...pillar(34, 'left', 9, 6),
        ...pillar(34, 'right', 9, 6),
        ...pillar(58, 'left', 9, 9),
      ],
      coins: [
        { at: 10, across: 0, count: 6, wave: 4 },
        { at: 28, across: 0, count: 8 },
        { at: 54, across: -4, count: 10 },
      ],
    },
  ]),
};

const DEEP_SEA: readonly RailSegment[] = [
  { direction: 'down', length: 110 },
  { direction: 'left', length: 110 },
  { direction: 'down', length: 80 },
  // The last 20 units are empty: room for the boss.
  { direction: 'right', length: 150 },
];

/** Level 3: tougher enemies, so better weapons pay off. About 85 seconds, then the boss. */
export const LEVEL_3: LevelDef = {
  id: 'deep-sea',
  startDepth: 110,
  toughness: 2,
  boss: 'anglerfish',
  segments: DEEP_SEA,
  ...inSections(DEEP_SEA, [
    {
      spawns: [
        { at: 4, enemy: 'fish', across: 0, count: 5, gap: 2 },
        { at: 18, enemy: 'fish', across: -7, count: 4, gap: 2 },
        { at: 22, enemy: 'fish', across: 7, count: 4, gap: 2 },
        { at: 36, enemy: 'puffer', across: -6 },
        { at: 40, enemy: 'puffer', across: 6 },
        { at: 66, enemy: 'mine', across: -9 },
        { at: 66, enemy: 'mine', across: -3 },
        { at: 66, enemy: 'mine', across: 3 },
        { at: 66, enemy: 'mine', across: 9 },
        { at: 78, enemy: 'fish', across: 0, count: 8, gap: 1.6 },
      ],
      rocks: [
        ...pillar(48, 'left', 16, 14),
        ...pillar(70, 'right', 16, 14),
        ...pillar(98, 'left', 16, 14),
      ],
      coins: [
        { at: 10, across: 0, count: 12, wave: 7 },
        { at: 42, across: -6, count: 7 },
        { at: 64, across: 6, count: 7 },
        { at: 90, across: -6, count: 9 },
      ],
    },
    {
      spawns: [
        { at: 2, enemy: 'puffer', across: 0 },
        { at: 10, enemy: 'fish', across: 5, count: 5, gap: 1.8 },
        { at: 16, enemy: 'fish', across: -5, count: 5, gap: 1.8 },
        { at: 34, enemy: 'mine', across: 2 },
        { at: 38, enemy: 'mine', across: -3 },
        { at: 48, enemy: 'puffer', across: 5 },
        { at: 52, enemy: 'puffer', across: -5 },
        { at: 78, enemy: 'fish', across: 0, count: 8, gap: 1.5 },
      ],
      rocks: [
        ...pillar(32, 'left', 9, 8),
        ...pillar(58, 'right', 9, 8),
        ...pillar(80, 'left', 9, 6),
        ...pillar(80, 'right', 9, 5),
        ...pillar(100, 'left', 9, 9),
      ],
      coins: [
        { at: 8, across: 0, count: 8, wave: 4 },
        { at: 28, across: -4, count: 7 },
        { at: 52, across: 4, count: 7 },
        { at: 72, across: 0, count: 8 },
        { at: 94, across: -4, count: 9 },
      ],
    },
    {
      spawns: [
        { at: 2, enemy: 'fish', across: -6, count: 5, gap: 1.8 },
        { at: 6, enemy: 'fish', across: 6, count: 5, gap: 1.8 },
        { at: 22, enemy: 'puffer', across: -8 },
        { at: 24, enemy: 'puffer', across: 0 },
        { at: 26, enemy: 'puffer', across: 8 },
        { at: 56, enemy: 'mine', across: -5 },
        { at: 56, enemy: 'mine', across: 5 },
      ],
      rocks: [...pillar(36, 'right', 16, 13), ...pillar(64, 'left', 16, 14)],
      coins: [
        { at: 6, across: 0, count: 10, wave: 6 },
        { at: 32, across: 7, count: 7 },
        { at: 58, across: -6, count: 9 },
      ],
    },
    {
      spawns: [
        { at: 2, enemy: 'fish', across: 4, count: 6, gap: 1.6 },
        { at: 10, enemy: 'fish', across: -4, count: 6, gap: 1.6 },
        { at: 28, enemy: 'puffer', across: 5 },
        { at: 32, enemy: 'puffer', across: -5 },
        { at: 54, enemy: 'mine', across: 0 },
        { at: 58, enemy: 'mine', across: 5 },
        { at: 58, enemy: 'mine', across: -5 },
        { at: 70, enemy: 'puffer', across: 0 },
        { at: 84, enemy: 'fish', across: 0, count: 10, gap: 1.4 },
        { at: 96, enemy: 'puffer', across: 4 },
        { at: 98, enemy: 'puffer', across: -4 },
      ],
      rocks: [
        ...pillar(26, 'left', 9, 9),
        ...pillar(46, 'right', 9, 9),
        ...pillar(68, 'left', 9, 6),
        ...pillar(68, 'right', 9, 6),
        ...pillar(92, 'left', 9, 9),
        ...pillar(116, 'right', 9, 9),
      ],
      coins: [
        { at: 4, across: 0, count: 6, wave: 4 },
        { at: 22, across: -4, count: 7 },
        { at: 42, across: 4, count: 7 },
        { at: 62, across: 0, count: 8 },
        { at: 88, across: -4, count: 7 },
        { at: 112, across: 4, count: 9 },
      ],
    },
  ]),
};

/** In the order in which they are played. */
export const LEVELS: readonly LevelDef[] = [LEVEL_1, LEVEL_2, LEVEL_3];
