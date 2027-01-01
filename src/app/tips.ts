import { BALANCE, type Sim } from '../core';

export type TipId = 'fish' | 'mine' | 'puffer' | 'rock' | 'boss';

/** Key in `Progress.seen`. */
export const tipKey = (tip: TipId) => `tip:${tip}`;

/** GDD §5.2: the first new thing that is in view and hasn't been explained yet. */
export function tipInView({ rocks, state }: Sim, seen: readonly string[]): TipId | null {
  const inView = ({ x, y }: { x: number; y: number }) =>
    Math.abs(x - state.camera.x) < BALANCE.view.width / 2 &&
    Math.abs(y - state.camera.y) < BALANCE.view.height / 2;
  const isNew = (tip: TipId) => !seen.includes(tipKey(tip));
  if (state.boss && isNew('boss') && inView(state.boss)) return 'boss';
  const enemy = state.enemies.find((e) => isNew(e.kind) && inView(e));
  if (enemy) return enemy.kind;
  return isNew('rock') && rocks.some(inView) ? 'rock' : null;
}
