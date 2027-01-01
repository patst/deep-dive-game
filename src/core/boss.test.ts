import { describe, expect, it } from 'vitest';
import { BALANCE } from './balance';
import type { BossAttack } from './boss';
import type { LevelDef } from './level';
import { createSim, stepSim, type Sim, type TickInput } from './sim';
import { computeStats } from './stats';

const ANGLER = BALANCE.bosses.anglerfish;
const ARENA: LevelDef = {
  id: 'arena',
  startDepth: 10,
  toughness: 1,
  segments: [{ direction: 'right', length: 30 }],
  spawns: [],
  rocks: [],
  coins: [],
  boss: 'anglerfish',
};
const IDLE: TickInput = { moveX: 0, moveY: 0, dragX: 0, dragY: 0 };

/** A fight that starts right away; without attack power unless a test needs it. */
function fight(change: { attack?: number; health?: number } = {}): Sim {
  const stats = { ...computeStats([]), attack: 0, health: 99, ...change };
  return createSim(ARENA, { start: 30, stats });
}

function until(sim: Sim, done: () => boolean, input: Partial<TickInput> = {}): void {
  for (let i = 0; i < 3600; i++) {
    if (done()) return;
    stepSim(sim, { ...IDLE, ...input });
  }
  throw new Error('It never happened.');
}

const windup = (sim: Sim, attack: BossAttack) => () =>
  sim.state.boss?.mode === 'windup' && sim.state.boss.attack === attack;

describe('boss fight (GDD §4.3)', () => {
  it('starts where the camera stops, and the level is not won before', () => {
    const sim = createSim(ARENA, { stats: { ...computeStats([]), attack: 0, health: 99 } });
    until(sim, () => sim.state.boss !== null);
    expect(sim.state.distance).toBe(sim.rail.length);
    const { x } = sim.state.camera;
    for (let i = 0; i < 300; i++) stepSim(sim, IDLE);
    expect(sim.state.camera.x).toBe(x);
    expect(sim.state.status).toBe('playing');
  });

  it('is won by defeating the boss', () => {
    const sim = fight({ attack: 50 });
    until(sim, () => sim.state.status !== 'playing');
    expect(sim.state.status).toBe('won');
    expect(sim.state.events.map((e) => e.type)).toContain('bossDefeated');
  });

  it('can be lost', () => {
    const sim = fight({ health: 1 });
    until(sim, () => sim.state.status !== 'playing');
    expect(sim.state.status).toBe('lost');
  });

  it('announces every attack, in a fixed order', () => {
    const sim = fight();
    const order: BossAttack[] = [];
    for (let n = 1; n <= 4; n++) {
      until(sim, () => sim.state.boss?.mode === 'windup');
      const from = sim.state.tick;
      until(sim, () => sim.state.boss!.attacks === n);
      expect((sim.state.tick - from) * BALANCE.tickSeconds).toBeGreaterThan(1);
      order.push(sim.state.boss!.attack);
    }
    expect(order).toEqual(['fan', 'call', 'dash', 'fan']);
  });

  it('shoots a fan around the boat, a wider one when angry', () => {
    for (const [health, count] of [
      [ANGLER.health, 5],
      [ANGLER.health / 2, 7],
    ] as const) {
      const sim = fight();
      until(sim, () => sim.state.boss !== null);
      sim.state.boss!.health = health;
      until(sim, () => sim.state.boss!.attacks === 1);
      const shots = sim.state.bullets.filter((b) => b.kind === 'enemy');
      expect(shots).toHaveLength(count);
      const { sub } = sim.state;
      const middle = shots[(count - 1) / 2]!;
      const aim = Math.atan2(sub.y - middle.y, sub.x - middle.x);
      const flight = Math.atan2(middle.vy, middle.vx);
      expect(Math.cos(flight - aim)).toBeCloseTo(1, 2);
    }
  });

  it('calls piranhas that drop no coins', () => {
    const sim = fight();
    until(sim, () => sim.state.boss?.attacks === 2);
    const { enemies } = sim.state;
    expect(enemies.map((e) => e.kind)).toEqual(['fish', 'fish', 'fish']);
    expect(new Set(enemies.map((e) => e.id)).size).toBe(3);
    enemies.forEach((e) => (e.health = 0));
    until(sim, () => sim.state.enemies.length === 0);
    expect(sim.state.coins).toHaveLength(0);
  });

  it('dashes at the boat: waiting hurts, getting away in time does not', () => {
    const dash = (moveY: number) => {
      const sim = fight();
      until(sim, windup(sim, 'dash'));
      sim.state.bullets.length = 0;
      sim.state.enemies.length = 0;
      const lock = () => sim.state.boss!.modeTime <= ANGLER.dash.lockSeconds;
      until(sim, lock);
      // Only what the dash does counts.
      sim.state.sub.invulnerable = 0;
      const { health } = sim.state.sub;
      until(sim, () => sim.state.boss!.mode === 'rest', { moveY });
      return health - sim.state.sub.health;
    };
    expect(dash(0)).toBeGreaterThan(0);
    expect(dash(1)).toBe(0);
  });
});
