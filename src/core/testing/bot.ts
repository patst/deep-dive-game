import { BALANCE } from '../balance';
import type { Boss } from '../boss';
import { sampleRail } from '../rail';
import type { Sim, TickInput } from '../sim';

const IDLE: TickInput = { moveX: 0, moveY: 0, dragX: 0, dragY: 0 };
const LOOK_AHEAD = [0.1, 0.25, 0.4, 0.6, 0.8, 1];

/**
 * A simple test player with keyboard controls: it looks one second ahead in nine directions,
 * avoids what would touch it, and otherwise lines up with coins and enemies. It proves that a
 * level can be finished; it is not a measure of how hard a level is for people.
 */
export function createBot(): (sim: Sim) => TickInput {
  let input = IDLE;
  return (sim) => {
    if (sim.state.tick % 4 === 0) input = decide(sim);
    return input;
  };
}

function decide({ rail, rocks, state }: Sim): TickInput {
  const { sub, camera } = state;
  const { radius, keySpeed, edgeMargin } = BALANCE.sub;
  const forward = { x: Math.cos(camera.heading), y: Math.sin(camera.heading) };
  const hazards = [
    ...(state.boss ? [bossHazard(state.boss)] : []),
    ...state.bullets
      .filter((b) => b.kind === 'enemy')
      .map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, r: 0.3, fixed: false, wait: 0 })),
    ...state.enemies.map((e) => {
      const { radius: r } = BALANCE.enemies[e.kind];
      const speed = e.kind === 'fish' ? -BALANCE.enemies.fish.speed : 0;
      const fixed = e.kind === 'mine';
      return { x: e.x, y: e.y, vx: forward.x * speed, vy: forward.y * speed, r, fixed, wait: 0 };
    }),
    ...rocks
      .filter((r) => Math.hypot(r.x - sub.x, r.y - sub.y) < 30)
      .map((r) => ({ x: r.x, y: r.y, vx: 0, vy: 0, r: r.radius, fixed: true, wait: 0 })),
  ];
  // Where it would like to be across the direction of travel.
  const across = (p: { x: number; y: number }) =>
    -(p.x - camera.x) * forward.y + (p.y - camera.y) * forward.x;
  const ahead = (p: { x: number; y: number }) =>
    (p.x - sub.x) * forward.x + (p.y - sub.y) * forward.y;
  // In the line of a dash is no place to be.
  const boss = state.boss && state.boss.attack !== 'dash' ? [state.boss] : [];
  const wanted = [...state.coins, ...state.enemies, ...boss]
    .filter((p) => ahead(p) > 2 && ahead(p) < 20 && Math.abs(across(p)) < 16)
    .sort((a, b) => ahead(a) - ahead(b))[0];
  const goal = wanted ? across(wanted) : 0;

  let best = IDLE;
  let bestCost = Infinity;
  for (const moveX of [0, 1, -1]) {
    for (const moveY of [0, 1, -1]) {
      const scale = keySpeed / Math.max(1, Math.hypot(moveX, moveY));
      let cost = (Math.abs(moveX) + Math.abs(moveY)) * 0.01;
      for (const t of LOOK_AHEAD) {
        const pose = sampleRail(rail, state.distance + BALANCE.rail.scrollSpeed * t);
        const limitX = BALANCE.view.width / 2 - edgeMargin;
        const limitY = BALANCE.view.height / 2 - edgeMargin;
        // It moves for a moment and then waits.
        const time = Math.min(t, 0.4);
        const ox = Math.min(Math.max(sub.ox + moveX * scale * time, -limitX), limitX);
        const oy = Math.min(Math.max(sub.oy + moveY * scale * time, -limitY), limitY);
        const me = { x: pose.x + ox, y: pose.y + oy };
        for (const h of hazards) {
          const hx = h.x + (h.fixed ? 0 : h.vx * Math.max(0, t - h.wait) + pose.x - camera.x);
          const hy = h.y + (h.fixed ? 0 : h.vy * Math.max(0, t - h.wait) + pose.y - camera.y);
          const gap = Math.hypot(hx - me.x, hy - me.y) - h.r - radius;
          if (gap < 0.8) cost += (gap < 0.2 ? 100 : 20) / (t + 0.3);
        }
        if (t === 0.4) {
          // Stay in the rear part of the play area and near the goal line.
          const along = ox * forward.x + oy * forward.y;
          const rear = -0.5 * (Math.abs(forward.x) * 16 + Math.abs(forward.y) * 9);
          cost += Math.abs(across(me) - goal) + Math.abs(along - rear) * 0.5;
        }
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = { moveX, moveY, dragX: 0, dragY: 0 };
      }
    }
  }
  return best;
}

/** The boss with its speed; an announced dash starts after `wait` seconds. */
function bossHazard(boss: Boss) {
  const { radius, dash, arriveSpeed } = BALANCE.bosses[boss.kind];
  const announced = boss.mode === 'windup' && boss.attack === 'dash';
  const vx =
    announced || boss.mode === 'dash'
      ? -dash.speed
      : boss.mode === 'return'
        ? dash.returnSpeed
        : boss.mode === 'arrive'
          ? -arriveSpeed
          : 0;
  const wait = announced ? boss.modeTime : 0;
  return { x: boss.x, y: boss.y, vx, vy: 0, r: radius, fixed: false, wait };
}
