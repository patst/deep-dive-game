import { BALANCE } from './balance';

export type SkillId = keyof typeof BALANCE.skills;
/** GDD §5.4, in the order of the menu and the buttons. */
export const SKILLS = Object.keys(BALANCE.skills) as SkillId[];

export const skillCost = (id: SkillId): number => BALANCE.skills[id].cost;

/** The known ones of these skills, each once, as far as the points reach. */
export function affordableSkills(wanted: readonly unknown[], points: number): SkillId[] {
  let left = points;
  return SKILLS.filter((id) => {
    if (!wanted.includes(id) || skillCost(id) > left) return false;
    left -= skillCost(id);
    return true;
  });
}
