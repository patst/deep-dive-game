import {
  BALANCE,
  type BossKind,
  type Direction,
  type EnemyKind,
  type FeatureId,
  type SkillId,
  type UpgradeId,
} from '../core';

const number = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
/** A value with its unit, and with the value after the next step if there is one. */
const change = (unit: string) => (now: number, then?: number) =>
  `${number(now)}${then === undefined ? '' : ` → ${number(then)}`} ${unit}`;
const points = (n: number) => (n === 1 ? '1 Fähigkeitspunkt' : `${n} Fähigkeitspunkte`);
const coins = (n: number) => (n === 1 ? '1 Münze' : `${n} Münzen`);

/** Every text the player sees. */
export const de = {
  title: 'Deep Dive',
  levels: {
    'reef-and-trench': { name: 'Riff und Graben', about: 'Zum Kennenlernen' },
    chimney: { name: 'Der Kamin', about: 'Erst runter, dann rauf' },
    'deep-sea': { name: 'Die Tiefsee', about: 'Zähe Gegner und ein Boss' },
  } as Record<string, { name: string; about: string }>,
  controls: {
    touch: 'Ziehe mit dem Finger, um zu steuern. Dein Boot schießt von selbst.',
    desktop: 'Steuere mit Pfeiltasten, WASD oder Maus (ziehen). Dein Boot schießt von selbst.',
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
  progress: 'Fortschritt im Level',
  sound: { on: '🔊 Ton an', off: '🔇 Ton aus' },
  tips: {
    fish: 'Piranhas! Schieß sie ab oder weich ihnen aus.',
    mine: 'Seeminen nicht rammen: Das kostet zwei Herzen!',
    puffer: 'Ein Kugelfisch zielt auf dich. Bleib in Bewegung!',
    rock: 'Achtung, heller Fels: Berühren kostet ein Herz.',
    boss: 'Leuchtet seine Angel bunt auf, greift er gleich an. Bei Rot: schnell ausweichen!',
  } satisfies Record<EnemyKind | 'rock' | 'boss', string>,
  bosses: { anglerfish: 'Anglerfisch' } satisfies Record<BossKind, string>,
  map: {
    won: '★ Geschafft',
    boss: 'Der Boss wartet!',
    open: 'Tauchen',
    locked: (before: string) => `Schaffe zuerst „${before}“`,
    shop: 'Werft',
    skills: 'Fähigkeiten',
  },
  shop: {
    title: 'Werft',
    back: 'Zur Karte',
    step: (now: number, max: number) => `Stufe ${now} von ${max}`,
    full: 'Voll ausgebaut',
    missing: (n: number) => `Noch ${coins(n)}`,
    buy: (price: number, name: string) => `${name} verbessern für ${coins(price)}`,
  },
  upgrades: {
    health: { name: 'Panzerung', value: change('Herzen') },
    fireRate: { name: 'Schnellfeuer', value: change('Schüsse/s') },
    attack: { name: 'Starke Torpedos', value: change('Schaden') },
  } satisfies Record<UpgradeId, { name: string; value: ReturnType<typeof change> }>,
  skills: {
    title: 'Fähigkeiten',
    free: (n: number) =>
      n > 0 ? `${points(n)} frei` : 'Zum Tauschen gib erst eine Fähigkeit zurück.',
    take: 'Mitnehmen',
    giveBack: 'Zurückgeben',
    onBoard: '★ An Bord',
    cooldown: (seconds: number) => `Lädt ${seconds} Sekunden`,
    use: (name: string) => `${name} einsetzen`,
    touch: (name: string) => `${name}: Tippe auf den Knopf rechts!`,
    desktop: (name: string) => `${name}: Drücke die Leertaste oder 1!`,
  },
  skill: {
    seeker: { name: 'Suchrakete', about: 'Jagt von selbst den stärksten Gegner.' },
    shield: {
      name: 'Schutzschild',
      about: `Macht dich ${BALANCE.skills.shield.seconds} Sekunden lang unverwundbar.`,
    },
    sonar: { name: 'Sonarwelle', about: 'Löscht alle Schüsse und trifft nahe Gegner.' },
  } satisfies Record<SkillId, { name: string; about: string }>,
  features: {
    shop: {
      title: 'Neu: die Werft',
      lines: [
        'Hier verbesserst du dein Boot mit deinen Münzen.',
        'Panzerung gibt dir mehr Herzen, Schnellfeuer mehr Torpedos.',
      ],
    },
    attack: {
      title: 'Neu: Starke Torpedos',
      lines: [
        'In der Tiefsee halten Gegner doppelt so viel aus.',
        'In der Werft gibt es jetzt Torpedos mit mehr Schaden.',
      ],
    },
    skills: {
      title: 'Neu: Fähigkeiten',
      lines: [
        'Mit Fähigkeitspunkten nimmst du Fähigkeiten an Bord.',
        'Du kannst sie jederzeit kostenlos tauschen.',
      ],
    },
  } satisfies Record<FeatureId, { title: string; lines: string[] }>,
  toShop: 'Zur Werft',
  toSkills: 'Aussuchen',
  later: 'Später',
  pause: { open: 'Pause', title: 'Pause', resume: 'Weiter', quit: 'Aufhören' },
  won: 'Geschafft!',
  lost: 'Boot kaputt!',
  result: (n: number, total: number) => `Gesammelt: ${coins(n)}. Insgesamt: ${coins(total)}.`,
  skillPoints: points,
  bossReward: {
    skillPoints: (n: number) => `Boss besiegt! Du bekommst ${points(n)} für neue Fähigkeiten.`,
    coins: (n: number) => `Boss wieder besiegt! Belohnung: ${coins(n)}.`,
  },
  kept: 'Die Münzen behältst du.',
  again: 'Nochmal tauchen',
  menu: 'Zur Karte',
  rotate: 'Bitte drehe dein Handy ins Querformat',
  noWebGl: 'Dein Browser kann keine 3D-Grafik anzeigen (WebGL fehlt).',
  testLoad: (fps: number, slowest: number, bullets: number, hits: number) =>
    `${fps} Bilder/s · langsamstes ${slowest} ms · ${bullets} Geschosse · ${hits} Treffer`,
};
