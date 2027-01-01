export interface PanelView {
  /** Used as test id, e.g. `panel-won`. */
  name: string;
  title: string;
  lines: string[];
  /** The first button is the main one and gets the focus. */
  buttons: { id: string; label: string; onPress: () => void }[];
}

/** A dialog over the game: start, pause, won and lost. */
export class Panel {
  private readonly element = document.createElement('div');

  constructor(root: HTMLElement) {
    this.element.className = 'panel';
    this.element.hidden = true;
    root.append(this.element);
  }

  show({ name, title, lines, buttons }: PanelView): void {
    const box = document.createElement('div');
    box.className = 'box';
    box.dataset.testid = `panel-${name}`;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', title);
    const heading = document.createElement('h1');
    heading.textContent = title;
    box.append(heading);
    for (const line of lines) {
      const p = document.createElement('p');
      p.textContent = line;
      box.append(p);
    }
    const row = document.createElement('div');
    row.className = 'buttons';
    for (const { id, label, onPress } of buttons) {
      const button = document.createElement('button');
      button.textContent = label;
      button.dataset.testid = id;
      button.addEventListener('click', onPress);
      row.append(button);
    }
    box.append(row);
    this.element.replaceChildren(box);
    this.element.hidden = false;
    row.querySelector('button')?.focus();
  }

  hide(): void {
    this.element.hidden = true;
    this.element.replaceChildren();
  }
}
