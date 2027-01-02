import type { Sound } from '../audio/sound';
import type { SimState } from '../core';

/** Read-only window API for e2e tests. Tests drive the game through real input only. */
export interface DebugApi {
  version: string;
  getState(): SimState;
  getSound(): ReturnType<Sound['status']>;
}

declare global {
  interface Window {
    __dive?: DebugApi;
  }
}

export function installDebugApi(getState: () => SimState, sound: Sound): void {
  window.__dive = {
    version: __APP_VERSION__,
    getState: () => structuredClone(getState()),
    getSound: () => sound.status(),
  };
}
