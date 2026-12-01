import { ForgeError, MAX_TREE_ENTRIES } from './forge';
import { GITLAB_API, GitLabClient } from './gitlab';
import { fakeFetch, headersOf, reply } from './testing';

const ID = { host: 'gitlab.com', owner: 'group/sub', repo: 'r' } as const;
const BASE = `${GITLAB_API}/projects/group%2Fsub%2Fr`;
const SHA = 'b'.repeat(40);

async function failure(work: Promise<unknown>): Promise<ForgeError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof ForgeError) return error;
    throw error;
  }
  throw new Error('the work did not fail');
}

describe('GitLabClient', () => {
  it('refKinds: resolves a branch, a tag or a commit SHA to the full commit SHA', async () => {
    const { fetch, calls } = fakeFetch({
      [`${BASE}/repository/commits/feature%2Fx`]: reply({ id: SHA }),
      [`${BASE}/repository/commits/bbbbbbb`]: reply({ id: SHA }),
    });
    const client = new GitLabClient(ID, fetch);
    expect(await client.resolve('feature/x')).toBe(SHA);
    expect(await client.resolve('bbbbbbb')).toBe(SHA);
    expect(calls.every((c) => headersOf(c)['Authorization'] === undefined)).toBe(true);
  });

  it('reads the default branch and the visibility of a project with subgroups', async () => {
    const { fetch } = fakeFetch({ [BASE]: reply({ default_branch: 'main', visibility: 'public' }) });
    expect(await new GitLabClient(ID, fetch).info()).toEqual({ defaultBranch: 'main', private: false });
  });

  it('gives not-found and not login for a project that GitLab does not show', async () => {
    const { fetch } = fakeFetch({});
    expect((await failure(new GitLabClient(ID, fetch).info())).kind).toBe('not-found');
  });

  it('gives rate-limit for 429 and http for a server error', async () => {
    const { fetch } = fakeFetch({ [BASE]: reply({}, 429), [`${BASE}/repository/tags?per_page=100`]: reply({}, 502) });
    const client = new GitLabClient(ID, fetch);
    expect((await failure(client.info())).kind).toBe('rate-limit');
    expect(await failure(client.tags())).toMatchObject({ kind: 'http', status: 502 });
  });

  it('lists the branches over all pages with x-next-page', async () => {
    const { fetch } = fakeFetch({
      [`${BASE}/repository/branches?per_page=100`]: reply([{ name: 'main' }], 200, { 'x-next-page': '2' }),
      [`${BASE}/repository/branches?per_page=100&page=2`]: reply([{ name: 'dev' }], 200, { 'x-next-page': '' }),
    });
    expect(await new GitLabClient(ID, fetch).branches()).toEqual(['main', 'dev']);
  });

  it('treePages: reads the tree of a commit over the keyset pages and keeps only the files', async () => {
    const first = `${BASE}/repository/tree?ref=${SHA}&recursive=true&per_page=100&pagination=keyset`;
    const { fetch } = fakeFetch({
      [first]: reply([{ path: 'specs', type: 'tree' }, { path: 'spezi.toml', type: 'blob' }], 200, {
        link: `<${first}&page_token=x>; rel="next"`,
      }),
      [`${first}&page_token=x`]: reply([{ path: 'specs/a.md', type: 'blob' }]),
    });
    expect(await new GitLabClient(ID, fetch).tree(SHA)).toEqual([
      { path: 'spezi.toml', size: null },
      { path: 'specs/a.md', size: null },
    ]);
  });

  it('treeTooLarge: gives too-large for a tree with more entries than the limit', async () => {
    const page = Array.from({ length: MAX_TREE_ENTRIES / 2 + 1 }, (_, i) => ({ path: `f${i}`, type: 'blob' }));
    const { fetch } = fakeFetch({
      [`${BASE}/repository/tree?*`]: () => reply(page, 200, { 'x-next-page': '2' }),
    });
    expect((await failure(new GitLabClient(ID, fetch).tree(SHA))).kind).toBe('too-large');
  });

  it('loads a file from the API at the commit SHA', async () => {
    const { fetch } = fakeFetch({ [`${BASE}/repository/files/specs%2Fa.md/raw?ref=${SHA}`]: reply('text') });
    expect(new TextDecoder().decode(await new GitLabClient(ID, fetch).file(SHA, 'specs/a.md'))).toBe('text');
  });
});
