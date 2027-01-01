import type { Modifier, StatId } from './stats';

export type UpgradeId = StatId;

interface UpgradeDef {
  id: UpgradeId;
  op: Modifier['op'];
  /** Effect of each step. */
  value: number;
  steps: number;
  /** Price of the first step; every further one costs `PRICE_GROWTH` times as much. */
  price: number;
}

const PRICE_GROWTH = 1.5;

/** GDD §5.1, in the order of the shop. */
export const UPGRADES: readonly UpgradeDef[] = [
  { id: 'health', op: 'add', value: 1, steps: 5, price: 60 },
  { id: 'fireRate', op: 'multiply', value: 0.15, steps: 5, price: 60 },
  { id: 'attack', op: 'add', value: 0.5, steps: 5, price: 80 },
];

/** Number of steps bought per upgrade. */
export type UpgradeLevels = Partial<Record<UpgradeId, number>>;

export function upgradeDef(id: UpgradeId): UpgradeDef {
  return UPGRADES.find((u) => u.id === id)!;
}

/** Price of the next step in coins, or null if all steps are bought. */
export function nextPrice(id: UpgradeId, levels: UpgradeLevels): number | null {
  const { price, steps } = upgradeDef(id);
  const bought = levels[id] ?? 0;
  if (bought >= steps) return null;
  return Math.round((price * PRICE_GROWTH ** bought) / 5) * 5;
}

export function upgradeModifiers(levels: UpgradeLevels): Modifier[] {
  return UPGRADES.flatMap(({ id, op, value }) => {
    const bought = levels[id] ?? 0;
    return bought > 0 ? [{ stat: id, op, value: value * bought, source: `upgrade:${id}` }] : [];
  });
}
