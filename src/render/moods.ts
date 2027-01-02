import type { LevelDef } from '../core';

/** Pink is for enemy shots only, so that nothing harmless looks like one. */
export const ENEMY_SHOT = 0xff5fa2;

/** Colours of a level (GDD §6). The rocks that hurt look the same in every level. */
export interface Mood {
  /** Water near the surface and at the darkest depth. */
  shallow: number;
  deep: number;
  rock: number;
  /** What grows or lies on top of the rock. */
  rockTop: number;
  farRock: number;
  weed: readonly number[];
  coral: readonly number[];
  /** 0 to 1: how much the plants shine by themselves. */
  glow: number;
  shoal: number;
}

const REEF: Mood = {
  shallow: 0x1c8ba6,
  deep: 0x072a3d,
  rock: 0x3f6672,
  rockTop: 0x6f9c86,
  farRock: 0x2c5866,
  weed: [0x3fae6a, 0x63c26b, 0x2f8f6f],
  coral: [0xff7352, 0xff9a4d, 0xa983ea, 0xd8654a],
  glow: 0.12,
  shoal: 0x9fe3ea,
};

const CHIMNEY: Mood = {
  shallow: 0x238f78,
  deep: 0x062d2c,
  rock: 0x45645a,
  rockTop: 0x7ea65c,
  farRock: 0x2b5a50,
  weed: [0x8fc94a, 0x5fae4f, 0xb5c94e],
  coral: [0x8f6be0, 0x6f86ea, 0xe0814f],
  glow: 0.12,
  shoal: 0xc4efb0,
};

const DEEP_SEA: Mood = {
  shallow: 0x2a4f96,
  deep: 0x0b1238,
  rock: 0x3b4578,
  rockTop: 0x59589c,
  farRock: 0x2a3568,
  weed: [0x35e0d0, 0x4fa8ff, 0x6ff0a8],
  coral: [0x7a5cff, 0x45d8ff, 0x3f7dff],
  glow: 0.75,
  shoal: 0x7fa0ff,
};

const MOODS: Record<string, Mood> = {
  'reef-and-trench': REEF,
  chimney: CHIMNEY,
  'deep-sea': DEEP_SEA,
};

export const moodOf = (level: LevelDef): Mood => MOODS[level.id] ?? REEF;
