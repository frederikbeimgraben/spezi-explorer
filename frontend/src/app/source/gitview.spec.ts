import { Files } from '../spezi/files';
import { MAX_FILE_BYTES } from './forge';
import { PrecomputedGitView, StatusCache, buildGitView, numbersOf, specFiles, statusOf } from './gitview';
import { RefCache } from './refcache';
import { FakeClient, utf8 } from './testing';

const ID = { host: 'github.com', owner: 'o', repo: 'r' } as const;
const NOW = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const spec = (status: string): string => `---\nid: "000001"\nstatus: ${status}\n---\n\n# T\n`;

function filesWith(texts: Record<string, string>): Files {
  return new Files(Object.keys(texts), new Map(Object.entries(texts).map(([p, t]) => [p, utf8(t)])));
}

describe('GitView', () => {
  it('finds the numbers of the local references to a ref, without references to other repositories', () => {
    const files = filesWith({
      'a.md': 'See (spec @v1.0:000001) and @v1.0:000002, not github.com/x/y@v1.0:000003.',
      'b.md': 'Also @v1.0:000001 and @v1.0:0000044 and @v2:000005.',
    });
    expect(numbersOf(files, 'v1.0')).toEqual(['000001', '000002']);
  });

  it('takes the spec files below specs/ and not below specs/.upstream/ or specs/.templates/', () => {
    const found = specFiles([
      { path: 'specs/.upstream/github.com/x/y/style/a/b/000001_up.md', size: 1 },
      { path: 'specs/style/a/b/000001_own.md', size: 2 },
      { path: 'docs/000002_doc.md', size: 3 },
      { path: 'specs/style/a/b/000003_x.txt', size: 4 },
      { path: 'specs/.templates/000005_t.md', size: 5 },
    ]);
    expect([...found.entries()]).toEqual([['000001', { path: 'specs/style/a/b/000001_own.md', size: 2 }]]);
  });

  it('takes the status from the front matter, or an empty text without a valid status', () => {
    expect(statusOf(spec('approved'))).toBe('approved');
    expect(statusOf('---\r\nstatus: draft\r\n---\r\n')).toBe('draft');
    expect(statusOf('# no front matter')).toBe('');
    expect(statusOf('---\nstatus: [a, b]\n---\n')).toBe('');
    expect(statusOf('---\nstatus: [\n---\n')).toBe('');
  });

  it('resolves each needed ref and reads the status of the spec at that commit before the check', async () => {
    const client = new FakeClient(ID, new Map([['v1', OLD]]));
    client.addCommit(OLD, {
      'specs/requirements/functional/a/b/000001_x.md': spec('draft'),
      'specs/requirements/functional/a/b/000002_y.md': '# no front matter',
      'specs/requirements/functional/a/b/000004_big.md': spec('approved'),
    });
    client.trees.set(OLD, [
      ...(client.trees.get(OLD) as { path: string; size: number | null }[]).filter((f) => !f.path.includes('000004')),
      { path: 'specs/requirements/functional/a/b/000004_big.md', size: MAX_FILE_BYTES + 1 },
    ]);
    const files = filesWith({ 'a.md': '@v1:000001 @v1:000002 @v1:000003 @v1:000004 @gone:000001' });
    const git = await buildGitView(files, client, new RefCache(), new StatusCache(), () => ['v1', 'gone']);
    expect(git.commit('v1')).toBe(OLD);
    expect(git.commit('gone')).toBeNull();
    expect(git.commit('other')).toBeNull();
    expect(git.statusAt(OLD, '000001')).toBe('draft');
    expect(git.statusAt(OLD, '000002')).toBe('');
    expect(git.statusAt(OLD, '000003')).toBeNull();
    expect(git.statusAt(OLD, '000004')).toBe('');
    expect(client.calls.tree).toEqual([OLD]);
    expect(client.calls.file).not.toContain('specs/requirements/functional/a/b/000004_big.md');
  });

  it('reads a status at a commit only once', async () => {
    const client = new FakeClient(ID, new Map([['v1', OLD]]));
    client.addCommit(OLD, { 'specs/requirements/functional/a/b/000001_x.md': spec('approved') });
    const statuses = new StatusCache();
    const files = filesWith({ 'a.md': '@v1:000001' });
    await buildGitView(files, client, new RefCache(), statuses, () => ['v1']);
    await buildGitView(files, client, new RefCache(), statuses, () => ['v1']);
    expect(client.calls.file).toHaveLength(1);
  });

  it('stops for an error of the forge other than not-found', async () => {
    const client = new FakeClient(ID, new Map([['v1', NOW]]));
    const files = filesWith({ 'a.md': '@v1:000001' });
    await expect(buildGitView(files, client, new RefCache(), new StatusCache(), () => ['v1'])).rejects.toMatchObject({
      kind: 'not-found',
    });
    const failing = new StatusCache();
    client.addCommit(NOW, { 'specs/requirements/functional/a/b/000001_x.md': spec('approved') });
    const git = await buildGitView(files, client, new RefCache(), failing, () => ['v1']);
    expect(git.statusAt(NOW, '000001')).toBe('approved');
  });

  it('answers synchronously from precomputed data', () => {
    const view = new PrecomputedGitView(new Map([['main', NOW]]), new Map([[`${NOW}#000001`, 'approved']]));
    expect(view.commit('main')).toBe(NOW);
    expect(view.statusAt(NOW, '000001')).toBe('approved');
    expect(view.statusAt(NOW, '000009')).toBeNull();
  });

  it('tells whether a spec exists at a commit from the tree alone, and reads the tree once', async () => {
    const client = new FakeClient(ID, new Map());
    client.addCommit(NOW, {
      'specs/requirements/functional/a/b/000001_x.md': spec('approved'),
      'specs/.upstream/github.com/x/y/style/a/b/000002_up.md': spec('approved'),
      'specs/.templates/000003_t.md': spec('draft'),
    });
    const statuses = new StatusCache();
    expect(await statuses.specExists(client, NOW, '000001')).toBe(true);
    expect(await statuses.specExists(client, NOW, '000002')).toBe(false);
    expect(await statuses.specExists(client, NOW, '000003')).toBe(false);
    expect(await statuses.specExists(client, NOW, '000009')).toBe(false);
    expect(client.calls.tree).toEqual([NOW]);
    expect(client.calls.file).toEqual([]);
  });
});
