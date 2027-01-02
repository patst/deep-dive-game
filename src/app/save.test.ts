import { describe, expect, it } from 'vitest';
import { RunBank, saveKey, SaveStore, type SaveStorage } from './save';

const EMPTY = {
  version: 5,
  coins: 0,
  levelsWon: [],
  bossesDefeated: [],
  upgrades: {},
  skills: [],
  seen: [],
  muted: false,
};

function memory(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set('k', initial);
  const storage: SaveStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
  return { storage, raw: () => values.get('k') };
}

describe('save (ADR-0007)', () => {
  it('separates PR previews from the real game', () => {
    expect(saveKey('/deep-dive-game/')).toBe('deep-dive-save');
    expect(saveKey('/deep-dive-game/pr-preview/pr-12/')).toBe('deep-dive-save-pr12');
  });

  it('starts empty and keeps changes', () => {
    const { storage } = memory();
    expect(new SaveStore(storage, 'k').load()).toEqual(EMPTY);
    new SaveStore(storage, 'k').update((d) => d.levelsWon.push('a'));
    expect(new SaveStore(storage, 'k').load().levelsWon).toEqual(['a']);
  });

  it('remembers that the sound is off', () => {
    const { storage } = memory();
    new SaveStore(storage, 'k').update((d) => (d.muted = true));
    expect(new SaveStore(storage, 'k').load().muted).toBe(true);
  });

  it.each([
    'not json',
    'null',
    '{"version":1,"coins":"x","levelsWon":7}',
    '{"coins":-5}',
    '{"version":2,"upgrades":null,"seen":{}}',
  ])('survives a broken save: %s', (raw) => {
    expect(new SaveStore(memory(raw).storage, 'k').load()).toEqual(EMPTY);
  });

  it('takes over a save from version 1', () => {
    const { storage } = memory('{"version":1,"coins":140,"levelsWon":["reef-and-trench"]}');
    expect(new SaveStore(storage, 'k').load()).toEqual({
      ...EMPTY,
      coins: 140,
      levelsWon: ['reef-and-trench'],
    });
  });

  it('takes over a save from version 2: winning level 3 was no victory over the boss', () => {
    const { storage } = memory('{"version":2,"coins":7,"levelsWon":["deep-sea"],"seen":["shop"]}');
    expect(new SaveStore(storage, 'k').load()).toEqual({
      ...EMPTY,
      coins: 7,
      levelsWon: ['deep-sea'],
      seen: ['shop'],
    });
  });

  it('takes over a save from version 3 and keeps skills that the points pay for', () => {
    const boss = '"bossesDefeated":["anglerfish"]';
    const load = (raw: string) => new SaveStore(memory(raw).storage, 'k').load();
    expect(load(`{"version":3,${boss}}`)).toEqual({ ...EMPTY, bossesDefeated: ['anglerfish'] });
    expect(load(`{"version":4,${boss},"skills":["x","sonar"]}`).skills).toEqual(['sonar']);
    expect(load(`{"version":4,${boss},"skills":["shield","sonar"]}`).skills).toEqual(['shield']);
    expect(load('{"version":4,"skills":["sonar"]}').skills).toEqual([]);
  });

  it('keeps upgrades and ignores impossible ones', () => {
    const { storage } = memory('{"version":2,"upgrades":{"health":2,"attack":99,"x":1}}');
    expect(new SaveStore(storage, 'k').load().upgrades).toEqual({ health: 2, attack: 5 });
  });

  it('never overwrites a save from a newer version', () => {
    const newer = '{"version":99,"coins":500}';
    const { storage, raw } = memory(newer);
    new SaveStore(storage, 'k').update((d) => (d.coins += 1));
    expect(raw()).toBe(newer);
  });

  it('works without storage', () => {
    const blocked: SaveStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
    };
    for (const storage of [null, blocked]) {
      expect(new SaveStore(storage, 'k').update((d) => (d.coins += 3)).coins).toBe(3);
    }
  });
});

describe('coins of a run (GDD §5)', () => {
  it('adds each coin only once, however often it is saved', () => {
    const store = new SaveStore(memory().storage, 'k');
    const first = new RunBank(store);
    first.deposit(5);
    first.deposit(5);
    expect(first.deposit(8).coins).toBe(8);
    expect(new RunBank(store).deposit(2).coins).toBe(10);
  });

  it('adds to what another tab has saved meanwhile', () => {
    const store = new SaveStore(memory().storage, 'k');
    const bank = new RunBank(store);
    bank.deposit(5);
    store.update((d) => (d.coins += 100));
    expect(bank.deposit(6).coins).toBe(106);
  });
});
