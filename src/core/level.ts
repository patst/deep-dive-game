import type { RailSegment } from './rail';

export interface LevelDef {
  id: string;
  segments: readonly RailSegment[];
}

/** M0 test level: a reef, a trench downwards, then a cave. */
export const TEST_DIVE: LevelDef = {
  id: 'test-dive',
  segments: [
    { direction: 'right', length: 70 },
    { direction: 'down', length: 55 },
    { direction: 'right', length: 60 },
  ],
};
