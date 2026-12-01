import { ForgeError } from './forge';
import { GITHUB_API, GITHUB_RAW, GitHubClient, classifyGitHub, nextLink } from './github';
import { fakeFetch, headersOf, reply } from './testing';

const ID = { host: 'github.com', owner: 'o', repo: 'r' } as const;
const BASE = `${GITHUB_API}/repos/o/r`;
const SHA = 'a'.repeat(40);

async function failure(work: Promise<unknown>): Promise<ForgeError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof ForgeError) return error;
    throw error;
  }
  throw new Error('the work did not fail');
}

describe('GitHubClient', () => {
  it('refKinds: resolves a branch, a tag or a commit SHA to the full commit SHA', async () => {
    const { fetch, calls } = fakeFetch({
      [`${BASE}/commits/main`]: reply(SHA),
      [`${BASE}/commits/v1.0`]: reply(SHA),
      [`${BASE}/commits/aaaaaaa`]: reply(`${SHA}\n`),
      [`${BASE}/commits/feature/x`]: reply(SHA),
    });
    const client = new GitHubClient(ID, fetch);
    for (const ref of ['main', 'v1.0', 'aaaaaaa', 'feature/x']) {
      expect(await client.resolve(ref)).toBe(SHA);
    }
    expect(headersOf(calls[0])['Accept']).toBe('application/vnd.github.sha');
  });

  it('shortSha: gives not-found for a short SHA that matches more than one commit', async () => {
    const { fetch } = fakeFetch({ [`${BASE}/commits/abcdef0`]: reply({}, 422) });
    const error = await failure(new GitHubClient(ID, fetch, () => 't').resolve('abcdef0'));
    expect(error.kind).toBe('not-found');
  });

  it('reads the default branch and the visibility', async () => {
    const { fetch } = fakeFetch({ [BASE]: reply({ default_branch: 'dev', private: true }) });
    expect(await new GitHubClient(ID, fetch).info()).toEqual({ defaultBranch: 'dev', private: true });
  });

  it('tokenHosts: sends the token only to api.github.com and only with a login; with a login, files come from the contents API (spec 000002, 000032)', async () => {
    const routes = {
      [`${BASE}/commits/main`]: reply(SHA),
      [`${GITHUB_RAW}/o/r/${SHA}/a.md`]: reply('x'),
      [`${BASE}/contents/a.md?ref=${SHA}`]: reply('x'),
    };
    const anonymous = fakeFetch(routes);
    const without = new GitHubClient(ID, anonymous.fetch, () => null);
    await without.resolve('main');
    await without.file(SHA, 'a.md');
    expect(anonymous.calls.map((c) => headersOf(c)['Authorization'])).toEqual([undefined, undefined]);
    const logged = fakeFetch(routes);
    const withToken = new GitHubClient(ID, logged.fetch, () => 'tok');
    await withToken.resolve('main');
    await withToken.file(SHA, 'a.md');
    expect(logged.calls.map((c) => headersOf(c)['Authorization'])).toEqual(['Bearer tok', 'Bearer tok']);
    expect(logged.calls[1].url).toBe(`${BASE}/contents/a.md?ref=${SHA}`);
    expect(headersOf(logged.calls[1])['Accept']).toBe('application/vnd.github.raw+json');
    expect(logged.calls.every((c) => c.init?.credentials === 'omit')).toBe(true);
  });

  it('starts the login when GitHub answers 404 or 401 without a token', async () => {
    const { fetch } = fakeFetch({ [`${BASE}/commits/main`]: reply({}, 401) });
    const client = new GitHubClient(ID, fetch, () => null);
    expect((await failure(client.info())).kind).toBe('login');
    expect((await failure(client.resolve('main'))).kind).toBe('login');
  });

  it('gives not-found for 404 with a token', async () => {
    const { fetch } = fakeFetch({});
    expect((await failure(new GitHubClient(ID, fetch, () => 't').info())).kind).toBe('not-found');
  });

  it('starts the login again for 401 with an expired token', () => {
    expect(classifyGitHub(reply({}, 401), true).kind).toBe('login');
  });

  it('starts the login when the rate limit has no requests left and the user has no token', () => {
    const limited = reply({}, 403, { 'x-ratelimit-remaining': '0' });
    expect(classifyGitHub(limited, false).kind).toBe('login');
    expect(classifyGitHub(reply({}, 429), false).kind).toBe('login');
  });

  it('gives rate-limit when the rate limit has no requests left and the user has a token', () => {
    const limited = reply({}, 403, { 'x-ratelimit-remaining': '0' });
    expect(classifyGitHub(limited, true).kind).toBe('rate-limit');
    expect(classifyGitHub(reply({}, 429), true).kind).toBe('rate-limit');
  });

  it('gives http for a 403 without rate limit and for a server error', () => {
    expect(classifyGitHub(reply({}, 403, { 'x-ratelimit-remaining': '10' }), true)).toMatchObject({ kind: 'http', status: 403 });
    expect(classifyGitHub(reply({}, 500), false)).toMatchObject({ kind: 'http', status: 500 });
  });

  it('gives network when the request does not reach the forge', async () => {
    const { fetch } = fakeFetch({ [BASE]: new TypeError('Failed to fetch') });
    const error = await failure(new GitHubClient(ID, fetch).info());
    expect(error.kind).toBe('network');
    expect(error.message).toBe('Failed to fetch');
  });

  it('oneTreeRequest: loads the tree of a commit with one request and keeps only the files', async () => {
    const { fetch, calls } = fakeFetch({
      [`${BASE}/git/trees/${SHA}?recursive=1`]: reply({
        truncated: false,
        tree: [
          { path: 'specs', type: 'tree' },
          { path: 'specs/a.md', type: 'blob', size: 12 },
          { path: 'sub', type: 'commit' },
        ],
      }),
    });
    expect(await new GitHubClient(ID, fetch).tree(SHA)).toEqual([{ path: 'specs/a.md', size: 12 }]);
    expect(calls).toHaveLength(1);
  });

  it('treeTooLarge: gives too-large when GitHub cuts the tree', async () => {
    const { fetch } = fakeFetch({ [`${BASE}/git/trees/${SHA}?recursive=1`]: reply({ truncated: true, tree: [] }) });
    expect((await failure(new GitHubClient(ID, fetch).tree(SHA))).kind).toBe('too-large');
  });

  it('loads a file from raw.githubusercontent.com at the commit SHA', async () => {
    const { fetch, calls } = fakeFetch({ [`${GITHUB_RAW}/o/r/${SHA}/specs/a%20b.md`]: reply('hello') });
    const data = await new GitHubClient(ID, fetch).file(SHA, 'specs/a b.md');
    expect(new TextDecoder().decode(data)).toBe('hello');
    expect(calls[0].url.startsWith(`${GITHUB_RAW}/`)).toBe(true);
  });

  it('lists the branches and the tags over all pages', async () => {
    const { fetch } = fakeFetch({
      [`${BASE}/branches?per_page=100`]: reply([{ name: 'main' }], 200, {
        link: `<${BASE}/branches?per_page=100&page=2>; rel="next", <x>; rel="last"`,
      }),
      [`${BASE}/branches?per_page=100&page=2`]: reply([{ name: 'dev' }]),
      [`${BASE}/tags?per_page=100`]: reply([{ name: 'v1' }]),
    });
    const client = new GitHubClient(ID, fetch);
    expect(await client.branches()).toEqual(['main', 'dev']);
    expect(await client.tags()).toEqual(['v1']);
  });

  it('reads the next page from a Link header', () => {
    expect(nextLink(null)).toBeNull();
    expect(nextLink('<a>; rel="prev"')).toBeNull();
    expect(nextLink('<a>; rel="prev", <b>; rel="next"')).toBe('b');
  });
});
