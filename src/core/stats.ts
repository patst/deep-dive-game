import { BALANCE } from './balance';

export type StatId = keyof typeof BALANCE.baseStats;
export type Stats = Record<StatId, number>;

/** One contribution to a value of the boat, e.g. from an upgrade, a skill or a gem (ADR-0006). */
export interface Modifier {
  stat: StatId;
  /** `add` 0.5 means +0.5, `multiply` 0.15 means +15 %. */
  op: 'add' | 'multiply';
  value: number;
  source: string;
}

/** Base values plus all additions, times one plus all percentages. The order doesn't matter. */
export function computeStats(modifiers: readonly Modifier[]): Stats {
  const sum = (stat: StatId, op: Modifier['op']) =>
    modifiers.reduce((total, m) => (m.stat === stat && m.op === op ? total + m.value : total), 0);
  const value = (stat: StatId) =>
    (BALANCE.baseStats[stat] + sum(stat, 'add')) * (1 + sum(stat, 'multiply'));
  return {
    attack: value('attack'),
    fireRate: value('fireRate'),
    health: Math.max(1, Math.round(value('health'))),
  };
}
