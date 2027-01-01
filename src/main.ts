import './ui/styles.css';
import { installDebugApi } from './app/debugApi';
import { FrameStats } from './app/frameStats';
import { InputCollector } from './app/input';
import { de } from './content/de';
import { BALANCE, createSim, stepSim, TEST_DIVE, turnAt, type SimOptions } from './core';
import { WorldView } from './render/worldView';
import { Hud } from './ui/hud';

const PORTRAIT = '(orientation: portrait) and (pointer: coarse)';
/** Distance before a turn at which it is announced. */
const TURN_NOTICE = 8;
const CONTROLS_SECONDS = 5;

/** Fixed-tick game loop (ADR-0003): input → ticks → draw, interpolated between ticks. */
function boot(canvas: HTMLCanvasElement, hudRoot: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  const options: SimOptions = {
    seed: Number(params.get('seed')) || 1,
    start: Number(params.get('start')) || 0,
    testBullets: Number(params.get('bullets')) || 0,
  };
  let sim = createSim(TEST_DIVE, options);

  let view: WorldView;
  try {
    const low = params.get('quality') === 'low';
    view = new WorldView(canvas, sim.rail, sim.state.testBullets, low);
  } catch (error) {
    console.error(error);
    const message = document.createElement('div');
    message.className = 'fatal';
    message.textContent = de.noWebGl;
    hudRoot.append(message);
    return;
  }

  const input = new InputCollector(canvas, () => view.unitsPerPixel());
  const hud = new Hud(hudRoot, () => {
    sim = createSim(TEST_DIVE, { ...options, start: 0 });
    input.reset();
  });
  const portrait = window.matchMedia(PORTRAIT);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const stats = new FrameStats();
  installDebugApi(() => sim.state);

  const tick = BALANCE.tickSeconds;
  let accumulator = 0;
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const elapsed = Math.max(0, now - last);
    last = now;
    if (portrait.matches) {
      input.reset();
      return;
    }
    // After a long gap (background tab) the game goes on where it was.
    const dt = Math.min(elapsed / 1000, 0.25);
    accumulator += dt;
    while (accumulator >= tick) {
      stepSim(sim, input.take());
      accumulator -= tick;
    }
    const { state, rail } = sim;
    view.render(state, accumulator / tick, dt);
    hud.update({
      depth: Math.round(Math.max(0, 10 - state.sub.y)),
      turn: turnAt(rail, state.distance, TURN_NOTICE),
      controls:
        state.tick * tick < CONTROLS_SECONDS ? de.controls[touch ? 'touch' : 'desktop'] : null,
      finished: state.status === 'finished',
    });
    if (stats.add(elapsed) && state.testBullets > 0) {
      hud.showLoad(de.testLoad(stats.fps, stats.slowest, state.bullets.length, state.testHits));
    }
    document.body.dataset.ready = 'true';
  };
  requestAnimationFrame(frame);
}

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
const hudRoot = document.querySelector<HTMLElement>('#hud');
if (!canvas || !hudRoot) throw new Error('Missing #game-canvas or #hud element.');
boot(canvas, hudRoot);
