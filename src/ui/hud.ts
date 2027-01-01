import { de } from '../content/de';
import type { Direction } from '../core';

export interface HudView {
  health: number;
  maxHealth: number;
  coins: number;
  depth: number;
  turn: Direction | null;
  /** Explanation shown when there is no turn to announce. */
  tip: string | null;
  /** On the way up the boat is at the bottom, so the hint moves to the top. */
  hintOnTop: boolean;
  /** `share` of its health that is left, 0 to 1. */
  boss: { name: string; share: number } | null;
}

/** In-game display, updated directly in the DOM (ADR-0002). Only writes what has changed. */
export class Hud {
  private readonly game: HTMLElement;
  private readonly health: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly depth: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly bossHealth: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly load: HTMLElement;

  constructor(root: HTMLElement, onPause: () => void) {
    this.flash = add(root, 'flash');
    this.game = add(root, 'game');
    this.game.hidden = true;
    this.health = add(this.game, 'health');
    this.health.setAttribute('role', 'img');
    this.coins = add(this.game, 'coins');
    this.coins.setAttribute('role', 'img');
    this.depth = add(this.game, 'depth');
    this.boss = add(this.game, 'boss');
    this.bossName = add(this.boss, 'boss-name');
    this.bossHealth = add(add(this.boss, 'boss-bar'), 'boss-health');
    this.hint = add(this.game, 'hint');
    this.hint.setAttribute('role', 'status');
    const pause = document.createElement('button');
    pause.className = 'pause';
    pause.dataset.testid = 'pause';
    pause.setAttribute('aria-label', de.pause.open);
    pause.addEventListener('click', onPause);
    this.game.append(pause);

    this.load = add(root, 'load');
    this.load.hidden = true;
    add(root, 'version').textContent = __APP_VERSION__;
  }

  /** Shown during a dive, hidden on the start screen. */
  setVisible(visible: boolean): void {
    this.game.hidden = !visible;
  }

  update(view: HudView): void {
    const lost = view.maxHealth - view.health;
    if (setText(this.health, '♥'.repeat(view.health) + '♡'.repeat(lost))) {
      this.health.classList.toggle('low', view.health === 1);
      this.health.setAttribute('aria-label', de.health(view.health, view.maxHealth));
    }
    if (setText(this.coins, String(view.coins))) {
      this.coins.setAttribute('aria-label', de.coins(view.coins));
    }
    setText(this.depth, de.depth(view.depth));
    this.boss.hidden = view.boss === null;
    if (view.boss) {
      setText(this.bossName, view.boss.name);
      const width = `${(view.boss.share * 100).toFixed(1)}%`;
      if (this.bossHealth.style.width !== width) this.bossHealth.style.width = width;
    }
    setText(this.hint, view.turn ? de.turn[view.turn] : (view.tip ?? ''));
    this.hint.classList.toggle('top', view.hintOnTop);
    this.hint.classList.toggle('turn', view.turn !== null);
  }

  /** Red edges when the boat is hit. */
  hurt(): void {
    this.flash.getAnimations().forEach((animation) => animation.cancel());
    this.flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
  }

  showLoad(text: string): void {
    this.load.hidden = false;
    setText(this.load, text);
  }
}

function add(parent: HTMLElement, name: string): HTMLElement {
  const element = document.createElement('div');
  element.className = name;
  element.dataset.testid = name;
  parent.append(element);
  return element;
}

/** Returns true if the text has changed. */
function setText(element: HTMLElement, text: string): boolean {
  if (element.textContent === text) return false;
  element.textContent = text;
  return true;
}
