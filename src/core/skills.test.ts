import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import type { EnemyKind, LevelDef } from './level';
import { createSim, stepSim, type Enemy, type Sim } from './sim';
import type { SkillId } from './skills';
import { computeStats } from './stats';

const { seeker, shield, sonar } = BALANCE.skills;
const IDLE = { moveX: 0, moveY: 0, dragX: 0, dragY: 0 };
const WATER: LevelDef = {
  id: 'water',
  startDepth: 10,
  toughness: 1,
  segments: [{ direction: 'right', length: 300 }],
  spawns: [],
  rocks: [],
  coins: [],
};

/** Empty water; the normal torpedoes are switched off so that only the skill counts. */
function dive(id: SkillId, level: LevelDef = WATER, start = 0): Sim {
  const sim = createSim(level, { skills: [id], start, stats: { ...computeStats([]), health: 9 } });
  sim.state.cooldown = Infinity;
  return sim;
}

/** Puts an enemy at a position relative to the boat. */
function put({ state }: Sim, kind: EnemyKind, dx: number, dy: number, health: number): Enemy {
  const x = state.sub.x + dx;
  const y = state.sub.y + dy;
  const enemy: Enemy = {
    ...{ id: state.nextEnemyId++, kind, health, x, y, px: x, py: y, age: 0, heading: 0, phase: 0 },
    ...{ mode: 'hold', modeTime: 99, shotTime: 99 },
  };
  state.enemies.push(enemy);
  return enemy;
}

function run(sim: Sim, seconds: number, skill: SkillId | null = null): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) stepSim(sim, { ...IDLE, skill });
}

describe('skills (GDD §5.4)', () => {
  it.each(['seeker', 'shield', 'sonar'] as const)('%s has to recharge after use', (id) => {
    const sim = dive(id);
    let uses = 0;
    const { cooldown } = BALANCE.skills[id];
    for (let i = 0; i < (cooldown + 1) * 60; i++) {
      const before = sim.state.skills[0]!.left;
      stepSim(sim, { ...IDLE, skill: id });
      if (sim.state.skills[0]!.left > before) uses++;
    }
    expect(uses).toBe(2);
  });

  it('only skills on board can be used', () => {
    const sim = dive('sonar');
    run(sim, 1, 'shield');
    expect(sim.state.shield).toBe(0);
    expect(sim.state.skills).toEqual([{ id: 'sonar', left: 0 }]);
  });

  it('the seeker finds the strongest enemy, wherever it is', () => {
    for (const [dx, dy] of [
      [10, 7],
      [12, -7],
      [0, 6],
      [-5, 3],
    ] as const) {
      const sim = dive('seeker');
      put(sim, 'puffer', 18, 0, 1);
      const strong = put(sim, 'puffer', dx, dy, 50);
      run(sim, 1 / 60, 'seeker');
      run(sim, 3);
      expect(strong.health, `at ${dx}, ${dy}`).toBe(50 - seeker.power);
      expect(sim.state.bullets).toHaveLength(0);
    }
  });

  it('the seeker grows stronger with the attack power and hits the boss', () => {
    const level: LevelDef = { ...WATER, boss: 'anglerfish' };
    const stats = { ...computeStats([]), health: 99, attack: 2 };
    const sim = createSim(level, { start: 300, skills: ['seeker'], stats });
    sim.state.cooldown = Infinity;
    run(sim, 3);
    run(sim, 1 / 60, 'seeker');
    run(sim, 3);
    const { health, maxHealth } = sim.state.boss!;
    expect(maxHealth - health).toBe(2 * seeker.power);
  });

  it('the shield blocks everything for a while', () => {
    const sim = dive('shield');
    run(sim, 1 / 60, 'shield');
    put(sim, 'mine', 0, 0, 3);
    run(sim, 0.1);
    expect(sim.state.sub.health).toBe(9);
    expect(sim.state.enemies).toHaveLength(0); // rammed
    run(sim, shield.seconds);
    put(sim, 'mine', 0, 0, 3);
    run(sim, 0.1);
    expect(sim.state.sub.health).toBe(9 - BALANCE.enemies.mine.contact);
  });

  it('the sonar clears all enemy bullets and hits what is close', () => {
    const sim = dive('sonar');
    const close = put(sim, 'puffer', 5, 5, 50);
    const far = put(sim, 'puffer', sonar.radius + 4, 0, 50);
    put(sim, 'fish', 4, -4, 1);
    const { x, y } = sim.state.sub;
    for (const dx of [3, 20]) {
      const at = { x: x + dx, y, px: x + dx, py: y };
      sim.state.bullets.push({ kind: 'enemy', ...at, vx: 0, vy: 0 });
    }
    run(sim, 1 / 60, 'sonar');
    expect(sim.state.bullets).toHaveLength(0);
    expect(close.health).toBe(50 - sonar.power);
    expect(far.health).toBe(50);
    expect(sim.state.enemies).toEqual([close, far]);
    expect(sim.state.coins).toHaveLength(1);
  });
});
