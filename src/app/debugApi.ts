import type { SimState } from '../core';

/** Read-only window API for e2e tests. Tests drive the game through real input only. */
export interface DebugApi {
  version: string;
  getState(): SimState;
}

declare global {
  interface Window {
    __dive?: DebugApi;
  }
}

export function installDebugApi(getState: () => SimState): void {
  window.__dive = {
    version: __APP_VERSION__,
    getState: () => structuredClone(getState()),
  };
}
