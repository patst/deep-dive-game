import { de } from '../content/de';
import type { Direction } from '../core';

export interface HudView {
  health: number;
  maxHealth: number;
  coins: number;
  depth: number;
  turn: Direction | null;
  controls: string | null;
}

/** In-game display, updated directly in the DOM (ADR-0002). Only writes what has changed. */
export class Hud {
  private readonly game: HTMLElement;
  private readonly health: HTMLElement;
  private readonly healthFill = document.createElement('div');
  private readonly healthText = document.createElement('span');
  private readonly coins: HTMLElement;
  private readonly depth: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly load: HTMLElement;

  constructor(root: HTMLElement, onPause: () => void) {
    this.flash = add(root, 'flash');
    this.game = add(root, 'game');
    this.game.hidden = true;
    this.health = add(this.game, 'health');
    this.health.setAttribute('role', 'img');
    this.health.append(this.healthFill, this.healthText);
    this.coins = add(this.game, 'coins');
    this.coins.setAttribute('role', 'img');
    this.depth = add(this.game, 'depth');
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
    if (setText(this.healthText, String(view.health))) {
      this.healthFill.style.width = `${(100 * view.health) / view.maxHealth}%`;
      this.health.classList.toggle('low', view.health <= view.maxHealth * 0.3);
      this.health.setAttribute('aria-label', de.health(view.health, view.maxHealth));
    }
    if (setText(this.coins, String(view.coins))) {
      this.coins.setAttribute('aria-label', de.coins(view.coins));
    }
    setText(this.depth, de.depth(view.depth));
    setText(this.hint, view.turn ? de.turn[view.turn] : (view.controls ?? ''));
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
