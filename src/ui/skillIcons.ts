import type { SkillId } from '../core';

/** Line drawings in a box of 24 × 24, for the buttons and the menu. */
export const SKILL_ICONS: Record<SkillId, string> = {
  seeker: 'M12 2v5M12 17v5M2 12h5M17 12h5M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12M12 12h.01',
  shield: 'M12 3l7 3v5c0 5-3 8-7 10c-4-2-7-5-7-10V6z',
  sonar:
    'M12 12h.01M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13',
};
