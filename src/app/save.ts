import { affordableSkills, skillPoints, UPGRADES, type Progress } from '../core';

/** Progress kept between visits (ADR-0007). Version 2 (M2) added `upgrades` and `seen`, 3 (M3) `bossesDefeated`, 4 (M4) `skills`, 5 (M5) `muted`. */
export interface SaveData extends Progress {
  version: 5;
  muted: boolean;
}

/** The part of `Storage` that is needed; tests pass their own. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;

const VERSION = 5;

/** On PR previews the key carries the PR number, so a preview never touches the real save. */
export function saveKey(path: string): string {
  const pr = /\/pr-preview\/pr-(\d+)/.exec(path);
  return pr ? `deep-dive-save-pr${pr[1]}` : 'deep-dive-save';
}

export class SaveStore {
  constructor(
    private readonly storage: SaveStorage | null,
    private readonly key: string,
  ) {}

  load(): SaveData {
    return this.read().data;
  }

  /** Reads the newest save first, so a second tab's progress is kept. */
  update(change: (data: SaveData) => void): SaveData {
    const { data, writable } = this.read();
    change(data);
    if (writable) {
      try {
        this.storage?.setItem(this.key, JSON.stringify(data));
      } catch {
        // Storage full or blocked (private mode): the game goes on without saving.
      }
    }
    return data;
  }

  /** `writable` is false for a save from a newer version of the game: never overwrite that. */
  private read(): { data: SaveData; writable: boolean } {
    const empty: SaveData = {
      version: VERSION,
      coins: 0,
      levelsWon: [],
      bossesDefeated: [],
      upgrades: {},
      skills: [],
      seen: [],
      muted: false,
    };
    try {
      const raw = this.storage?.getItem(this.key);
      if (!raw) return { data: empty, writable: true };
      const saved = JSON.parse(raw) as Partial<Record<keyof SaveData, unknown>>;
      if (typeof saved.version === 'number' && saved.version > VERSION) {
        return { data: empty, writable: false };
      }
      // Older versions only lack the newer fields, which then keep their empty values.
      const { coins, levelsWon, bossesDefeated, upgrades, skills, seen } = saved;
      if (typeof coins === 'number' && Number.isFinite(coins)) {
        empty.coins = Math.max(0, Math.floor(coins));
      }
      if (Array.isArray(levelsWon)) {
        empty.levelsWon = levelsWon.filter((id) => typeof id === 'string');
      }
      if (Array.isArray(bossesDefeated)) {
        empty.bossesDefeated = bossesDefeated.filter((id) => typeof id === 'string');
      }
      if (Array.isArray(skills)) empty.skills = affordableSkills(skills, skillPoints(empty));
      if (Array.isArray(seen)) empty.seen = seen.filter((id) => typeof id === 'string');
      empty.muted = saved.muted === true;
      for (const { id, steps } of UPGRADES) {
        const bought = (upgrades as Record<string, unknown> | null | undefined)?.[id];
        if (typeof bought === 'number' && bought >= 1) {
          empty.upgrades[id] = Math.min(Math.floor(bought), steps);
        }
      }
    } catch {
      // Unreadable: start afresh.
    }
    return { data: empty, writable: true };
  }
}

/** `localStorage`, or null where the browser blocks it. */
export function browserStorage(): SaveStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Puts the coins of one run into the save. It may be called at any time and any number of times
 * (loss, win, quitting, closing the tab): each coin is added only once.
 */
export class RunBank {
  private banked = 0;

  constructor(private readonly store: SaveStore) {}

  deposit(collected: number): SaveData {
    const fresh = collected - this.banked;
    if (fresh <= 0) return this.store.load();
    this.banked = collected;
    return this.store.update((data) => {
      data.coins += fresh;
    });
  }
}
