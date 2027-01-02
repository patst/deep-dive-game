import { createRng, nextFloat } from '../core';

/** Enough for these sounds, and quick to compute on a phone. */
export const SAMPLE_RATE = 24000;

/** One part of a sound. Frequencies in Hz, times in seconds. */
interface Layer {
  wave: 'sine' | 'triangle' | 'noise';
  /** The pitch, sliding to `to`. For noise: how bright it is. */
  from: number;
  to?: number;
  at?: number;
  seconds: number;
  volume: number;
  /** Time to full volume; short is hard, long is soft. */
  attack?: number;
}

const notes = (
  wave: Layer['wave'],
  pitches: number[],
  gap: number,
  seconds: number,
  volume = 0.5,
) => pitches.map((from, i): Layer => ({ wave, from, at: i * gap, seconds, volume }));

/** Every sound effect (GDD §7), as layers that are added up. */
const RECIPES = {
  shot: [{ wave: 'sine', from: 520, to: 170, seconds: 0.1, volume: 0.22 }],
  enemyShot: [{ wave: 'triangle', from: 300, to: 120, seconds: 0.17, volume: 0.4 }],
  hit: [
    { wave: 'noise', from: 2600, seconds: 0.05, volume: 0.35 },
    { wave: 'triangle', from: 340, to: 240, seconds: 0.06, volume: 0.2 },
  ],
  destroyed: [
    { wave: 'noise', from: 900, to: 200, seconds: 0.28, volume: 0.9 },
    { wave: 'sine', from: 180, to: 520, seconds: 0.16, volume: 0.4 },
    { wave: 'sine', from: 260, to: 700, at: 0.1, seconds: 0.12, volume: 0.25 },
  ],
  coin: notes('sine', [988, 1319], 0.06, 0.2, 0.3),
  hurt: [
    { wave: 'sine', from: 190, to: 45, seconds: 0.45, volume: 0.9 },
    { wave: 'noise', from: 1400, to: 200, seconds: 0.35, volume: 0.8 },
  ],
  seeker: [
    { wave: 'noise', from: 500, to: 2600, seconds: 0.55, volume: 0.7, attack: 0.08 },
    { wave: 'triangle', from: 160, to: 520, seconds: 0.5, volume: 0.35, attack: 0.03 },
  ],
  shield: notes('sine', [392, 523, 659, 784], 0.06, 0.6, 0.28),
  sonar: [
    { wave: 'sine', from: 1180, to: 1120, seconds: 1.1, volume: 0.55 },
    { wave: 'sine', from: 1180, to: 1120, at: 0.35, seconds: 0.9, volume: 0.2 },
  ],
  // The boss's three warnings differ clearly, so that they can be told apart by ear (GDD §4.3).
  warnFan: notes('triangle', [740, 740, 740], 0.11, 0.14, 0.5),
  warnCall: [
    { wave: 'sine', from: 300, to: 620, seconds: 0.35, volume: 0.5, attack: 0.05 },
    { wave: 'sine', from: 300, to: 620, at: 0.36, seconds: 0.35, volume: 0.5, attack: 0.05 },
  ],
  warnDash: [
    { wave: 'triangle', from: 110, to: 330, seconds: 0.8, volume: 0.7, attack: 0.3 },
    { wave: 'noise', from: 300, to: 1200, seconds: 0.8, volume: 0.5, attack: 0.5 },
  ],
  bossDefeated: [
    { wave: 'noise', from: 1500, to: 120, seconds: 1.7, volume: 1 },
    { wave: 'sine', from: 130, to: 35, seconds: 1.6, volume: 0.8 },
    { wave: 'sine', from: 200, to: 900, at: 0.3, seconds: 0.3, volume: 0.25 },
    { wave: 'sine', from: 260, to: 1100, at: 0.6, seconds: 0.3, volume: 0.25 },
  ],
  won: notes('triangle', [523, 659, 784, 1047], 0.14, 0.5, 0.42),
  lost: notes('triangle', [392, 311, 262], 0.24, 0.6, 0.42),
  click: [{ wave: 'sine', from: 620, to: 480, seconds: 0.06, volume: 0.3 }],
  buy: notes('sine', [659, 880, 1319], 0.08, 0.28, 0.35),
} satisfies Record<string, Layer[]>;

export type EffectName = keyof typeof RECIPES;
export const EFFECTS = Object.keys(RECIPES) as EffectName[];

/** Computes the samples of an effect, from -1 to 1. */
export function renderEffect(name: EffectName): Float32Array<ArrayBuffer> {
  const layers: readonly Layer[] = RECIPES[name];
  const total = Math.max(...layers.map(({ at = 0, seconds }) => at + seconds));
  const samples = new Float32Array(Math.ceil(total * SAMPLE_RATE));
  for (const layer of layers) addLayer(samples, layer);
  // Soft clipping keeps the sum of loud layers in range.
  return samples.map((s) => Math.tanh(s));
}

function addLayer(samples: Float32Array, layer: Layer): void {
  const { wave, from, to = from, at = 0, seconds, volume, attack = 0.004 } = layer;
  const rng = createRng(7);
  const start = Math.floor(at * SAMPLE_RATE);
  const count = Math.floor(seconds * SAMPLE_RATE);
  let phase = 0;
  let smooth = 0;
  for (let i = 0; i < count && start + i < samples.length; i++) {
    const part = i / count;
    const pitch = from * (to / from) ** part;
    phase = (phase + pitch / SAMPLE_RATE) % 1;
    let value: number;
    if (wave === 'sine') value = Math.sin(phase * 2 * Math.PI);
    else if (wave === 'triangle') value = 1 - 4 * Math.abs(phase - 0.5);
    else {
      // Noise through a simple low-pass filter.
      const open = 1 - Math.exp((-2 * Math.PI * pitch) / SAMPLE_RATE);
      smooth += (nextFloat(rng) * 2 - 1 - smooth) * open;
      value = smooth / Math.sqrt(open);
    }
    const rise = Math.min(1, i / SAMPLE_RATE / attack);
    samples[start + i]! += value * volume * rise * (1 - part) ** 2;
  }
}
