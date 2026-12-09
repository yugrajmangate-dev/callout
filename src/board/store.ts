// Where scores live: IndexedDB on the booth laptop (shared by the game and the leaderboard window), or memory in tests.

import type { ScoreEntry } from './rank.ts';

export interface ScoreStore {
  add(entry: ScoreEntry): Promise<void>;
  all(): Promise<ScoreEntry[]>;
  /** Deletes the entries of one booth day. */
  clearDay(day: string): Promise<void>;
}

export class MemoryStore implements ScoreStore {
  private entries: ScoreEntry[] = [];

  async add(entry: ScoreEntry): Promise<void> {
    this.entries.push({ ...entry });
  }

  async all(): Promise<ScoreEntry[]> {
    return this.entries.map((e) => ({ ...e }));
  }

  async clearDay(day: string): Promise<void> {
    this.entries = this.entries.filter((e) => e.day !== day);
  }
}

const DB_NAME = 'callout';
const STORE = 'scores';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

export class IdbStore implements ScoreStore {
  private db: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('day', 'day');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Could not open the score database'));
    });
    return this.db;
  }

  private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return (await this.open()).transaction(STORE, mode).objectStore(STORE);
  }

  async add(entry: ScoreEntry): Promise<void> {
    await request((await this.store('readwrite')).put(entry));
  }

  async all(): Promise<ScoreEntry[]> {
    return request((await this.store('readonly')).getAll() as IDBRequest<ScoreEntry[]>);
  }

  async clearDay(day: string): Promise<void> {
    const store = await this.store('readwrite');
    const keys = await request(store.index('day').getAllKeys(IDBKeyRange.only(day)));
    await Promise.all(keys.map((k) => request(store.delete(k))));
  }
}
