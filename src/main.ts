import './ui/styles.css';
import { installDebugApi } from './app/debugApi';
import { FrameStats } from './app/frameStats';
import { InputCollector } from './app/input';
import { browserStorage, RunBank, saveKey, SaveStore } from './app/save';
import { tipInView, tipKey } from './app/tips';
import { de } from './content/de';
import {
  BALANCE,
  buyUpgrade,
  computeStats,
  createSim,
  featureToExplain,
  isLevelOpen,
  recordVictory,
  LEVELS,
  stepSim,
  turnAt,
  upgradeModifiers,
  type LevelDef,
  type Reward,
} from './core';
import { WorldView } from './render/worldView';
import { Hud } from './ui/hud';
import { createMenus, type Screen } from './ui/menus';

const PORTRAIT = '(orientation: portrait) and (pointer: coarse)';
/** Distance before a turn at which it is announced. */
const TURN_NOTICE = 8;
const TIP_SECONDS = 4;
/** The last explosion stays visible for a moment before the result appears. */
const RESULT_DELAY = 0.9;
const BOSS_RESULT_DELAY = 1.8;
const NO_REWARD: Reward = { skillPoints: 0, coins: 0 };

/** Fixed-tick game loop (ADR-0003): input → ticks → draw, interpolated between ticks. */
function boot(canvas: HTMLCanvasElement, hudRoot: HTMLElement): void {
  const params = new URLSearchParams(location.search);
  const testBullets = Number(params.get('bullets')) || 0;
  const store = new SaveStore(browserStorage(), saveKey(location.pathname));

  let view: WorldView;
  try {
    const maxTestBullets = Math.min(Math.max(testBullets, 0), BALANCE.testBullets.max);
    view = new WorldView(canvas, maxTestBullets, params.get('quality') === 'low');
  } catch (error) {
    console.error(error);
    showOver(hudRoot, 'fatal', de.noWebGl);
    return;
  }

  /** `?start=N` is for testing and counts for the first dive only. */
  let start = Number(params.get('start')) || 0;
  const newSim = (def: LevelDef) => {
    const stats = computeStats(upgradeModifiers(store.load().upgrades));
    return createSim(def, {
      seed: Number(params.get('seed')) || Math.floor(Math.random() * 2 ** 31),
      start,
      testBullets,
      stats: { ...stats, health: Number(params.get('health')) || stats.health },
    });
  };
  const openLevels = LEVELS.filter((def) => isLevelOpen(store.load(), def));
  let level = openLevels.at(-1)!;
  let sim = newSim(level);
  let bank = new RunBank(store);
  let phase: 'menu' | 'diving' | 'paused' = 'menu';
  let overFor = 0;
  let reward = NO_REWARD;
  let tip: { text: string; left: number } | null = null;
  let seen: readonly string[] = [];

  const prepare = () => {
    sim = newSim(level);
    bank = new RunBank(store);
    overFor = 0;
    reward = NO_REWARD;
    view.reset(level, sim);
  };
  const dive = (def: LevelDef) => {
    level = def;
    prepare();
    start = 0;
    const { seen: known, levelsWon } = store.load();
    seen = known;
    // Whoever has won a level knows how to steer.
    const controls = de.controls[touch ? 'touch' : 'desktop'];
    tip = levelsWon.length === 0 ? { text: controls, left: TIP_SECONDS } : null;
    hud.setVisible(true);
    resume();
  };
  const resume = () => {
    show(null);
    // A focused button that is gone must not swallow the keys.
    canvas.focus();
    input.reset();
    phase = 'diving';
  };
  const pause = () => {
    if (phase !== 'diving' || sim.state.status !== 'playing') return;
    phase = 'paused';
    show({ name: 'pause' });
  };
  const openMenu = (screen: Screen) => {
    phase = 'menu';
    hud.setVisible(false);
    show(screen);
  };
  /** Explains new features first, if there are any (GDD §5.2), then goes on. */
  let afterFeatures = () => {};
  const explainThen = (next: () => void) => {
    const feature = featureToExplain(store.load());
    if (!feature) return next();
    afterFeatures = next;
    openMenu({ name: 'feature', feature });
  };
  const openMap = () =>
    explainThen(() => {
      prepare();
      openMenu({ name: 'map' });
    });

  const show = (screen: Screen | null) => showMenu(screen, store.load());
  const input = new InputCollector(canvas, () => view.unitsPerPixel());
  const hud = new Hud(hudRoot, pause);
  const showMenu = createMenus(hudRoot, {
    dive,
    again: () => explainThen(() => dive(level)),
    resume,
    quit: () => {
      bank.deposit(sim.state.coinsCollected);
      openMap();
    },
    openMap,
    openShop: () => openMenu({ name: 'shop' }),
    explained: (feature, goToShop) => {
      store.update((data) => data.seen.push(feature));
      if (goToShop) openMenu({ name: 'shop' });
      else explainThen(afterFeatures);
    },
    buy: (id) => {
      store.update((data) => buyUpgrade(data, id));
      show({ name: 'shop' });
    },
  });
  showOver(hudRoot, 'rotate', `📱↻ ${de.rotate}`);

  /** GDD §5: coins are safe as soon as the run ends. */
  const saveResult = () => {
    bank.deposit(sim.state.coinsCollected);
    if (sim.state.status !== 'won') return;
    store.update((data) => {
      reward = recordVictory(data, level);
    });
  };
  const showResult = () => {
    const { status, coinsCollected } = sim.state;
    if (status === 'playing') return;
    phase = 'menu';
    show({ name: status, collected: coinsCollected, reward });
  };
  const updateTip = (dt: number) => {
    if (tip) {
      tip.left -= dt;
      if (tip.left > 0) return;
      tip = null;
    }
    const found = tipInView(sim, seen);
    if (!found) return;
    tip = { text: de.tips[found], left: TIP_SECONDS };
    seen = store.update((data) => data.seen.push(tipKey(found))).seen;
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
  openMap();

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
      updateTip(dt);
      if (state.status !== 'playing') {
        overFor += dt;
        const delay = state.boss && state.status === 'won' ? BOSS_RESULT_DELAY : RESULT_DELAY;
        if (overFor >= delay) showResult();
      }
    }
    // A paused picture stands still, effects included.
    view.render(state, accumulator / tick, phase === 'paused' ? 0 : dt);
    const { boss } = state;
    hud.update({
      health: state.sub.health,
      maxHealth: state.sub.maxHealth,
      coins: state.coinsCollected,
      depth: Math.round(Math.max(0, level.startDepth - state.sub.y)),
      turn: turnAt(rail, state.distance, TURN_NOTICE),
      tip: tip?.text ?? null,
      boss: boss && { name: de.bosses[boss.kind], share: boss.health / boss.maxHealth },
      hintOnTop: Math.sin(state.camera.heading) > 0.5,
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
