import { REF_MAX_AGE_MS, RefCache } from './refcache';
import { FakeClient } from './testing';

const ID = { host: 'github.com', owner: 'o', repo: 'r' } as const;

describe('RefCache', () => {
  it('branchRefresh: resolves a branch again when the last resolution is older than 60 seconds', async () => {
    let now = 0;
    const client = new FakeClient(ID, new Map([['main', 'a'.repeat(40)]]));
    const cache = new RefCache(() => now);
    expect(REF_MAX_AGE_MS).toBe(60_000);
    await cache.resolve(client, 'main');
    now = 60_000;
    await cache.resolve(client, 'main');
    expect(client.calls.resolve).toEqual(['main']);
    client.refs.set('main', 'b'.repeat(40));
    now = 60_001;
    expect(await cache.resolve(client, 'main')).toBe('b'.repeat(40));
    expect(client.calls.resolve).toEqual(['main', 'main']);
  });

  it('resolves the default branch again after 60 seconds', async () => {
    let now = 0;
    const client = new FakeClient(ID, new Map());
    const cache = new RefCache(() => now);
    await cache.info(client);
    await cache.info(client);
    now = 60_001;
    await cache.info(client);
    expect(client.calls.info).toBe(2);
  });

  it('keeps a full commit SHA without a request', async () => {
    const client = new FakeClient(ID, new Map());
    expect(await new RefCache().resolve(client, 'A'.repeat(40))).toBe('a'.repeat(40));
    expect(client.calls.resolve).toEqual([]);
  });

  it('does not keep a failed resolution', async () => {
    const client = new FakeClient(ID, new Map());
    const cache = new RefCache(() => 0);
    await expect(cache.resolve(client, 'dev')).rejects.toMatchObject({ kind: 'not-found' });
    client.refs.set('dev', 'c'.repeat(40));
    expect(await cache.resolve(client, 'dev')).toBe('c'.repeat(40));
  });

  it('forgets every entry on clear', async () => {
    const client = new FakeClient(ID, new Map([['main', 'a'.repeat(40)]]));
    const cache = new RefCache(() => 0);
    await cache.resolve(client, 'main');
    cache.clear();
    await cache.resolve(client, 'main');
    expect(client.calls.resolve).toHaveLength(2);
  });
});
