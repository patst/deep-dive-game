import { de } from '../content/de';
import type { Direction, SkillId } from '../core';
import { SKILL_ICONS } from './skillIcons';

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
  /** The way through the level, from 0 to 1, and what waits at its end. */
  way: { done: number; goal: 'finish' | 'boss' };
  /** `share` of its health that is left, 0 to 1. */
  boss: { name: string; share: number } | null;
  /** In the order of `showSkills`; `charge` from 0 (just used) to 1 (ready). */
  skills: { charge: number; active: boolean }[];
}

/** In-game display, updated directly in the DOM (ADR-0002). Only writes what has changed. */
export class Hud {
  private readonly game: HTMLElement;
  private readonly health: HTMLElement;
  private readonly coins: HTMLElement;
  private readonly depth: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly way: HTMLElement;
  private readonly wayGoal: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly bossHealth: HTMLElement;
  private readonly skills: HTMLElement;
  private readonly flash: HTMLElement;
  private readonly load: HTMLElement;

  constructor(
    root: HTMLElement,
    onPause: () => void,
    private readonly onSkill: (id: SkillId) => void,
  ) {
    this.flash = add(root, 'flash');
    this.game = add(root, 'game');
    this.game.hidden = true;
    this.health = add(this.game, 'health');
    this.health.setAttribute('role', 'img');
    this.coins = add(this.game, 'coins');
    this.coins.setAttribute('role', 'img');
    this.depth = add(this.game, 'depth');
    this.way = add(this.game, 'way');
    this.way.setAttribute('role', 'progressbar');
    this.way.setAttribute('aria-label', de.progress);
    add(this.way, 'way-done');
    add(this.way, 'way-boat');
    this.wayGoal = add(this.way, 'way-goal');
    this.boss = add(this.game, 'boss');
    this.bossName = add(this.boss, 'boss-name');
    this.bossHealth = add(add(this.boss, 'boss-bar'), 'boss-health');
    this.skills = add(this.game, 'skills-bar');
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

  /** One button for each skill on board (GDD §5.4). */
  showSkills(ids: readonly SkillId[]): void {
    this.skills.replaceChildren(
      ...ids.map((id, i) => {
        const button = document.createElement('button');
        button.className = 'skill';
        button.dataset.testid = `skill-${id}`;
        button.setAttribute('aria-label', de.skills.use(de.skill[id].name));
        // Reacts to the touch itself, also while another finger steers, and never takes the focus
        // from the game. Clicks without a pointer come from assistive technology.
        button.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.onSkill(id);
        });
        button.addEventListener('mousedown', (e) => e.preventDefault());
        button.addEventListener('click', (e) => {
          if (e.detail === 0) this.onSkill(id);
        });
        button.innerHTML = `<svg class="icon" viewBox="0 0 24 24"><path d="${SKILL_ICONS[id]}"/></svg>`;
        const key = document.createElement('kbd');
        key.textContent = String(i + 1);
        button.append(key);
        return button;
      }),
    );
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
    // The boss's health takes the place of the way, which is over by then.
    this.way.hidden = view.boss !== null;
    const done = `${(view.way.done * 100).toFixed(1)}%`;
    if (this.way.style.getPropertyValue('--done') !== done) {
      this.way.style.setProperty('--done', done);
      this.way.setAttribute('aria-valuenow', String(Math.round(view.way.done * 100)));
    }
    setText(this.wayGoal, view.way.goal === 'boss' ? '☠' : '🏁');
    this.boss.hidden = view.boss === null;
    if (view.boss) {
      setText(this.bossName, view.boss.name);
      const width = `${(view.boss.share * 100).toFixed(1)}%`;
      if (this.bossHealth.style.width !== width) this.bossHealth.style.width = width;
    }
    view.skills.forEach(({ charge, active }, i) => {
      const button = this.skills.children[i] as HTMLElement | undefined;
      if (!button) return;
      const percent = `${Math.floor(charge * 100)}%`;
      if (button.style.getPropertyValue('--charge') !== percent) {
        button.style.setProperty('--charge', percent);
      }
      button.classList.toggle('ready', charge >= 1);
      button.classList.toggle('active', active);
    });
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
