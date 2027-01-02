import { describe, expect, it } from 'vitest';
import { LEVEL_1, LEVEL_2, LEVEL_3 } from './level';
import {
  buyUpgrade,
  featureToExplain,
  freeSkillPoints,
  isLevelOpen,
  isLevelDone,
  isUnlocked,
  recordVictory,
  shopUpgrades,
  skillPoints,
  toggleSkill,
  type Progress,
} from './progress';
import { computeStats } from './stats';
import { nextPrice, UPGRADES, upgradeModifiers } from './upgrades';

const progress = (change: Partial<Progress> = {}): Progress => ({
  coins: 0,
  levelsWon: [],
  bossesDefeated: [],
  upgrades: {},
  skills: [],
  seen: [],
  ...change,
});

describe('unlocking (GDD §5.2)', () => {
  it('opens each level after the one before it', () => {
    expect(isLevelOpen(progress(), LEVEL_1)).toBe(true);
    expect(isLevelOpen(progress(), LEVEL_2)).toBe(false);
    const one = progress({ levelsWon: [LEVEL_1.id] });
    expect(isLevelOpen(one, LEVEL_2)).toBe(true);
    expect(isLevelOpen(one, LEVEL_3)).toBe(false);
  });

  it('opens the shop after level 1 or with enough coins, and keeps it open', () => {
    expect(isUnlocked(progress({ coins: 59 }), 'shop')).toBe(false);
    expect(isUnlocked(progress({ coins: 60 }), 'shop')).toBe(true);
    expect(isUnlocked(progress({ levelsWon: [LEVEL_1.id] }), 'shop')).toBe(true);
    expect(isUnlocked(progress({ seen: ['shop'] }), 'shop')).toBe(true);
  });

  it('offers attack power after level 2', () => {
    expect(shopUpgrades(progress({ coins: 999 }))).toEqual(['health', 'fireRate']);
    expect(shopUpgrades(progress({ levelsWon: [LEVEL_2.id] }))).toContain('attack');
  });

  it('explains each feature once, in order', () => {
    const p = progress({ levelsWon: [LEVEL_1.id, LEVEL_2.id] });
    expect(featureToExplain(p)).toBe('shop');
    p.seen.push('shop');
    expect(featureToExplain(p)).toBe('attack');
    p.seen.push('attack');
    expect(featureToExplain(p)).toBeNull();
  });
});

describe('bosses and skill points (GDD §5, ADR-0007)', () => {
  it('gives skill points for the first victory only, and coins for later ones', () => {
    const p = progress({ coins: 10 });
    expect(recordVictory(p, LEVEL_3)).toEqual({ skillPoints: 1, coins: 0 });
    expect(p).toMatchObject({ coins: 10, bossesDefeated: ['anglerfish'] });
    for (const coins of [70, 130]) {
      expect(recordVictory(p, LEVEL_3)).toEqual({ skillPoints: 0, coins: 60 });
      expect(p.coins).toBe(coins);
      expect(skillPoints(p)).toBe(1);
    }
    expect(p.levelsWon).toEqual([LEVEL_3.id]);
  });

  it('gives nothing extra for a level without a boss', () => {
    const p = progress();
    expect(recordVictory(p, LEVEL_1)).toEqual({ skillPoints: 0, coins: 0 });
    expect(skillPoints(p)).toBe(0);
    expect(isLevelDone(p, LEVEL_1)).toBe(true);
  });

  it('counts each known boss once, whatever the save says', () => {
    expect(skillPoints(progress({ bossesDefeated: ['anglerfish', 'anglerfish', 'x'] }))).toBe(1);
  });

  it('a level won before it had a boss is not done yet', () => {
    expect(isLevelDone(progress({ levelsWon: [LEVEL_3.id] }), LEVEL_3)).toBe(false);
  });
});

describe('skills (GDD §5.4, ADR-0007)', () => {
  it('can be swapped for free, but never cost more points than there are', () => {
    const p = progress({ bossesDefeated: ['anglerfish'] });
    toggleSkill(p, 'sonar');
    expect(p.skills).toEqual(['sonar']);
    expect(freeSkillPoints(p)).toBe(0);
    toggleSkill(p, 'shield');
    expect(p.skills).toEqual(['sonar']);
    toggleSkill(p, 'sonar');
    expect(freeSkillPoints(p)).toBe(1);
    toggleSkill(p, 'shield');
    expect(p.skills).toEqual(['shield']);
  });

  it('are unlocked and explained after the first boss', () => {
    const seen = ['shop', 'attack'];
    expect(featureToExplain(progress({ seen }))).toBeNull();
    expect(featureToExplain(progress({ seen, bossesDefeated: ['anglerfish'] }))).toBe('skills');
  });
});

describe('upgrades (GDD §5.1)', () => {
  it('costs coins and gets more expensive', () => {
    const p = progress({ coins: 155 });
    expect(buyUpgrade(p, 'health')).toBe(true);
    expect(p).toMatchObject({ coins: 95, upgrades: { health: 1 } });
    expect(buyUpgrade(p, 'health')).toBe(true); // 90
    expect(buyUpgrade(p, 'health')).toBe(false); // 135, only 5 left
    expect(p).toMatchObject({ coins: 5, upgrades: { health: 2 } });
  });

  it('can be bought until the last step only', () => {
    for (const { id, steps } of UPGRADES) {
      const p = progress({ coins: 1e6, levelsWon: [LEVEL_2.id] });
      let bought = 0;
      while (buyUpgrade(p, id)) bought++;
      expect(bought).toBe(steps);
      expect(nextPrice(id, p.upgrades)).toBeNull();
    }
  });

  it('refuses what is still locked', () => {
    expect(buyUpgrade(progress({ coins: 999 }), 'attack')).toBe(false);
  });

  it('changes the values of the boat', () => {
    expect(computeStats([])).toEqual({ attack: 1, fireRate: 4, health: 3 });
    const stats = computeStats(upgradeModifiers({ health: 2, fireRate: 2, attack: 1 }));
    expect(stats.health).toBe(5);
    expect(stats.fireRate).toBeCloseTo(5.2);
    expect(stats.attack).toBeCloseTo(1.5);
  });

  it('adds first and multiplies then, in any order (ADR-0006)', () => {
    const add = { stat: 'attack', op: 'add', value: 1, source: 'a' } as const;
    const multiply = { stat: 'attack', op: 'multiply', value: 0.5, source: 'b' } as const;
    expect(computeStats([add, multiply]).attack).toBeCloseTo(3);
    expect(computeStats([multiply, add]).attack).toBeCloseTo(3);
  });
});
