import { LEVELS, type LevelDef } from './level';
import { nextPrice, UPGRADES, type UpgradeId, type UpgradeLevels } from './upgrades';

/** What the player has achieved; part of the save (ADR-0007). */
export interface Progress {
  coins: number;
  levelsWon: string[];
  upgrades: UpgradeLevels;
  /** Features and tips that have been explained. */
  seen: string[];
}

/** GDD §5.2. More kinds follow, e.g. a defeated boss in M3. */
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
