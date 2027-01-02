import { createRoot } from 'react-dom/client';
import type { Progress } from '../../core';
import { Menus, type MenuActions, type Screen } from './Menus';

export type { MenuActions, Screen } from './Menus';

/**
 * Puts the React menus into the page (ADR-0002). Returns a function that shows a screen, or
 * none. React only works when a menu changes, never in the game loop.
 */
export function createMenus(parent: HTMLElement, actions: MenuActions) {
  const element = document.createElement('div');
  parent.append(element);
  const root = createRoot(element);
  return (screen: Screen | null, progress: Progress, muted: boolean) =>
    root.render(<Menus screen={screen} progress={progress} muted={muted} actions={actions} />);
}
