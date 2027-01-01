import { de } from '../content/de';
import type { Direction } from '../core';

/** In-game display, updated directly in the DOM (ADR-0002). Only writes what has changed. */
export class Hud {
  private readonly depth: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly load: HTMLElement;
  private readonly end: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    onAgain: () => void,
  ) {
    this.depth = this.add('div', 'depth');
    this.hint = this.add('div', 'hint');
    this.hint.setAttribute('role', 'status');
    this.load = this.add('div', 'load');
    this.load.hidden = true;

    this.end = this.add('div', 'end');
    this.end.hidden = true;
    const title = document.createElement('h1');
    title.textContent = de.finished;
    const again = document.createElement('button');
    again.textContent = de.again;
    again.dataset.testid = 'again';
    again.addEventListener('click', onAgain);
    this.end.append(title, again);

    const version = this.add('div', 'version');
    version.textContent = __APP_VERSION__;
    const rotate = this.add('div', 'rotate');
    rotate.textContent = `📱↻ ${de.rotate}`;
  }

  update(view: {
    depth: number;
    turn: Direction | null;
    controls: string | null;
    finished: boolean;
  }): void {
    setText(this.depth, de.depth(view.depth));
    const hint = view.finished ? '' : view.turn ? de.turn[view.turn] : (view.controls ?? '');
    setText(this.hint, hint);
    this.hint.classList.toggle('turn', view.turn !== null);
    if (this.end.hidden === view.finished) this.end.hidden = !view.finished;
  }

  showLoad(text: string): void {
    this.load.hidden = false;
    setText(this.load, text);
  }

  private add(tag: string, name: string): HTMLElement {
    const element = document.createElement(tag);
    element.className = name;
    element.dataset.testid = name;
    this.root.append(element);
    return element;
  }
}

function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}
