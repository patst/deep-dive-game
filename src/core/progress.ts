import { BALANCE } from './balance';
import { BOSS_KINDS } from './boss';
import { LEVELS, type LevelDef } from './level';
import { nextPrice, UPGRADES, type UpgradeId, type UpgradeLevels } from './upgrades';

/** What the player has achieved; part of the save (ADR-0007). */
export interface Progress {
  coins: number;
  levelsWon: string[];
  /** Skill points are derived from this, never stored (ADR-0007). */
  bossesDefeated: string[];
  upgrades: UpgradeLevels;
  /** Features and tips that have been explained. */
  seen: string[];
}

/** GDD §5.2. More kinds follow, e.g. a defeated boss for the skills in M4. */
export type Condition = { levelWon: string } | { coins: number };

export type FeatureId = 'shop' | 'attack';

/** Parts of the game that appear step by step. Any one of the conditions is enough. */
const FEATURES: readonly { id: FeatureId; unlockedBy: readonly Condition[] }[] = [
  {
    id: 'shop',
    // Also with enough coins for a first upgrade, to help players who can't win level 1 yet.
    unlockedBy: [{ levelWon: LEVELS[0]!.id }, { coins: Math.min(...UPGRADES.map((u) => u.price)) }],
  },
  { id: 'attack', unlockedBy: [{ levelWon: LEVELS[1]!.id }] },
];

function meets(progress: Progress, condition: Condition): boolean {
  return 'levelWon' in condition
    ? progress.levelsWon.includes(condition.levelWon)
    : progress.coins >= condition.coins;
}

/** What has been explained stays unlocked, also after the coins are spent. */
export function isUnlocked(progress: Progress, feature: FeatureId): boolean {
  const { unlockedBy } = FEATURES.find((f) => f.id === feature)!;
  return progress.seen.includes(feature) || unlockedBy.some((c) => meets(progress, c));
}

/** The next unlocked feature that still has to be explained. */
export function featureToExplain(progress: Progress): FeatureId | null {
  return (
    FEATURES.find(({ id }) => !progress.seen.includes(id) && isUnlocked(progress, id))?.id ?? null
  );
}

/** Each level opens when the one before it has been won. */
export function isLevelOpen(progress: Progress, level: LevelDef): boolean {
  const before = LEVELS[LEVELS.indexOf(level) - 1];
  return !before || progress.levelsWon.includes(before.id);
}

/** Won, and its boss defeated if it has one. */
export function isLevelDone(progress: Progress, { id, boss }: LevelDef): boolean {
  return progress.levelsWon.includes(id) && (!boss || progress.bossesDefeated.includes(boss));
}

/** What a victory brings on top of the collected coins. */
export interface Reward {
  skillPoints: number;
  coins: number;
}

/**
 * Call once per won level. Skill points come from the first victory over each boss only, later
 * ones bring coins (GDD §5). Changes `progress`.
 */
export function recordVictory(progress: Progress, { id, boss }: LevelDef): Reward {
  if (!progress.levelsWon.includes(id)) progress.levelsWon.push(id);
  if (!boss) return { skillPoints: 0, coins: 0 };
  const { skillPoints, coins } = BALANCE.bosses[boss];
  if (progress.bossesDefeated.includes(boss)) {
    progress.coins += coins;
    return { skillPoints: 0, coins };
  }
  progress.bossesDefeated.push(boss);
  return { skillPoints, coins: 0 };
}

export function skillPoints(progress: Progress): number {
  return BOSS_KINDS.filter((kind) => progress.bossesDefeated.includes(kind)).reduce(
    (sum, kind) => sum + BALANCE.bosses[kind].skillPoints,
    0,
  );
}

export function shopUpgrades(progress: Progress): UpgradeId[] {
  return UPGRADES.map((u) => u.id).filter(
    (id) => id !== 'attack' || isUnlocked(progress, 'attack'),
  );
}

/** Buys one step if possible; returns whether it was. Changes `progress`. */
export function buyUpgrade(progress: Progress, id: UpgradeId): boolean {
  const price = nextPrice(id, progress.upgrades);
  if (price === null || price > progress.coins || !shopUpgrades(progress).includes(id))
    return false;
  progress.coins -= price;
  progress.upgrades[id] = (progress.upgrades[id] ?? 0) + 1;
  return true;
}
