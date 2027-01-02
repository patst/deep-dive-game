import { BALANCE } from './balance';
import { createBoss, isAngry, stepBoss, type Boss, type BossKind } from './boss';
import { COIN_GAP, type EnemyKind, type LevelDef } from './level';
import { buildRail, sampleRail, turnAt, type Rail } from './rail';
import { createRng, nextRange, type RngState } from './rng';
import type { SkillId } from './skills';
import { computeStats, type Stats } from './stats';

/** What the player does in one tick. */
export interface TickInput {
  /** Keyboard direction, each axis in [-1, 1]. */
  moveX: number;
  moveY: number;
  /** Finger or mouse movement since the last tick, in world units. */
  dragX: number;
  dragY: number;
  /** Skill to use now; has no effect while it recharges. */
  skill?: SkillId | null;
}

/** A moving thing. `px`/`py` are its position one tick ago, for interpolation in the renderer. */
export interface Body {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface Bullet extends Body {
  kind: 'torpedo' | 'seeker' | 'enemy' | 'test';
  /** Velocity relative to the camera, so bullets feel the same in every scroll direction. */
  vx: number;
  vy: number;
}

export interface Enemy extends Body {
  id: number;
  kind: EnemyKind;
  health: number;
  /** Seconds since it appeared. */
  age: number;
  /** Direction of travel of the camera when it appeared, in radians. */
  heading: number;
  /** Start of the swaying, so groups don't move in step. */
  phase: number;
  /** Puffers only. */
  mode: 'arrive' | 'hold' | 'leave';
  /** Seconds left in the current mode, and until the next shot. */
  modeTime: number;
  shotTime: number;
}

export interface Coin extends Body {
  /** Rail distance after which it has been left behind. */
  until: number;
}

export interface Rock {
  x: number;
  y: number;
  radius: number;
}

/** What happened in a tick, for effects and sound. Has no influence on the rules. */
export interface SimEvent {
  type:
    | 'shot'
    | 'enemyShot'
    | 'hurt'
    | 'hit'
    | 'destroyed'
    | 'coin'
    | 'blocked'
    | 'seeker'
    | 'shield'
    | 'sonar'
    /** The boss announces an attack: `Boss.attack`. */
    | 'warning'
    | 'bossDefeated';
  x: number;
  y: number;
}

export interface SimState {
  tick: number;
  status: 'playing' | 'won' | 'lost';
  rng: RngState;
  /** Distance travelled along the rail. */
  distance: number;
  camera: Body & { heading: number; pHeading: number };
  /** `tx`/`ty`: where the boat is going, and `ox`/`oy`: where it is, both relative to the camera. */
  sub: Body & {
    ox: number;
    oy: number;
    tx: number;
    ty: number;
    health: number;
    maxHealth: number;
    /** Seconds left without damage. */
    invulnerable: number;
  };
  cooldown: number;
  /** The skills on board and the seconds until each can be used again. */
  skills: { id: SkillId; left: number }[];
  /** Seconds left of the shield. */
  shield: number;
  bullets: Bullet[];
  enemies: Enemy[];
  /** Number of entries of `Sim.spawns` that have appeared. */
  spawned: number;
  nextEnemyId: number;
  /** From the end of the rail on, if the level has one. */
  boss: Boss | null;
  coins: Coin[];
  coinsCollected: number;
  events: SimEvent[];
  /** Number of test bullets to keep in play, and how many have touched the boat. */
  testBullets: number;
  testHits: number;
}

export interface Sim {
  readonly rail: Rail;
  /** Single enemies in order of appearance (groups are split up). */
  readonly spawns: readonly { at: number; enemy: EnemyKind; across: number }[];
  readonly rocks: readonly Rock[];
  /** Multiplies the health of all enemies. */
  readonly toughness: number;
  readonly stats: Stats;
  readonly boss: BossKind | null;
  readonly state: SimState;
}

export interface SimOptions {
  seed?: number;
  /** Distance along the rail to start at; what comes before it is skipped. */
  start?: number;
  testBullets?: number;
  /** The boat's values including upgrades; without them if left out. */
  stats?: Stats;
  skills?: readonly SkillId[];
}

const DT = BALANCE.tickSeconds;
const HALF_WIDTH = BALANCE.view.width / 2;
const HALF_HEIGHT = BALANCE.view.height / 2;

export function createSim(level: LevelDef, options: SimOptions = {}): Sim {
  const rail = buildRail(level.segments, BALANCE.rail.turnRadius);
  const distance = Math.min(Math.max(options.start ?? 0, 0), rail.length);
  const { x, y, heading } = sampleRail(rail, distance);
  const ox = -Math.cos(heading) * BALANCE.view.width * 0.25;
  const oy = -Math.sin(heading) * BALANCE.view.height * 0.25;
  const stats = options.stats ?? computeStats([]);
  const wanted = Math.floor(options.testBullets ?? 0);

  const spawns = level.spawns
    .flatMap(({ at, enemy, across, count = 1, gap = 0 }) =>
      Array.from({ length: count }, (_, i) => ({ at: at + i * gap, enemy, across })),
    )
    .filter((s) => s.at >= distance)
    .sort((a, b) => a.at - b.at);
  const rocks = level.rocks.map(({ at, across, radius }) => ({
    ...beside(rail, at, across),
    radius,
  }));
  const coins = level.coins.flatMap(({ at, across, count, wave = 0 }) =>
    Array.from({ length: count }, (_, i): Coin => {
      const along = at + i * COIN_GAP;
      const spot = beside(rail, along, across + Math.sin(i * 0.7) * wave);
      return { ...spot, px: spot.x, py: spot.y, until: along + HALF_WIDTH + 4 };
    }),
  );

  return {
    rail,
    spawns,
    rocks,
    toughness: level.toughness,
    stats,
    boss: level.boss ?? null,
    state: {
      tick: 0,
      status: 'playing',
      rng: createRng(options.seed ?? 1),
      distance,
      camera: { x, y, px: x, py: y, heading, pHeading: heading },
      sub: {
        x: x + ox,
        y: y + oy,
        px: x + ox,
        py: y + oy,
        ox,
        oy,
        tx: ox,
        ty: oy,
        health: stats.health,
        maxHealth: stats.health,
        invulnerable: 0,
      },
      cooldown: 0,
      skills: (options.skills ?? []).map((id) => ({ id, left: 0 })),
      shield: 0,
      bullets: [],
      enemies: [],
      spawned: 0,
      nextEnemyId: 0,
      boss: null,
      coins: coins.filter((c) => c.until > distance),
      coinsCollected: 0,
      events: [],
      testBullets: Math.min(Math.max(wanted, 0), BALANCE.testBullets.max),
      testHits: 0,
    },
  };
}

/** The point `across` units to the left of the rail at a distance. */
function beside(rail: Rail, distance: number, across: number): { x: number; y: number } {
  const { x, y, heading } = sampleRail(rail, distance);
  return { x: x - Math.sin(heading) * across, y: y + Math.cos(heading) * across };
}

/**
 * Advances the simulation by one fixed tick. Changes the state in place: copying hundreds of
 * bullets 60 times a second would only produce garbage (ADR-0003).
 */
export function stepSim(sim: Sim, input: TickInput): void {
  const { rail, state } = sim;
  const { camera, sub } = state;
  state.events.length = 0;
  camera.pHeading = camera.heading;
  remember(camera);
  remember(sub);
  state.bullets.forEach(remember);
  state.enemies.forEach(remember);
  state.coins.forEach(remember);
  if (state.boss) remember(state.boss);
  if (state.status !== 'playing') return;
  state.tick++;

  state.distance = Math.min(state.distance + scrollSpeed(sim) * DT, rail.length);
  Object.assign(camera, sampleRail(rail, state.distance));
  sub.invulnerable = Math.max(0, sub.invulnerable - DT);

  steer(state, input);
  updateSkills(sim, input.skill ?? null);
  spawnEnemies(sim);
  moveEnemies(sim);
  moveBoss(sim);
  moveBullets(sim);
  touchRocks(sim);
  moveCoins(state);
  fire(sim);
  keepTestBullets(state);

  if (sub.health <= 0) state.status = 'lost';
  else if (sim.boss ? state.boss && state.boss.health <= 0 : state.distance >= rail.length) {
    state.status = 'won';
  }
}

function scrollSpeed({ rail, boss, state }: Sim): number {
  const { scrollSpeed: full, slowDown, minSpeed } = BALANCE.rail;
  if (!boss) return full;
  return Math.max(minSpeed, full * Math.min(1, (rail.length - state.distance) / slowDown));
}

function remember(body: Body): void {
  body.px = body.x;
  body.py = body.y;
}

/** GDD §3.3: keys set a speed; dragging moves the target point, which the boat follows. */
function steer({ camera, sub }: SimState, input: TickInput): void {
  const { edgeMargin, keySpeed, dragSpeed } = BALANCE.sub;
  const length = Math.hypot(input.moveX, input.moveY);
  if (length > 0) {
    // Diagonals are not faster.
    const step = (keySpeed * DT) / Math.max(1, length);
    sub.tx = sub.ox + input.moveX * step;
    sub.ty = sub.oy + input.moveY * step;
  }
  sub.tx = clamp(sub.tx + input.dragX, HALF_WIDTH - edgeMargin);
  sub.ty = clamp(sub.ty + input.dragY, HALF_HEIGHT - edgeMargin);

  const dx = sub.tx - sub.ox;
  const dy = sub.ty - sub.oy;
  const gap = Math.hypot(dx, dy);
  const part = gap > 0 ? Math.min(1, (dragSpeed * DT) / gap) : 0;
  sub.ox += dx * part;
  sub.oy += dy * part;
  sub.x = camera.x + sub.ox;
  sub.y = camera.y + sub.oy;
}

/** GDD §5.4 */
function updateSkills(sim: Sim, wanted: SkillId | null): void {
  const { state } = sim;
  state.shield = Math.max(0, state.shield - DT);
  for (const skill of state.skills) {
    skill.left = Math.max(0, skill.left - DT);
    if (skill.id !== wanted || skill.left > 0) continue;
    skill.left = BALANCE.skills[skill.id].cooldown;
    if (skill.id === 'shield') {
      state.shield = BALANCE.skills.shield.seconds;
      state.events.push({ type: 'shield', x: state.sub.x, y: state.sub.y });
    } else if (skill.id === 'sonar') sonar(sim);
    else launch(state, 'seeker', BALANCE.skills.seeker.speed);
  }
}

/** Clears all enemy bullets and hits everything close to the boat. */
function sonar(sim: Sim): void {
  const { state, stats } = sim;
  const { sub, boss } = state;
  const { radius, power } = BALANCE.skills.sonar;
  state.events.push({ type: 'sonar', x: sub.x, y: sub.y });
  state.bullets = state.bullets.filter((b) => {
    if (b.kind !== 'enemy') return true;
    state.events.push({ type: 'blocked', x: b.x, y: b.y });
    return false;
  });
  for (const e of [...state.enemies]) {
    if (near(e, sub, radius + BALANCE.enemies[e.kind].radius)) {
      damageEnemy(state, e, stats.attack * power, e);
    }
  }
  if (boss && near(boss, sub, radius + BALANCE.bosses[boss.kind].radius)) {
    damageBoss(state, boss, stats.attack * power, boss);
  }
}

/** Turns a seeker towards the boss or the strongest enemy in the play area. */
function seek(b: Bullet, { boss, camera, enemies }: SimState): void {
  let target: Point | null = boss;
  let most = 0;
  if (!boss) {
    for (const e of enemies) {
      if (e.health <= most || outside(e, camera, 0)) continue;
      most = e.health;
      target = e;
    }
  }
  if (!target) return;
  const { speed, turnRate } = BALANCE.skills.seeker;
  const now = Math.atan2(b.vy, b.vx);
  const wanted = Math.atan2(target.y - b.y, target.x - b.x);
  const turn = Math.atan2(Math.sin(wanted - now), Math.cos(wanted - now));
  const angle = now + clamp(turn, turnRate * DT);
  b.vx = Math.cos(angle) * speed;
  b.vy = Math.sin(angle) * speed;
}

/** Distance from the camera centre to the edge of the play area in the direction of travel. */
function reachAhead(heading: number): number {
  return Math.abs(Math.cos(heading)) > 0.5 ? HALF_WIDTH : HALF_HEIGHT;
}

function spawnEnemies(sim: Sim): void {
  const { spawns, state } = sim;
  for (; state.spawned < spawns.length; state.spawned++) {
    const spawn = spawns[state.spawned]!;
    if (spawn.at > state.distance) return;
    addEnemy(sim, spawn.enemy, spawn.across);
  }
}

/** Puts an enemy ahead of the play area. */
function addEnemy({ toughness, state }: Sim, kind: EnemyKind, across: number): void {
  const { camera, rng } = state;
  const { heading } = camera;
  const ahead = reachAhead(heading) + BALANCE.spawnMargin;
  const x = camera.x + Math.cos(heading) * ahead - Math.sin(heading) * across;
  const y = camera.y + Math.sin(heading) * ahead + Math.cos(heading) * across;
  state.enemies.push({
    id: state.nextEnemyId++,
    kind,
    health: BALANCE.enemies[kind].health * toughness,
    x,
    y,
    px: x,
    py: y,
    age: 0,
    heading,
    phase: nextRange(rng, 0, Math.PI * 2),
    mode: 'arrive',
    modeTime: 0,
    shotTime: 0,
  });
}

/** GDD §4.3 */
function moveBoss(sim: Sim): void {
  const { state } = sim;
  const { camera, sub } = state;
  if (!sim.boss || state.distance < sim.rail.length) return;
  const boss = (state.boss ??= createBoss(sim.boss, camera));
  const { mode } = boss;
  const attack = stepBoss(boss, sub.oy);
  boss.x = camera.x + boss.ox;
  boss.y = camera.y + boss.oy;
  if (boss.mode === 'windup' && mode !== 'windup') {
    state.events.push({ type: 'warning', x: boss.x, y: boss.y });
  }

  const { radius, contact, fan, call } = BALANCE.bosses[boss.kind];
  if (attack === 'fan') {
    const count = isAngry(boss) ? fan.angryBullets : fan.bullets;
    const mouth = { x: boss.x - radius, y: boss.y };
    for (let i = 0; i < count; i++) shootAt(state, mouth, (i - (count - 1) / 2) * fan.gap);
  } else if (attack === 'call') {
    for (const across of call) addEnemy(sim, 'fish', across);
  }
  if (near(boss, sub, radius + BALANCE.sub.radius)) hurt(state, contact);
}

/** GDD §4.4 */
function moveEnemies({ rail, state }: Sim): void {
  const { camera, sub } = state;
  const shiftX = camera.x - camera.px;
  const shiftY = camera.y - camera.py;
  let kept = 0;
  for (const e of state.enemies) {
    e.age += DT;
    if (e.kind !== 'mine') {
      // Speeds along the direction of travel and to its left, relative to the camera.
      const [ahead, left] = e.kind === 'fish' ? swim(e) : hover(e, state, rail);
      const cos = Math.cos(e.heading);
      const sin = Math.sin(e.heading);
      e.x += (cos * ahead - sin * left) * DT + shiftX;
      e.y += (sin * ahead + cos * left) * DT + shiftY;
    }
    if (outside(e, camera, BALANCE.despawnMargin)) continue;

    const { radius, contact } = BALANCE.enemies[e.kind];
    const rammed =
      near(e, sub, radius + BALANCE.sub.radius) && (state.shield > 0 || hurt(state, contact));
    if (rammed && e.kind !== 'puffer') {
      // Rammed enemies break, but drop nothing.
      state.events.push({ type: 'destroyed', x: e.x, y: e.y });
      continue;
    }
    state.enemies[kept++] = e;
  }
  state.enemies.length = kept;
}

function swim(e: Enemy): [number, number] {
  const { speed, sway, swayRate } = BALANCE.enemies.fish;
  return [-speed, Math.cos(e.age * swayRate + e.phase) * sway * swayRate];
}

function hover(e: Enemy, state: SimState, rail: Rail): [number, number] {
  const { speed, holdAt, holdSeconds, shotInterval } = BALANCE.enemies.puffer;
  const bob = Math.cos(e.age * 1.5 + e.phase);
  // It doesn't follow into another scroll direction.
  if (turnAt(rail, state.distance) !== null) e.mode = 'leave';
  if (e.mode === 'leave') return [speed, 0];
  if (e.mode === 'arrive') {
    const { camera } = state;
    const ahead = (e.x - camera.px) * Math.cos(e.heading) + (e.y - camera.py) * Math.sin(e.heading);
    if (ahead > reachAhead(e.heading) * holdAt) return [-speed, 0];
    e.mode = 'hold';
    e.modeTime = holdSeconds;
    e.shotTime = shotInterval / 2;
  }
  e.modeTime -= DT;
  e.shotTime -= DT;
  if (e.modeTime <= 0) e.mode = 'leave';
  if (e.shotTime <= 0) {
    e.shotTime += shotInterval;
    shootAt(state, e);
  }
  return [0, bob];
}

/** Shoots at the boat, or `offset` radians beside it. */
function shootAt({ bullets, events, sub }: SimState, from: Point, offset = 0): void {
  const { x, y } = from;
  const angle = Math.atan2(sub.y - y, sub.x - x) + offset;
  const { speed } = BALANCE.enemyBullet;
  const vx = Math.cos(angle) * speed;
  const vy = Math.sin(angle) * speed;
  bullets.push({ kind: 'enemy', x, y, px: x, py: y, vx, vy });
  events.push({ type: 'enemyShot', x, y });
}

function moveBullets(sim: Sim): void {
  const { state } = sim;
  const { camera, bullets } = state;
  const shiftX = camera.x - camera.px;
  const shiftY = camera.y - camera.py;
  let kept = 0;
  for (const b of bullets) {
    if (b.kind === 'seeker') seek(b, state);
    b.x += b.vx * DT + shiftX;
    b.y += b.vy * DT + shiftY;
    if (outside(b, camera, 1) || bulletHits(b, sim)) continue;
    bullets[kept++] = b;
  }
  bullets.length = kept;
}

/** Applies what the bullet touches; true if that uses it up. */
function bulletHits(b: Bullet, { rocks, state, stats }: Sim): boolean {
  const { sub, enemies, events } = state;
  if (b.kind === 'test') {
    if (!near(b, sub, BALANCE.sub.radius + BALANCE.testBullets.radius)) return false;
    state.testHits++;
    return true;
  }
  const { radius } =
    b.kind === 'torpedo'
      ? BALANCE.torpedo
      : b.kind === 'seeker'
        ? BALANCE.skills.seeker
        : BALANCE.enemyBullet;
  // Seekers pass over rock: they can't steer around it.
  if (b.kind !== 'seeker' && rocks.some((r) => near(b, r, r.radius + radius))) {
    events.push({ type: 'blocked', x: b.x, y: b.y });
    return true;
  }
  if (b.kind === 'enemy') {
    if (!near(b, sub, BALANCE.sub.radius + radius)) return false;
    hurt(state, BALANCE.enemyBullet.damage);
    return true;
  }
  const damage = stats.attack * (b.kind === 'seeker' ? BALANCE.skills.seeker.power : 1);
  const enemy = enemies.find((e) => near(b, e, BALANCE.enemies[e.kind].radius + radius));
  if (enemy) {
    damageEnemy(state, enemy, damage, b);
    return true;
  }
  const { boss } = state;
  if (!boss || boss.health <= 0) return false;
  if (!near(b, boss, BALANCE.bosses[boss.kind].radius + radius)) return false;
  damageBoss(state, boss, damage, b);
  return true;
}

/** `at`: where it was hit. */
function damageEnemy(state: SimState, enemy: Enemy, damage: number, at: Point): void {
  enemy.health -= damage;
  if (enemy.health > 0) {
    state.events.push({ type: 'hit', x: at.x, y: at.y });
    return;
  }
  state.events.push({ type: 'destroyed', x: enemy.x, y: enemy.y });
  state.enemies.splice(state.enemies.indexOf(enemy), 1);
  // What the boss calls drops nothing: waiting during the fight must not pay off.
  if (!state.boss) dropCoins(state, enemy);
}

function damageBoss(state: SimState, boss: Boss, damage: number, at: Point): void {
  if (boss.health <= 0) return;
  boss.health = Math.max(0, boss.health - damage);
  if (boss.health > 0) state.events.push({ type: 'hit', x: at.x, y: at.y });
  else state.events.push({ type: 'bossDefeated', x: boss.x, y: boss.y });
}

/** GDD §4.2: returns false while the boat can't be hurt. */
function hurt(state: SimState, amount: number): boolean {
  const { sub } = state;
  if (state.shield > 0 || sub.invulnerable > 0 || sub.health <= 0) return false;
  sub.health = Math.max(0, sub.health - amount);
  sub.invulnerable = BALANCE.sub.invulnerableSeconds;
  state.events.push({ type: 'hurt', x: sub.x, y: sub.y });
  return true;
}

/** GDD §4.5 */
function touchRocks({ rocks, state }: Sim): void {
  if (rocks.some((r) => near(state.sub, r, r.radius + BALANCE.sub.radius))) {
    hurt(state, BALANCE.rockDamage);
  }
}

function dropCoins(state: SimState, enemy: Enemy): void {
  const { coins } = BALANCE.enemies[enemy.kind];
  for (let i = 0; i < coins; i++) {
    const angle = (i / coins) * Math.PI * 2;
    const spread = coins > 1 ? 0.9 : 0;
    const x = enemy.x + Math.cos(angle) * spread;
    const y = enemy.y + Math.sin(angle) * spread;
    state.coins.push({ x, y, px: x, py: y, until: state.distance + BALANCE.view.width + 4 });
  }
}

/** GDD §5: coins stay where they are; close ones are drawn to the boat. */
function moveCoins(state: SimState): void {
  const { sub, coins } = state;
  const { pickUp, magnet, magnetSpeed } = BALANCE.coin;
  let kept = 0;
  for (const c of coins) {
    if (state.distance > c.until) continue;
    const dx = sub.x - c.x;
    const dy = sub.y - c.y;
    const gap = Math.hypot(dx, dy);
    if (gap < pickUp) {
      state.coinsCollected++;
      state.events.push({ type: 'coin', x: c.x, y: c.y });
      continue;
    }
    if (gap < magnet) {
      c.x += (dx / gap) * magnetSpeed * DT;
      c.y += (dy / gap) * magnetSpeed * DT;
    }
    coins[kept++] = c;
  }
  coins.length = kept;
}

/** GDD §4.1: the boat fires by itself, always in the direction of travel. */
function fire({ state, stats }: Sim): void {
  state.cooldown -= DT;
  if (state.cooldown > 1e-9) return;
  state.cooldown += 1 / stats.fireRate;
  launch(state, 'torpedo', BALANCE.torpedo.speed);
}

/** Starts at the bow in the direction of travel. */
function launch(state: SimState, kind: 'torpedo' | 'seeker', speed: number): void {
  const { muzzle } = BALANCE.torpedo;
  const cos = Math.cos(state.camera.heading);
  const sin = Math.sin(state.camera.heading);
  const x = state.sub.x + cos * muzzle;
  const y = state.sub.y + sin * muzzle;
  state.bullets.push({ kind, x, y, px: x, py: y, vx: cos * speed, vy: sin * speed });
  state.events.push({ type: kind === 'seeker' ? 'seeker' : 'shot', x, y });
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

interface Point {
  x: number;
  y: number;
}

function near(a: Point, b: Point, reach: number): boolean {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < reach * reach;
}

function outside(a: Point, camera: Point, margin: number): boolean {
  return (
    Math.abs(a.x - camera.x) > HALF_WIDTH + margin ||
    Math.abs(a.y - camera.y) > HALF_HEIGHT + margin
  );
}

function clamp(value: number, limit: number): number {
  return Math.min(Math.max(value, -limit), limit);
}
