import type { SkillId, TickInput } from '../core';

const KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
};

/** The boat moves a little further than the finger, so the thumb needs less room (GDD §3.3). */
const DRAG_GAIN = 1.3;

/** Turns keys and finger or mouse drags into `TickInput`s. */
export class InputCollector {
  private readonly held = new Set<string>();
  private pointer: { id: number; x: number; y: number } | null = null;
  private dragX = 0;
  private dragY = 0;
  private skill: SkillId | null = null;

  /** `unitsPerPixel`: size of a CSS pixel in the world at the play plane. */
  constructor(target: HTMLElement, unitsPerPixel: () => number) {
    window.addEventListener('keydown', (e) => {
      if (!(e.code in KEYS) || e.ctrlKey || e.metaKey || e.altKey) return;
      this.held.add(e.code);
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.reset());

    target.addEventListener('pointerdown', (e) => {
      if (this.pointer || e.button !== 0) return;
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      target.setPointerCapture(e.pointerId);
    });
    target.addEventListener('pointermove', (e) => {
      if (this.pointer?.id !== e.pointerId) return;
      const scale = unitsPerPixel() * DRAG_GAIN;
      this.dragX += (e.clientX - this.pointer.x) * scale;
      this.dragY -= (e.clientY - this.pointer.y) * scale;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
    });
    const release = (e: PointerEvent) => {
      if (this.pointer?.id === e.pointerId) this.pointer = null;
    };
    target.addEventListener('pointerup', release);
    target.addEventListener('pointercancel', release);
  }

  /** Uses a skill in the next tick. */
  useSkill(id: SkillId): void {
    this.skill = id;
  }

  /** The input for the next tick. Drags and skills are handed out once. */
  take(): TickInput {
    let moveX = 0;
    let moveY = 0;
    for (const code of this.held) {
      moveX += KEYS[code]![0];
      moveY += KEYS[code]![1];
    }
    const input = {
      moveX: Math.sign(moveX),
      moveY: Math.sign(moveY),
      dragX: this.dragX,
      dragY: this.dragY,
      skill: this.skill,
    };
    this.dragX = this.dragY = 0;
    this.skill = null;
    return input;
  }

  reset(): void {
    this.held.clear();
    this.pointer = null;
    this.dragX = this.dragY = 0;
    this.skill = null;
  }
}
