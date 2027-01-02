import type { BossKind, LevelDef } from '../core';

/** A calm piece without an end: soft chords with single high notes over them. */
interface Theme {
  /** MIDI notes of the chords, one chord per bar. */
  chords: readonly (readonly number[])[];
  barSeconds: number;
  /** High notes per bar. */
  bells: number;
  /** Beats of a low drum per bar; only for the boss. */
  drums: number;
}

const THEMES = {
  reef: {
    chords: [
      [48, 55, 64, 71],
      [45, 52, 60, 67],
      [41, 53, 60, 64],
      [43, 50, 59, 69],
    ],
    barSeconds: 6,
    bells: 4,
    drums: 0,
  },
  chimney: {
    chords: [
      [50, 57, 65, 72],
      [46, 53, 62, 69],
      [43, 55, 62, 65],
      [45, 52, 60, 67],
    ],
    barSeconds: 6,
    bells: 3,
    drums: 0,
  },
  deep: {
    chords: [
      [40, 47, 55, 62],
      [36, 48, 55, 59],
      [45, 52, 59, 60],
      [38, 50, 54, 64],
    ],
    barSeconds: 7,
    bells: 2,
    drums: 0,
  },
  boss: {
    chords: [
      [40, 47, 52, 55],
      [41, 48, 53, 57],
      [40, 47, 52, 55],
      [38, 45, 50, 53],
    ],
    barSeconds: 2.4,
    bells: 2,
    drums: 4,
  },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof THEMES;

const LEVEL_THEMES: Record<string, ThemeName> = {
  'reef-and-trench': 'reef',
  chimney: 'chimney',
  'deep-sea': 'deep',
};

/** The music for a level, or for its boss once that has appeared. */
export const themeOf = (level: LevelDef, boss: BossKind | null): ThemeName =>
  boss ? 'boss' : (LEVEL_THEMES[level.id] ?? 'reef');

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** How far ahead notes are handed to the browser, so that a slow frame leaves no gap. */
const AHEAD = 0.6;
const FADE = 1.2;

/** Plays a theme bar by bar. Uses a few oscillators only, so it costs next to nothing. */
export class Music {
  private theme: ThemeName | null = null;
  /** Carries the current theme, so that it can fade out while the next one starts. */
  private bus: GainNode | null = null;
  private bar = 0;
  private nextBar = 0;

  constructor(
    private readonly context: BaseAudioContext,
    private readonly output: AudioNode,
  ) {}

  setTheme(theme: ThemeName): void {
    if (theme === this.theme) return;
    const now = this.context.currentTime;
    const old = this.bus;
    if (old) {
      old.gain.cancelScheduledValues(now);
      old.gain.setTargetAtTime(0, now, FADE / 3);
    }
    const bus = this.context.createGain();
    bus.connect(this.output);
    this.bus = bus;
    this.theme = theme;
    this.bar = 0;
    this.nextBar = now + 0.05;
  }

  /** Call once per frame. */
  update(): void {
    if (!this.theme || !this.bus) return;
    const { currentTime } = this.context;
    if (currentTime + AHEAD < this.nextBar) return;
    const theme: Theme = THEMES[this.theme];
    this.playBar(theme, theme.chords[this.bar % theme.chords.length]!, this.nextBar);
    this.bar++;
    this.nextBar = Math.max(this.nextBar, currentTime) + theme.barSeconds;
  }

  private playBar({ barSeconds, bells, drums }: Theme, chord: readonly number[], at: number) {
    const soft = this.context.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.setValueAtTime(380, at);
    soft.frequency.linearRampToValueAtTime(900, at + barSeconds / 2);
    soft.frequency.linearRampToValueAtTime(380, at + barSeconds);
    soft.connect(this.bus!);
    // Each chord overlaps with the next one.
    const swell = barSeconds * 0.35;
    for (const note of chord) {
      this.note('triangle', hertz(note), at, swell, barSeconds + swell, 0.16, soft);
    }
    for (let i = 0; i < bells; i++) {
      const note = chord[1 + Math.floor(Math.random() * (chord.length - 1))]! + 12;
      const when = at + ((i + Math.random() * 0.6) / bells) * barSeconds;
      this.note('sine', hertz(note), when, 0.01, 2.2, 0.07, this.bus!);
      // The echo, as if from far away.
      this.note('sine', hertz(note), when + 0.45, 0.01, 1.8, 0.025, this.bus!);
    }
    for (let i = 0; i < drums; i++) {
      this.note(
        'sine',
        i % 2 === 0 ? 62 : 50,
        at + (i / drums) * barSeconds,
        0.01,
        0.4,
        0.5,
        this.bus!,
      );
    }
  }

  /** Swells to `volume` in `attack` seconds and fades out until `seconds`. */
  private note(
    type: OscillatorType,
    frequency: number,
    at: number,
    attack: number,
    seconds: number,
    volume: number,
    output: AudioNode,
  ): void {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    oscillator.connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + seconds);
  }
}
