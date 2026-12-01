/**
 * The cache of the commit snapshots (spec 000032, 000033): the files of a public repository go
 * to IndexedDB for at most 20 commits, the files of a private repository stay only in memory.
 */
import type { Content } from '../spezi/files';
import { repoKey, type RepoId } from './forge';

/** The largest number of commits that the cache keeps (spec 000033). */
export const CACHE_LIMIT = 20;

/** The data of one commit: every path of the tree and the content of the loaded files. */
export interface CommitData {
  readonly tree: readonly string[];
  readonly contents: ReadonlyMap<string, Content>;
}

/** One entry of the store. */
export interface StoredCommit {
  /** `host/owner/repo@sha`. */
  readonly key: string;
  readonly tree: readonly string[];
  readonly contents: readonly (readonly [string, Content])[];
  /** The time of the last use, in milliseconds since 1970. */
  readonly usedAt: number;
}

/** A store that keeps commits after the tab closes: IndexedDB in the app, a fake in tests. */
export interface CommitStore {
  get(key: string): Promise<StoredCommit | undefined>;
  put(entry: StoredCommit): Promise<void>;
  delete(key: string): Promise<void>;
  /** The key and the time of the last use of each entry. */
  uses(): Promise<{ key: string; usedAt: number }[]>;
}

/** The key of a commit of a repository. */
export function commitKey(id: RepoId, commit: string): string {
  return `${repoKey(id)}@${commit}`;
}

/** The commits in memory and, for public repositories, in a store. */
export class SnapshotCache {
  /** The commits in memory, in the order of their last use. */
  private readonly memory = new Map<string, CommitData>();

  /**
   * @param store The store for public repositories, or null when the browser has none.
   */
  constructor(
    private readonly store: CommitStore | null,
    private readonly now: () => number = Date.now,
    private readonly limit = CACHE_LIMIT,
  ) {}

  /** The data of a commit, or undefined. A hit counts as a use. */
  async get(id: RepoId, commit: string, isPrivate: boolean): Promise<CommitData | undefined> {
    const key = commitKey(id, commit);
    const known = this.memory.get(key);
    if (known) {
      this.touchMemory(key, known);
      if (!isPrivate) await this.safe(() => this.touchStore(key));
      return known;
    }
    const store = this.store;
    if (isPrivate || !store) return undefined;
    const stored = await this.safe(() => store.get(key));
    if (!stored) return undefined;
    const data: CommitData = { tree: stored.tree, contents: new Map(stored.contents) };
    this.touchMemory(key, data);
    await this.safe(() => store.put({ ...stored, usedAt: this.now() }));
    return data;
  }

  /**
   * Keep the data of a commit. A private repository stays only in memory (spec 000033). When
   * the cache is full, it drops the commit with the oldest use.
   */
  async put(id: RepoId, commit: string, isPrivate: boolean, data: CommitData): Promise<void> {
    const key = commitKey(id, commit);
    this.touchMemory(key, data);
    if (isPrivate || !this.store) return;
    const store = this.store;
    await this.safe(async () => {
      await store.put({
        key,
        tree: [...data.tree],
        contents: [...data.contents.entries()],
        usedAt: this.now(),
      });
      const uses = (await store.uses()).sort((a, b) => b.usedAt - a.usedAt);
      for (const old of uses.slice(this.limit)) await store.delete(old.key);
    });
  }

  /** Forget the commits in memory, for example after a logout. */
  clearMemory(): void {
    this.memory.clear();
  }

  private touchMemory(key: string, data: CommitData): void {
    this.memory.delete(key);
    this.memory.set(key, data);
    while (this.memory.size > this.limit) {
      const oldest = this.memory.keys().next().value;
      if (oldest === undefined) break;
      this.memory.delete(oldest);
    }
  }

  private async touchStore(key: string): Promise<void> {
    const stored = await this.store?.get(key);
    if (stored) await this.store?.put({ ...stored, usedAt: this.now() });
  }

  /** A failed store must not stop the load: the cache only saves requests. */
  private async safe<T>(work: () => Promise<T>): Promise<T | undefined> {
    try {
      return await work();
    } catch {
      return undefined;
    }
  }
}

const DB_NAME = 'spezi-explorer';
const DB_STORE = 'commits';

/** Wait for an IndexedDB request. */
function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB failed'));
  });
}

/** The commit store in IndexedDB. Only public repositories go here (spec 000033). */
export class IndexedDbStore implements CommitStore {
  private db: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory) {}

  /** The store of the browser, or null when the browser has no IndexedDB. */
  static ofBrowser(): IndexedDbStore | null {
    return typeof indexedDB === 'undefined' ? null : new IndexedDbStore(indexedDB);
  }

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const request = this.factory.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(DB_STORE, { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB failed'));
    });
    return this.db;
  }

  private async objects(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return (await this.open()).transaction(DB_STORE, mode).objectStore(DB_STORE);
  }

  async get(key: string): Promise<StoredCommit | undefined> {
    return done((await this.objects('readonly')).get(key) as IDBRequest<StoredCommit | undefined>);
  }

  async put(entry: StoredCommit): Promise<void> {
    await done((await this.objects('readwrite')).put(entry));
  }

  async delete(key: string): Promise<void> {
    await done((await this.objects('readwrite')).delete(key));
  }

  async uses(): Promise<{ key: string; usedAt: number }[]> {
    const all = await done((await this.objects('readonly')).getAll() as IDBRequest<StoredCommit[]>);
    return all.map((e) => ({ key: e.key, usedAt: e.usedAt }));
  }
}
