import type { SimEvent, SimState } from '../core';
import { EFFECTS, renderEffect, SAMPLE_RATE, type EffectName } from './effects';
import { Music, type ThemeName } from './music';

const EFFECTS_VOLUME = 0.55;
const MUSIC_VOLUME = 0.28;
/** The same sound is not started again within this time (seconds). */
const MIN_GAP = 0.05;
/** Coins collected faster than this sound higher and higher. */
const COIN_STREAK_SECONDS = 0.6;
const COIN_STEPS = [0, 2, 4, 7, 9, 12];

/** The sound of what happened in the game; what is missing here is silent. */
const EVENT_SOUNDS: Partial<Record<SimEvent['type'], EffectName>> = {
  shot: 'shot',
  enemyShot: 'enemyShot',
  hit: 'hit',
  destroyed: 'destroyed',
  coin: 'coin',
  hurt: 'hurt',
  seeker: 'seeker',
  shield: 'shield',
  sonar: 'sonar',
  bossDefeated: 'bossDefeated',
};
const WARNINGS = { fan: 'warnFan', call: 'warnCall', dash: 'warnDash' } as const;

/**
 * All sound of the game, computed in code (ADR-0008). Browsers allow sound only after the player
 * has touched something, so nothing is created before `unlock`.
 */
export class Sound {
  private context: AudioContext | null = null;
  private music: Music | null = null;
  private effects: GainNode | null = null;
  private readonly buffers = new Map<EffectName, AudioBuffer>();
  private readonly lastPlayed = new Map<EffectName, number>();
  private theme: ThemeName = 'reef';
  private hidden = false;
  private coinStreak = 0;
  /** Number of effects played so far, for tests. */
  private played = 0;

  constructor(private muted: boolean) {}

  /** Call on every tap or key press: some browsers stop the sound again, e.g. after a phone call. */
  unlock(): void {
    if (this.muted) return;
    if (!this.context) {
      try {
        this.create();
      } catch {
        // No audio device or blocked: the game goes on without sound.
        return;
      }
    }
    this.apply();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.apply();
    else this.unlock();
  }

  /** Silent while the page can't be seen. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.apply();
  }

  setTheme(theme: ThemeName): void {
    this.theme = theme;
  }

  /** Call once per frame; keeps the music going. */
  update(): void {
    if (this.context?.state !== 'running') return;
    this.music?.setTheme(this.theme);
    this.music?.update();
  }

  show({ events, boss }: SimState): void {
    for (const { type } of events) {
      const name = type === 'warning' ? boss && WARNINGS[boss.attack] : EVENT_SOUNDS[type];
      if (name) this.play(name);
    }
  }

  play(name: EffectName): void {
    const { context, effects } = this;
    const buffer = this.buffers.get(name);
    if (!buffer || !effects || context?.state !== 'running') return;
    const since = context.currentTime - (this.lastPlayed.get(name) ?? -Infinity);
    if (since < MIN_GAP) return;
    this.lastPlayed.set(name, context.currentTime);

    const source = context.createBufferSource();
    source.buffer = buffer;
    if (name === 'coin') {
      this.coinStreak = since < COIN_STREAK_SECONDS ? this.coinStreak + 1 : 0;
      const step = COIN_STEPS[Math.min(this.coinStreak, COIN_STEPS.length - 1)]!;
      source.playbackRate.value = 2 ** (step / 12);
    }
    source.connect(effects);
    source.start();
    this.played++;
  }

  /** For tests. */
  status() {
    return { running: this.context?.state === 'running', theme: this.theme, played: this.played };
  }

  private create(): void {
    const context = new AudioContext();
    // Keeps many sounds at once from distorting.
    const limiter = context.createDynamicsCompressor();
    limiter.connect(context.destination);
    const channel = (volume: number) => {
      const gain = context.createGain();
      gain.gain.value = volume;
      gain.connect(limiter);
      return gain;
    };
    this.effects = channel(EFFECTS_VOLUME);
    this.music = new Music(context, channel(MUSIC_VOLUME));
    for (const name of EFFECTS) {
      const samples = renderEffect(name);
      const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.copyToChannel(samples, 0);
      this.buffers.set(name, buffer);
    }
    this.context = context;
  }

  private apply(): void {
    const { context } = this;
    if (!context || context.state === 'closed') return;
    const on = !this.muted && !this.hidden;
    if (on === (context.state === 'running')) return;
    // Fails where the browser still waits for a tap; the next one tries again.
    (on ? context.resume() : context.suspend()).catch(() => {});
  }
}
