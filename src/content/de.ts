import type { Direction } from '../core';

const coins = (n: number) => (n === 1 ? '1 Münze' : `${n} Münzen`);

/** Every text the player sees. */
export const de = {
  title: 'Deep Dive',
  levels: { 'reef-and-trench': 'Riff und Graben' } as Record<string, string>,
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
  health: (now: number, max: number) => `Leben: ${now} von ${max}`,
  coins: (n: number) => `Münzen: ${n}`,
  start: {
    intro: 'Sammle Münzen, schieße Gegner ab und weiche den hellen Felsen aus.',
    total: (n: number) => `Du hast ${coins(n)}.`,
    won: '★ schon geschafft',
    dive: 'Abtauchen',
  },
  pause: { open: 'Pause', title: 'Pause', resume: 'Weiter', quit: 'Aufhören' },
  won: 'Geschafft!',
  lost: 'Boot kaputt!',
  result: (n: number, total: number) => `Gesammelt: ${coins(n)}. Insgesamt: ${coins(total)}.`,
  kept: 'Die Münzen behältst du.',
  again: 'Nochmal tauchen',
  menu: 'Zum Start',
  rotate: 'Bitte drehe dein Handy ins Querformat',
  noWebGl: 'Dein Browser kann keine 3D-Grafik anzeigen (WebGL fehlt).',
  testLoad: (fps: number, slowest: number, bullets: number, hits: number) =>
    `${fps} Bilder/s · langsamstes ${slowest} ms · ${bullets} Geschosse · ${hits} Treffer`,
};
