import { BALANCE } from './balance';

export type BossKind = keyof typeof BALANCE.bosses;
export const BOSS_KINDS = Object.keys(BALANCE.bosses) as BossKind[];

/** Used in this order, again and again (GDD §4.3). */
const ATTACKS = ['fan', 'call', 'dash'] as const;
export type BossAttack = (typeof ATTACKS)[number];

/** Boss levels end travelling right, so the boss is always on the right and looks left. */
export interface Boss {
  kind: BossKind;
  health: number;
  maxHealth: number;
  /** World position now and one tick ago. */
  x: number;
  y: number;
  px: number;
  py: number;
  /** Position relative to the camera. */
  ox: number;
  oy: number;
  age: number;
  /** `windup` announces the next attack. */
  mode: 'arrive' | 'rest' | 'windup' | 'dash' | 'return';
  /** Seconds left in `rest` and `windup`. */
  modeTime: number;
  /** The announced or latest attack. */
  attack: BossAttack;
  /** Number of attacks so far. */
  attacks: number;
}

export function createBoss(kind: BossKind, camera: { x: number; y: number }): Boss {
  const { health, radius } = BALANCE.bosses[kind];
  const ox = BALANCE.view.width / 2 + BALANCE.spawnMargin + radius;
  const x = camera.x + ox;
  const { y } = camera;
  return {
    kind,
    health,
    maxHealth: health,
    x,
    y,
    px: x,
    py: y,
    ox,
    oy: 0,
    age: 0,
    mode: 'arrive',
    modeTime: 0,
    attack: ATTACKS[0],
    attacks: 0,
  };
}

/** From half health on it attacks faster. */
export function isAngry(boss: Boss): boolean {
  return boss.health <= boss.maxHealth / 2;
}

/**
 * Moves the boss by one tick. Returns the attack that starts in this tick, if any.
 * `targetY` is the height of the boat relative to the camera.
 */
export function stepBoss(boss: Boss, targetY: number): BossAttack | null {
  const dt = BALANCE.tickSeconds;
  const b = BALANCE.bosses[boss.kind];
  boss.age += dt;
  const rest = () => {
    boss.mode = 'rest';
    boss.modeTime = isAngry(boss) ? b.angryRestSeconds : b.restSeconds;
  };
  const swimTo = (y: number) => {
    const goal = Math.min(Math.max(y, -b.reach), b.reach);
    const step = b.swimSpeed * dt;
    boss.oy += Math.min(Math.max(goal - boss.oy, -step), step);
  };

  switch (boss.mode) {
    case 'arrive':
      boss.ox -= b.arriveSpeed * dt;
      if (boss.ox <= b.home) rest();
      return null;
    case 'rest':
      swimTo(Math.sin(boss.age * b.swayRate) * b.reach);
      boss.modeTime -= dt;
      if (boss.modeTime > 0) return null;
      boss.mode = 'windup';
      boss.modeTime = b.windupSeconds;
      boss.attack = ATTACKS[boss.attacks % ATTACKS.length]!;
      return null;
    case 'windup':
      // Takes aim for the dash, and then holds still so that there is time to get away.
      if (boss.attack === 'dash' && boss.modeTime > b.dash.lockSeconds) swimTo(targetY);
      boss.modeTime -= dt;
      if (boss.modeTime > 0) return null;
      boss.attacks++;
      if (boss.attack === 'dash') boss.mode = 'dash';
      else rest();
      return boss.attack;
    case 'dash':
      boss.ox -= b.dash.speed * dt;
      if (boss.ox <= b.dash.turnAt) boss.mode = 'return';
      return null;
    case 'return':
      boss.ox += b.dash.returnSpeed * dt;
      if (boss.ox >= b.home) rest();
      return null;
  }
}
