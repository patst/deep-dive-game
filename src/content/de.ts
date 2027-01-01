import type { Direction } from '../core';

/** Every text the player sees. */
export const de = {
  controls: {
    touch: 'Ziehe mit dem Finger, um zu steuern',
    desktop: 'Steuere mit den Pfeiltasten, WASD oder der Maus (ziehen)',
  },
  turn: {
    right: '→ Nach rechts!',
    left: '← Nach links!',
    up: '↑ Auftauchen!',
    down: '↓ Abtauchen!',
  } satisfies Record<Direction, string>,
  depth: (metres: number) => `Tiefe ${metres} m`,
  finished: 'Ziel erreicht!',
  again: 'Nochmal tauchen',
  rotate: 'Bitte drehe dein Handy ins Querformat',
  noWebGl: 'Dein Browser kann keine 3D-Grafik anzeigen (WebGL fehlt).',
  testLoad: (fps: number, slowest: number, bullets: number, hits: number) =>
    `${fps} Bilder/s · langsamstes ${slowest} ms · ${bullets} Geschosse · ${hits} Treffer`,
};
