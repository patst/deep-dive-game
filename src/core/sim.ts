import { BALANCE } from './balance';
import type { LevelDef } from './level';
import { buildRail, sampleRail, type Rail } from './rail';
import { createRng, nextRange, type RngState } from './rng';

/** What the player does in one tick. */
export interface TickInput {
  /** Keyboard direction, each axis in [-1, 1]. */
  moveX: number;
  moveY: number;
  /** Finger or mouse movement since the last tick, in world units. */
  dragX: number;
  dragY: number;
}

/** A moving thing. `px`/`py` are its position one tick ago, for interpolation in the renderer. */
export interface Body {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface Bullet extends Body {
  kind: 'torpedo' | 'test';
  /** Velocity relative to the camera, so bullets feel the same in every scroll direction. */
  vx: number;
  vy: number;
}

export interface SimState {
  tick: number;
  status: 'playing' | 'finished';
  rng: RngState;
  /** Distance travelled along the rail. */
  distance: number;
  camera: Body & { heading: number; pHeading: number };
  /** `tx`/`ty`: where the boat is going, and `ox`/`oy`: where it is, both relative to the camera. */
  sub: Body & { ox: number; oy: number; tx: number; ty: number };
  cooldown: number;
  bullets: Bullet[];
  /** Number of test bullets to keep in play, and how many have touched the boat. */
  testBullets: number;
  testHits: number;
}

export interface Sim {
  readonly rail: Rail;
  readonly state: SimState;
}

export interface SimOptions {
  seed?: number;
  /** Distance along the rail to start at. */
  start?: number;
  testBullets?: number;
}

export function createSim(level: LevelDef, options: SimOptions = {}): Sim {
  const rail = buildRail(level.segments, BALANCE.rail.turnRadius);
  const distance = Math.min(Math.max(options.start ?? 0, 0), rail.length);
  const { x, y, heading } = sampleRail(rail, distance);
  const ox = -Math.cos(heading) * BALANCE.view.width * 0.25;
  const oy = -Math.sin(heading) * BALANCE.view.height * 0.25;
  const wanted = Math.floor(options.testBullets ?? 0);
  return {
    rail,
    state: {
      tick: 0,
      status: 'playing',
      rng: createRng(options.seed ?? 1),
      distance,
      camera: { x, y, px: x, py: y, heading, pHeading: heading },
      sub: { x: x + ox, y: y + oy, px: x + ox, py: y + oy, ox, oy, tx: ox, ty: oy },
      cooldown: 0,
      bullets: [],
      testBullets: Math.min(Math.max(wanted, 0), BALANCE.testBullets.max),
      testHits: 0,
    },
  };
}

/**
 * Advances the simulation by one fixed tick. Changes the state in place: copying hundreds of
 * bullets 60 times a second would only produce garbage (ADR-0003).
 */
export function stepSim({ rail, state }: Sim, input: TickInput): void {
  const { camera, sub } = state;
  camera.px = camera.x;
  camera.py = camera.y;
  camera.pHeading = camera.heading;
  sub.px = sub.x;
  sub.py = sub.y;
  for (const b of state.bullets) {
    b.px = b.x;
    b.py = b.y;
  }
  if (state.status !== 'playing') return;
  state.tick++;

  state.distance = Math.min(
    state.distance + BALANCE.rail.scrollSpeed * BALANCE.tickSeconds,
    rail.length,
  );
  Object.assign(camera, sampleRail(rail, state.distance));

  steer(state, input);
  moveBullets(state);
  fire(state);
  keepTestBullets(state);
  if (state.distance >= rail.length) state.status = 'finished';
}

/** GDD §3.3: keys set a speed; dragging moves the target point, which the boat follows. */
function steer({ camera, sub }: SimState, input: TickInput): void {
  const { edgeMargin, keySpeed, dragSpeed } = BALANCE.sub;
  const length = Math.hypot(input.moveX, input.moveY);
  if (length > 0) {
    // Diagonals are not faster.
    const step = (keySpeed * BALANCE.tickSeconds) / Math.max(1, length);
    sub.tx = sub.ox + input.moveX * step;
    sub.ty = sub.oy + input.moveY * step;
  }
  const maxX = BALANCE.view.width / 2 - edgeMargin;
  const maxY = BALANCE.view.height / 2 - edgeMargin;
  sub.tx = clamp(sub.tx + input.dragX, maxX);
  sub.ty = clamp(sub.ty + input.dragY, maxY);

  const dx = sub.tx - sub.ox;
  const dy = sub.ty - sub.oy;
  const gap = Math.hypot(dx, dy);
  const part = gap > 0 ? Math.min(1, (dragSpeed * BALANCE.tickSeconds) / gap) : 0;
  sub.ox += dx * part;
  sub.oy += dy * part;
  sub.x = camera.x + sub.ox;
  sub.y = camera.y + sub.oy;
}

function moveBullets(state: SimState): void {
  const { camera, sub, bullets } = state;
  const dt = BALANCE.tickSeconds;
  const shiftX = camera.x - camera.px;
  const shiftY = camera.y - camera.py;
  const maxX = BALANCE.view.width / 2 + 1;
  const maxY = BALANCE.view.height / 2 + 1;
  const reach = BALANCE.sub.radius + BALANCE.testBullets.radius;
  let kept = 0;
  for (const b of bullets) {
    b.x += b.vx * dt + shiftX;
    b.y += b.vy * dt + shiftY;
    if (Math.abs(b.x - camera.x) > maxX || Math.abs(b.y - camera.y) > maxY) continue;
    if (b.kind === 'test' && (b.x - sub.x) ** 2 + (b.y - sub.y) ** 2 < reach * reach) {
      state.testHits++;
      continue;
    }
    bullets[kept++] = b;
  }
  bullets.length = kept;
}

/** GDD §4.1: the boat fires by itself, always in the direction of travel. */
function fire(state: SimState): void {
  state.cooldown -= BALANCE.tickSeconds;
  if (state.cooldown > 1e-9) return;
  const { interval, speed, muzzle } = BALANCE.torpedo;
  state.cooldown += interval;
  const cos = Math.cos(state.camera.heading);
  const sin = Math.sin(state.camera.heading);
  const x = state.sub.x + cos * muzzle;
  const y = state.sub.y + sin * muzzle;
  state.bullets.push({ kind: 'torpedo', x, y, px: x, py: y, vx: cos * speed, vy: sin * speed });
}

/** Refills the test load from the edges of the play area. */
function keepTestBullets({ bullets, camera, rng, testBullets }: SimState): void {
  if (testBullets === 0) return;
  let missing = testBullets;
  for (const b of bullets) if (b.kind === 'test') missing--;
  const { width, height } = BALANCE.view;
  for (; missing > 0; missing--) {
    // A random direction, starting on the edge it comes from and aimed across the middle.
    const angle = nextRange(rng, -Math.PI, Math.PI);
    const scale = 0.5 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const x = camera.x - Math.cos(angle) * scale * width;
    const y = camera.y - Math.sin(angle) * scale * height;
    const aim = angle + nextRange(rng, -0.7, 0.7);
    const speed = nextRange(rng, BALANCE.testBullets.minSpeed, BALANCE.testBullets.maxSpeed);
    const vx = Math.cos(aim) * speed;
    const vy = Math.sin(aim) * speed;
    bullets.push({ kind: 'test', x, y, px: x, py: y, vx, vy });
  }
}

function clamp(value: number, limit: number): number {
  return Math.min(Math.max(value, -limit), limit);
}
