import { utf8 } from './testing';
import { CACHE_LIMIT, IndexedDbStore, SnapshotCache, commitKey, type CommitData, type CommitStore, type StoredCommit } from './cache';

const PUBLIC = { host: 'github.com', owner: 'o', repo: 'pub' } as const;
const PRIVATE = { host: 'github.com', owner: 'o', repo: 'priv' } as const;

class MemoryStore implements CommitStore {
  readonly entries = new Map<string, StoredCommit>();
  failing = false;
  get(key: string): Promise<StoredCommit | undefined> {
    return this.failing ? Promise.reject(new Error('quota')) : Promise.resolve(this.entries.get(key));
  }
  put(entry: StoredCommit): Promise<void> {
    if (this.failing) return Promise.reject(new Error('quota'));
    this.entries.set(entry.key, entry);
    return Promise.resolve();
  }
  delete(key: string): Promise<void> {
    this.entries.delete(key);
    return Promise.resolve();
  }
  uses(): Promise<{ key: string; usedAt: number }[]> {
    return Promise.resolve([...this.entries.values()].map((e) => ({ key: e.key, usedAt: e.usedAt })));
  }
}

const data = (text: string): CommitData => ({
  tree: ['a.md', 'big.bin'],
  contents: new Map<string, Uint8Array | 'too-large'>([
    ['a.md', utf8(text)],
    ['big.bin', 'too-large'],
  ]),
});

const sha = (i: number): string => i.toString(16).padStart(40, '0');

describe('SnapshotCache', () => {
  it('keeps a public repository in the store by commit SHA', async () => {
    const store = new MemoryStore();
    await new SnapshotCache(store, () => 1).put(PUBLIC, sha(1), false, data('x'));
    expect([...store.entries.keys()]).toEqual([commitKey(PUBLIC, sha(1))]);
    const fresh = new SnapshotCache(store, () => 2);
    const found = await fresh.get(PUBLIC, sha(1), false);
    expect(found?.tree).toEqual(['a.md', 'big.bin']);
    expect(found?.contents.get('big.bin')).toBe('too-large');
    expect(store.entries.get(commitKey(PUBLIC, sha(1)))?.usedAt).toBe(2);
  });

  it('privateInMemory: keeps a private repository only in memory', async () => {
    const store = new MemoryStore();
    const cache = new SnapshotCache(store, () => 1);
    await cache.put(PRIVATE, sha(1), true, data('secret'));
    expect(store.entries.size).toBe(0);
    expect(await cache.get(PRIVATE, sha(1), true)).toBeDefined();
    expect(await new SnapshotCache(store).get(PRIVATE, sha(1), true)).toBeUndefined();
  });

  it('cacheLimit: keeps at most 20 commits and drops the commit with the oldest use', async () => {
    const store = new MemoryStore();
    let now = 0;
    const cache = new SnapshotCache(store, () => now);
    expect(CACHE_LIMIT).toBe(20);
    for (let i = 0; i < 20; i += 1) {
      now = i;
      await cache.put(PUBLIC, sha(i), false, data(String(i)));
    }
    now = 100;
    await cache.get(PUBLIC, sha(0), false);
    now = 101;
    await cache.put(PUBLIC, sha(20), false, data('20'));
    expect(store.entries.size).toBe(20);
    expect(store.entries.has(commitKey(PUBLIC, sha(0)))).toBe(true);
    expect(store.entries.has(commitKey(PUBLIC, sha(1)))).toBe(false);
  });

  it('keeps at most 20 commits in memory', async () => {
    const cache = new SnapshotCache(null);
    for (let i = 0; i <= 20; i += 1) await cache.put(PRIVATE, sha(i), true, data(String(i)));
    expect(await cache.get(PRIVATE, sha(0), true)).toBeUndefined();
    expect(await cache.get(PRIVATE, sha(20), true)).toBeDefined();
    cache.clearMemory();
    expect(await cache.get(PRIVATE, sha(20), true)).toBeUndefined();
  });

  it('works on when the store fails', async () => {
    const store = new MemoryStore();
    store.failing = true;
    const cache = new SnapshotCache(store);
    await cache.put(PUBLIC, sha(1), false, data('x'));
    expect(await cache.get(PUBLIC, sha(1), false)).toBeDefined();
    expect(await new SnapshotCache(store).get(PUBLIC, sha(1), false)).toBeUndefined();
  });

  it('has no IndexedDB store in a browser without IndexedDB', () => {
    expect(IndexedDbStore.ofBrowser()).toBeNull();
  });
});
