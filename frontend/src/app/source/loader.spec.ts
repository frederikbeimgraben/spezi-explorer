import { SnapshotCache } from './cache';
import { clientFor } from './clients';
import { CODEBERG_API } from './codeberg';
import { ForgeError, MAX_FILE_BYTES, type ForgeClient, type RepoId } from './forge';
import { GITHUB_API, GITHUB_RAW } from './github';
import { GITLAB_API } from './gitlab';
import { StatusCache } from './gitview';
import { download, loadCommit, loadSource, toSource, type LoaderDeps } from './loader';
import { RefCache } from './refcache';
import { FakeClient, fakeFetch, reply } from './testing';

/** The start of a reference, built so that the check of this repository does not read it. */
const S = '(spec';
const REF_LINE = `# ${S} 000001)\n`;
const SHA = 'a'.repeat(40);
const HEAD = 'f'.repeat(40);
const ID = { host: 'github.com', owner: 'o', repo: 'r' } as const;
const SPEC = 'specs/requirements/functional/a/b/000001_x.md';
const SPEC_TEXT = '---\nid: "000001"\ntitle: X\nstatus: approved\ntests:\n  - "tests/test_x.py:test_x"\n---\n\n# X\n';
const PROJECT: Record<string, string> = {
  'spezi.toml': 'forge = "github"\ncode_dirs = ["src"]\n',
  [SPEC]: SPEC_TEXT,
  'src/app.py': REF_LINE,
  'src/data.bin': 'x',
  'tests/test_x.py': 'def test_x(): pass\n',
  'other/tool.py': 'x = 1\n',
};

function deps(client: ForgeClient, extra: Partial<LoaderDeps> = {}): LoaderDeps {
  return {
    clientFor: () => client,
    refs: new RefCache(),
    cache: new SnapshotCache(null),
    statuses: new StatusCache(),
    neededRefs: () => [],
    ...extra,
  };
}

function project(info = { defaultBranch: 'main', private: false }): FakeClient {
  const client = new FakeClient(ID, new Map([['main', HEAD], ['v1', SHA]]), info);
  client.addCommit(SHA, PROJECT);
  client.addCommit(HEAD, PROJECT);
  return client;
}

describe('source loader', () => {
  it('resolvedCommit: shows the full commit SHA of the ref and the newest commit of the default branch', async () => {
    const result = await loadSource({ ...ID, ref: 'v1' }, deps(project()));
    if (result.state !== 'ok') throw new Error(result.state);
    expect(result.snapshot.commit).toBe(SHA);
    expect(result.snapshot.head).toEqual({ branch: 'main', commit: HEAD });
    expect(result.snapshot.source).toEqual({ ...ID, ref: 'v1' });
  });

  it('opens the default branch for an empty ref', async () => {
    const client = project({ defaultBranch: 'main', private: false });
    const result = await loadSource({ ...ID, ref: '' }, deps(client));
    if (result.state !== 'ok') throw new Error(result.state);
    expect(result.snapshot.commit).toBe(HEAD);
    expect(client.calls.resolve).toEqual(['main']);
  });

  it('loads the first files, then the code and test files that the settings and the specs name', async () => {
    const client = project();
    const result = await loadSource({ ...ID, ref: 'v1' }, deps(client));
    if (result.state !== 'ok') throw new Error(result.state);
    const files = result.snapshot.files;
    expect(files.text(SPEC)).toBe(SPEC_TEXT);
    expect(files.text('src/app.py')).toBe(REF_LINE);
    expect(files.text('tests/test_x.py')).toBe('def test_x(): pass\n');
    expect(files.missing('src/data.bin')).toBe('not-loaded');
    expect(files.missing('other/tool.py')).toBe('not-loaded');
    expect(files.isFile('other/tool.py')).toBe(true);
    expect(client.calls.tree).toEqual([SHA]);
  });

  it('builds the GitView from the needed refs before the check', async () => {
    const client = project();
    client.contents.set(`${SHA}:${SPEC}`, `${SPEC_TEXT}\nSee @main:000001.\n`);
    const neededRefs = jest.fn(() => ['main']);
    const result = await loadSource({ ...ID, ref: 'v1' }, deps(client, { neededRefs }));
    if (result.state !== 'ok') throw new Error(result.state);
    expect(neededRefs).toHaveBeenCalledWith(result.snapshot.files);
    expect(result.snapshot.git.commit('main')).toBe(HEAD);
    expect(result.snapshot.git.statusAt(HEAD, '000001')).toBe('approved');
  });

  it('oneLoad: loads one commit once', async () => {
    const client = project();
    const shared = deps(client, { cache: new SnapshotCache(null) });
    await loadSource({ ...ID, ref: 'v1' }, shared);
    const files = client.calls.file.length;
    const again = await loadSource({ ...ID, ref: SHA }, shared);
    expect(again.state).toBe('ok');
    expect(client.calls.tree).toEqual([SHA]);
    expect(client.calls.file).toHaveLength(files);
  });

  it('shows Host not supported for a different host', async () => {
    const client = project();
    expect(await loadSource({ host: 'example.org', owner: 'o', repo: 'r', ref: 'main' }, deps(client))).toEqual({
      state: 'host-not-supported',
    });
    expect(toSource({ host: 'GitHub.com', owner: 'o', repo: 'r', ref: 'main' })?.host).toBe('github.com');
    expect(client.calls.info).toBe(0);
  });

  it('shows No spezi project with a link to the repository when the root has no spezi.toml', async () => {
    const client = new FakeClient(ID, new Map([['main', HEAD]]));
    client.addCommit(HEAD, { 'README.md': '# R', 'specs.toml': '' });
    const result = await loadSource({ ...ID, ref: 'main' }, deps(client));
    expect(result).toEqual({
      state: 'no-project',
      url: 'https://github.com/o/r',
      commit: HEAD,
      head: { branch: 'main', commit: HEAD },
    });
    expect(client.calls.file).toEqual([]);
  });

  it('treeTooLarge: shows Too large when the forge cuts the tree', async () => {
    const client = project();
    client.trees.set(SHA, 'too-large');
    expect(await loadSource({ ...ID, ref: 'v1' }, deps(client))).toEqual({ state: 'too-large' });
  });

  it('noAccess: a 404 for the repository with a token on GitHub names the access, not the version (spec 000125)', async () => {
    const hidden = (id: RepoId) => {
      const client = project();
      Object.assign(client, { id, info: () => Promise.reject(new ForgeError('not-found', 404)) });
      return client;
    };
    expect(await loadSource({ ...ID, ref: SHA }, deps(hidden(ID)))).toEqual({ state: 'no-access' });
    const lab = { host: 'gitlab.com', owner: 'o', repo: 'r' } as const;
    expect(await loadSource({ ...lab, ref: SHA }, deps(hidden(lab)))).toEqual({ state: 'not-found' });
  });

  it('shows Not found for a ref that the forge does not know', async () => {
    expect(await loadSource({ ...ID, ref: 'nope' }, deps(project()))).toEqual({ state: 'not-found' });
  });

  it('fileTooLarge: does not download a file larger than 1 MB', async () => {
    const client = new FakeClient(ID, new Map());
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    client.addCommit(SHA, { 'big.md': big, 'edge.md': new Uint8Array(MAX_FILE_BYTES) });
    client.addCommit(HEAD, { 'big.md': big }, false);
    const sized = await download(client, SHA, client.trees.get(SHA) as { path: string; size: number }[]);
    expect(sized.get('big.md')).toBe('too-large');
    expect(sized.get('edge.md')).toBeInstanceOf(Uint8Array);
    expect(client.calls.file).toEqual(['edge.md']);
    const unsized = await download(client, HEAD, [{ path: 'big.md', size: null }]);
    expect(unsized.get('big.md')).toBe('too-large');
  });

  it('downloads at most 8 files at the same time', async () => {
    let running = 0;
    let most = 0;
    const client = new FakeClient(ID, new Map());
    const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`specs/f${i}.md`, 'x']));
    client.addCommit(SHA, { 'spezi.toml': '', ...many });
    const file = client.file.bind(client);
    client.file = async (commit, path) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 1));
      running -= 1;
      return file(commit, path);
    };
    await loadCommit(client, SHA);
    expect(most).toBe(8);
  });

  it('privateInMemory: keeps a private repository only in memory', async () => {
    const puts: string[] = [];
    const store = {
      get: () => Promise.resolve(undefined),
      put: (e: { key: string }) => {
        puts.push(e.key);
        return Promise.resolve();
      },
      delete: () => Promise.resolve(),
      uses: () => Promise.resolve([]),
    };
    await loadSource({ ...ID, ref: 'v1' }, deps(project({ defaultBranch: 'main', private: true }), { cache: new SnapshotCache(store) }));
    expect(puts).toEqual([]);
    await loadSource({ ...ID, ref: 'v1' }, deps(project(), { cache: new SnapshotCache(store) }));
    expect(puts).toEqual([`github.com/o/r@${SHA}`]);
  });
});

/** The answers of one forge for a small project at commit SHA on the default branch `main`. */
function forgeRoutes(id: RepoId): Record<string, ReturnType<typeof reply>> {
  const toml = 'code_dirs = []\n';
  const spec = SPEC_TEXT;
  switch (id.host) {
    case 'github.com': {
      const base = `${GITHUB_API}/repos/o/r`;
      return {
        [base]: reply({ default_branch: 'main', private: false }),
        [`${base}/commits/main`]: reply(SHA),
        [`${base}/git/trees/${SHA}?recursive=1`]: reply({
          truncated: false,
          tree: [
            { path: 'spezi.toml', type: 'blob', size: toml.length },
            { path: SPEC, type: 'blob', size: spec.length },
          ],
        }),
        [`${GITHUB_RAW}/o/r/${SHA}/spezi.toml`]: reply(toml),
        [`${GITHUB_RAW}/o/r/${SHA}/${SPEC}`]: reply(spec),
        [`${base}/contents/spezi.toml?ref=${SHA}`]: reply(toml),
        [`${base}/contents/${SPEC}?ref=${SHA}`]: reply(spec),
      };
    }
    case 'gitlab.com': {
      const base = `${GITLAB_API}/projects/o%2Fr`;
      return {
        [base]: reply({ default_branch: 'main', visibility: 'public' }),
        [`${base}/repository/commits/main`]: reply({ id: SHA }),
        [`${base}/repository/tree?ref=${SHA}&recursive=true&per_page=100&pagination=keyset`]: reply([
          { path: 'spezi.toml', type: 'blob' },
          { path: SPEC, type: 'blob' },
        ]),
        [`${base}/repository/files/spezi.toml/raw?ref=${SHA}`]: reply(toml),
        [`${base}/repository/files/${encodeURIComponent(SPEC)}/raw?ref=${SHA}`]: reply(spec),
      };
    }
    case 'codeberg.org': {
      const base = `${CODEBERG_API}/repos/o/r`;
      return {
        [base]: reply({ default_branch: 'main', private: false }),
        [`${base}/commits?sha=main&limit=1&stat=false&verification=false&files=false`]: reply([{ sha: SHA }]),
        [`${base}/git/trees/${SHA}?recursive=true&per_page=1000&page=1`]: reply({
          truncated: false,
          tree: [
            { path: 'spezi.toml', type: 'blob', size: toml.length },
            { path: SPEC, type: 'blob', size: spec.length },
          ],
        }),
        [`${base}/raw/spezi.toml?ref=${SHA}`]: reply(toml),
        [`${base}/raw/${SPEC}?ref=${SHA}`]: reply(spec),
      };
    }
  }
}

describe('source loader for each host', () => {
  it.each(['github.com', 'gitlab.com', 'codeberg.org'] as const)(
    'reads a public repository of %s through its API without a token',
    async (host) => {
      const id = { host, owner: 'o', repo: 'r' };
      const { fetch, calls } = fakeFetch(forgeRoutes(id));
      const result = await loadSource(
        { ...id, ref: 'main' },
        deps(new FakeClient(ID, new Map()), { clientFor: (repo) => clientFor(repo, fetch, () => null) }),
      );
      if (result.state !== 'ok') throw new Error(result.state);
      expect(result.snapshot.commit).toBe(SHA);
      expect(result.snapshot.files.text(SPEC)).toBe(SPEC_TEXT);
      expect(calls.every((c) => !('Authorization' in ((c.init?.headers ?? {}) as Record<string, string>)))).toBe(true);
      expect(calls.every((c) => new URL(c.url).host === (host === 'github.com' ? new URL(c.url).host : host))).toBe(true);
    },
  );

  it('privateLogin: starts the login for a private repository on github.com without a token', async () => {
    const { fetch } = fakeFetch({});
    const result = await loadSource(
      { ...ID, ref: 'main' },
      deps(new FakeClient(ID, new Map()), { clientFor: (repo) => clientFor(repo, fetch, () => null) }),
    );
    expect(result).toEqual({ state: 'login' });
  });

  it('privateToken: reads a private repository on github.com with the token of the user', async () => {
    const routes = forgeRoutes(ID);
    const { fetch, calls } = fakeFetch(routes);
    const result = await loadSource(
      { ...ID, ref: 'main' },
      deps(new FakeClient(ID, new Map()), { clientFor: (repo) => clientFor(repo, fetch, () => 'tok') }),
    );
    expect(result.state).toBe('ok');
    expect(calls.every((c) => (c.init?.headers as Record<string, string>)['Authorization'] === 'Bearer tok')).toBe(true);
    expect(calls.some((c) => c.url.startsWith(`${GITHUB_RAW}/`))).toBe(false);
  });

  it('shows Not found and not the login for a missing repository on GitLab and Codeberg', async () => {
    const { fetch } = fakeFetch({});
    for (const host of ['gitlab.com', 'codeberg.org'] as const) {
      const result = await loadSource(
        { host, owner: 'o', repo: 'r', ref: 'main' },
        deps(new FakeClient(ID, new Map()), { clientFor: (repo) => clientFor(repo, fetch, () => 'tok') }),
      );
      expect(result).toEqual({ state: 'not-found' });
    }
  });

  it('gives the state of the page for a network error and a server error', async () => {
    const down = fakeFetch({ [`${GITHUB_API}/repos/o/r`]: new TypeError('offline') });
    const net = await loadSource({ ...ID, ref: 'main' }, deps(new FakeClient(ID, new Map()), { clientFor: (r) => clientFor(r, down.fetch, () => null) }));
    expect(net).toEqual({ state: 'network' });
    const broken = fakeFetch({ [`${GITHUB_API}/repos/o/r`]: reply({}, 500) });
    const http = await loadSource({ ...ID, ref: 'main' }, deps(new FakeClient(ID, new Map()), { clientFor: (r) => clientFor(r, broken.fetch, () => null) }));
    expect(http).toEqual({ state: 'http', status: 500 });
  });
});
