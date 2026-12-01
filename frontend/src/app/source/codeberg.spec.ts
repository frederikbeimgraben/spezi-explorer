import { CODEBERG_API, CodebergClient } from './codeberg';
import { ForgeError, MAX_TREE_ENTRIES } from './forge';
import { fakeFetch, headersOf, reply } from './testing';

const ID = { host: 'codeberg.org', owner: 'o', repo: 'r' } as const;
const BASE = `${CODEBERG_API}/repos/o/r`;
const SHA = 'c'.repeat(40);

async function failure(work: Promise<unknown>): Promise<ForgeError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof ForgeError) return error;
    throw error;
  }
  throw new Error('the work did not fail');
}

const commits = (ref: string): string =>
  `${BASE}/commits?sha=${encodeURIComponent(ref)}&limit=1&stat=false&verification=false&files=false`;

describe('CodebergClient', () => {
  it('refKinds: resolves a branch, a tag or a commit SHA to the full commit SHA', async () => {
    const { fetch, calls } = fakeFetch({
      [commits('main')]: reply([{ sha: SHA }]),
      [commits('v1')]: reply([{ sha: SHA }]),
      [commits('ccccccc')]: reply([{ sha: SHA }]),
    });
    const client = new CodebergClient(ID, fetch);
    for (const ref of ['main', 'v1', 'ccccccc']) expect(await client.resolve(ref)).toBe(SHA);
    expect(calls.every((c) => headersOf(c)['Authorization'] === undefined)).toBe(true);
  });

  it('gives not-found for a ref without a commit', async () => {
    const { fetch } = fakeFetch({ [commits('x')]: reply([]) });
    expect((await failure(new CodebergClient(ID, fetch).resolve('x'))).kind).toBe('not-found');
  });

  it('reads the default branch and the visibility', async () => {
    const { fetch } = fakeFetch({ [BASE]: reply({ default_branch: 'main', private: false }) });
    expect(await new CodebergClient(ID, fetch).info()).toEqual({ defaultBranch: 'main', private: false });
  });

  it('gives not-found and not login for 404', async () => {
    const { fetch } = fakeFetch({});
    expect((await failure(new CodebergClient(ID, fetch).info())).kind).toBe('not-found');
  });

  it('lists the branches and the tags over all pages', async () => {
    const full = Array.from({ length: 50 }, (_, i) => ({ name: `b${i}` }));
    const { fetch } = fakeFetch({
      [`${BASE}/branches?page=1&limit=50`]: reply(full),
      [`${BASE}/branches?page=2&limit=50`]: reply([{ name: 'last' }]),
      [`${BASE}/tags?page=1&limit=50`]: reply([{ name: 'v1' }]),
    });
    const client = new CodebergClient(ID, fetch);
    expect(await client.branches()).toHaveLength(51);
    expect(await client.tags()).toEqual(['v1']);
  });

  it('treePages: reads the tree of a commit over the pages while the answer is truncated', async () => {
    const tree = (page: number): string => `${BASE}/git/trees/${SHA}?recursive=true&per_page=1000&page=${page}`;
    const { fetch } = fakeFetch({
      [tree(1)]: reply({ truncated: true, tree: [{ path: 'spezi.toml', type: 'blob', size: 3 }, { path: 'specs', type: 'tree' }] }),
      [tree(2)]: reply({ truncated: false, tree: [{ path: 'specs/a.md', type: 'blob', size: 5 }] }),
    });
    expect(await new CodebergClient(ID, fetch).tree(SHA)).toEqual([
      { path: 'spezi.toml', size: 3 },
      { path: 'specs/a.md', size: 5 },
    ]);
  });

  it('treeTooLarge: gives too-large for a tree with more entries than the limit', async () => {
    const entries = Array.from({ length: 1000 }, (_, i) => ({ path: `f${i}`, type: 'blob', size: 1 }));
    const { fetch, calls } = fakeFetch({ [`${BASE}/git/trees/*`]: () => reply({ truncated: true, tree: entries }) });
    expect((await failure(new CodebergClient(ID, fetch).tree(SHA))).kind).toBe('too-large');
    expect(calls).toHaveLength(MAX_TREE_ENTRIES / 1000 + 1);
  });

  it('loads a file from the API at the commit SHA', async () => {
    const { fetch } = fakeFetch({ [`${BASE}/raw/specs/a.md?ref=${SHA}`]: reply('text') });
    expect(new TextDecoder().decode(await new CodebergClient(ID, fetch).file(SHA, 'specs/a.md'))).toBe('text');
  });
});
