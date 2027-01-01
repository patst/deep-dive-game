/** Progress kept between visits (ADR-0007). */
export interface SaveData {
  version: 1;
  coins: number;
  /** Ids of the levels that have been won. */
  levelsWon: string[];
}

/** The part of `Storage` that is needed; tests pass their own. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;

const VERSION = 1;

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
    const empty: SaveData = { version: VERSION, coins: 0, levelsWon: [] };
    try {
      const raw = this.storage?.getItem(this.key);
      if (!raw) return { data: empty, writable: true };
      const saved = JSON.parse(raw) as Partial<Record<keyof SaveData, unknown>>;
      if (typeof saved.version === 'number' && saved.version > VERSION) {
        return { data: empty, writable: false };
      }
      // Migrations of older versions go here.
      const { coins, levelsWon } = saved;
      if (typeof coins === 'number' && Number.isFinite(coins)) {
        empty.coins = Math.max(0, Math.floor(coins));
      }
      if (Array.isArray(levelsWon)) {
        empty.levelsWon = levelsWon.filter((id) => typeof id === 'string');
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
