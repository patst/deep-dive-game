import './ui/styles.css';
import { installDebugApi } from './app/debugApi';
import { FrameStats } from './app/frameStats';
import { InputCollector } from './app/input';
import { browserStorage, RunBank, saveKey, SaveStore } from './app/save';
import { de } from './content/de';
import { BALANCE, createSim, LEVEL_1, stepSim, turnAt } from './core';
import { WorldView } from './render/worldView';
import { Hud } from './ui/hud';
import { Panel } from './ui/panel';

const PORTRAIT = '(orientation: portrait) and (pointer: coarse)';
/** Distance before a turn at which it is announced. */
const TURN_NOTICE = 8;
const CONTROLS_SECONDS = 5;
/** The last explosion stays visible for a moment before the result appears. */
const RESULT_DELAY = 0.9;

/** Fixed-tick game loop (ADR-0003): input → ticks → draw, interpolated between ticks. */
function boot(canvas: HTMLCanvasElement, hudRoot: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  const level = LEVEL_1;
  const newSim = (start: number) =>
    createSim(level, {
      seed: Number(params.get('seed')) || Math.floor(Math.random() * 2 ** 31),
      start,
      testBullets: Number(params.get('bullets')) || 0,
      health: Number(params.get('health')) || undefined,
    });
  // `?start=N` is for testing and counts for the first dive only.
  let start = Number(params.get('start')) || 0;
  let sim = newSim(start);

  let view: WorldView;
  try {
    view = new WorldView(canvas, sim, params.get('quality') === 'low');
  } catch (error) {
    console.error(error);
    showOver(hudRoot, 'fatal', de.noWebGl);
    return;
  }

  const store = new SaveStore(browserStorage(), saveKey(location.pathname));
  let bank = new RunBank(store);
  let phase: 'start' | 'diving' | 'paused' | 'over' = 'start';
  let overFor = 0;

  const input = new InputCollector(canvas, () => view.unitsPerPixel());
  const hud = new Hud(hudRoot, () => pause());
  const panel = new Panel(hudRoot);
  showOver(hudRoot, 'rotate', `📱↻ ${de.rotate}`);

  const resume = () => {
    panel.hide();
    input.reset();
    phase = 'diving';
  };
  const dive = () => {
    sim = newSim(start);
    start = 0;
    bank = new RunBank(store);
    overFor = 0;
    view.reset();
    hud.setVisible(true);
    resume();
  };
  const showStart = () => {
    phase = 'start';
    sim = newSim(start);
    view.reset();
    hud.setVisible(false);
    const { coins, levelsWon } = store.load();
    const won = levelsWon.includes(level.id) ? `  ${de.start.won}` : '';
    panel.show({
      name: 'start',
      title: de.title,
      lines: [`${de.levels[level.id]}${won}`, de.start.intro, de.start.total(coins)],
      buttons: [{ id: 'dive', label: de.start.dive, onPress: dive }],
    });
  };
  const pause = () => {
    if (phase !== 'diving' || sim.state.status !== 'playing') return;
    phase = 'paused';
    panel.show({
      name: 'pause',
      title: de.pause.title,
      lines: [de.kept],
      buttons: [
        { id: 'resume', label: de.pause.resume, onPress: resume },
        {
          id: 'quit',
          label: de.pause.quit,
          onPress: () => {
            bank.deposit(sim.state.coinsCollected);
            showStart();
          },
        },
      ],
    });
  };
  const showResult = () => {
    phase = 'over';
    const { status, coinsCollected } = sim.state;
    const total = store.load().coins;
    panel.show({
      name: status,
      title: status === 'won' ? de.won : de.lost,
      lines: [
        de.result(coinsCollected, total),
        ...(status === 'lost' && coinsCollected > 0 ? [de.kept] : []),
      ],
      buttons: [
        { id: 'again', label: de.again, onPress: dive },
        { id: 'menu', label: de.menu, onPress: showStart },
      ],
    });
  };
  /** GDD §5: coins are safe as soon as the run ends. */
  const saveResult = () => {
    bank.deposit(sim.state.coinsCollected);
    if (sim.state.status !== 'won') return;
    if (!store.load().levelsWon.includes(level.id)) {
      store.update((data) => data.levelsWon.push(level.id));
    }
  };

  // Closing the tab or switching apps must not cost any coins.
  const leave = () => {
    bank.deposit(sim.state.coinsCollected);
    pause();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leave();
  });
  window.addEventListener('pagehide', leave);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (e.code !== 'Escape' && e.code !== 'KeyP')) return;
    if (phase === 'paused') resume();
    else pause();
  });

  const portrait = window.matchMedia(PORTRAIT);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const stats = new FrameStats();
  installDebugApi(() => sim.state);
  showStart();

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
    const { state, rail } = sim;
    if (phase === 'diving') {
      accumulator += dt;
      while (accumulator >= tick) {
        accumulator -= tick;
        const wasPlaying = state.status === 'playing';
        stepSim(sim, input.take());
        view.show(state.events);
        if (state.events.some((e) => e.type === 'hurt')) hud.hurt();
        if (wasPlaying && state.status !== 'playing') saveResult();
      }
      if (state.status !== 'playing') {
        overFor += dt;
        if (overFor >= RESULT_DELAY) showResult();
      }
    }
    // A paused picture stands still, effects included.
    view.render(state, accumulator / tick, phase === 'paused' ? 0 : dt);
    hud.update({
      health: state.sub.health,
      maxHealth: state.sub.maxHealth,
      coins: state.coinsCollected,
      depth: Math.round(Math.max(0, 10 - state.sub.y)),
      turn: turnAt(rail, state.distance, TURN_NOTICE),
      controls:
        state.tick * tick < CONTROLS_SECONDS ? de.controls[touch ? 'touch' : 'desktop'] : null,
    });
    if (stats.add(elapsed) && state.testBullets > 0) {
      hud.showLoad(de.testLoad(stats.fps, stats.slowest, state.bullets.length, state.testHits));
    }
    document.body.dataset.ready = 'true';
  };
  requestAnimationFrame(frame);
}

/** A message that covers the whole game. */
function showOver(root: HTMLElement, name: string, text: string): void {
  const element = document.createElement('div');
  element.className = name;
  element.dataset.testid = name;
  element.textContent = text;
  root.append(element);
}

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
const hudRoot = document.querySelector<HTMLElement>('#hud');
if (!canvas || !hudRoot) throw new Error('Missing #game-canvas or #hud element.');
boot(canvas, hudRoot);
