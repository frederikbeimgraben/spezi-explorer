/**
 * The `GitView` of a snapshot (spec 000118): the commits of the `@<ref>:<number>` references
 * and the status of a rule at such a commit. The forge layer loads all of it before the check,
 * so that the methods of the view are synchronous.
 */
import type { GitView, NeededRefs } from '../spezi/api';
import { universal, type Files } from '../spezi/files';
import { parseFrontMatter } from '../spezi/project';
import { ForgeError, MAX_FILE_BYTES, repoKey, type ForgeClient, type TreeFile } from './forge';
import { PARALLEL, mapLimit } from './pool';
import type { RefCache } from './refcache';

/** The characters of a ref and of a repository, before an `@` that starts a local reference. */
const REF_CHAR = /[A-Za-z0-9_.+/-]/;

/** A regular expression text for a literal text. */
function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The numbers of the local references `@<ref>:<number>` to one ref in the loaded files. A
 * reference with a repository before the `@` names a different repository and does not count.
 */
export function numbersOf(files: Files, ref: string): string[] {
  const pattern = new RegExp(`@${escape(ref)}:([0-9]{6})(?![0-9])`, 'g');
  const found = new Set<string>();
  for (const path of files.paths) {
    const text = files.text(path);
    if (text === undefined || !text.includes(`@${ref}:`)) continue;
    for (const match of text.matchAll(pattern)) {
      const before = match.index > 0 ? text[match.index - 1] : '';
      if (!REF_CHAR.test(before)) found.add(match[1]);
    }
  }
  return [...found].sort();
}

/** The spec file of each number below `specs/`, without `specs/.upstream/` and `specs/.templates/`. */
export function specFiles(tree: readonly TreeFile[]): Map<string, TreeFile> {
  const byNumber = new Map<string, TreeFile>();
  const sorted = [...tree].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  for (const file of sorted) {
    const path = file.path;
    if (!path.startsWith('specs/') || path.startsWith('specs/.upstream/') || path.startsWith('specs/.templates/')) {
      continue;
    }
    const name = /^([0-9]{6})_[^/]*\.md$/.exec(file.path.slice(file.path.lastIndexOf('/') + 1));
    if (name && !byNumber.has(name[1])) byNumber.set(name[1], file);
  }
  return byNumber;
}

/** The `status` of a spec text, or an empty text without a valid status. */
export function statusOf(text: string): string {
  try {
    const status = parseFrontMatter(universal(text))?.[0].get('status');
    return typeof status === 'string' ? status : '';
  } catch {
    return '';
  }
}

/** The statuses at commits, in memory. A commit never changes, so an entry stays. */
export class StatusCache {
  private readonly trees = new Map<string, Promise<Map<string, TreeFile>>>();
  private readonly statuses = new Map<string, Promise<string | null>>();

  /** The status of the spec with a number at a commit, or null without such a spec file. */
  status(client: ForgeClient, commit: string, number: string): Promise<string | null> {
    const key = `${repoKey(client.id)}@${commit}#${number}`;
    let status = this.statuses.get(key);
    if (!status) {
      status = this.load(client, commit, number);
      this.statuses.set(key, status);
      status.catch(() => this.statuses.delete(key));
    }
    return status;
  }

  /**
   * True when the commit has a spec file with the number below `specs/`, without
   * `specs/.upstream/` and `specs/.templates/`. It reads only the tree of the commit, once
   * (spec 000120).
   */
  async specExists(client: ForgeClient, commit: string, number: string): Promise<boolean> {
    return (await this.specs(client, commit)).has(number);
  }

  private async load(client: ForgeClient, commit: string, number: string): Promise<string | null> {
    const file = (await this.specs(client, commit)).get(number);
    if (!file) return null;
    if (file.size !== null && file.size > MAX_FILE_BYTES) return '';
    const data = await client.file(commit, file.path);
    if (data.length > MAX_FILE_BYTES) return '';
    return statusOf(new TextDecoder('utf-8').decode(data));
  }

  private specs(client: ForgeClient, commit: string): Promise<Map<string, TreeFile>> {
    const key = `${repoKey(client.id)}@${commit}`;
    let tree = this.trees.get(key);
    if (!tree) {
      tree = client.tree(commit).then(specFiles);
      this.trees.set(key, tree);
      tree.catch(() => this.trees.delete(key));
    }
    return tree;
  }
}

/** A `GitView` from precomputed answers. */
export class PrecomputedGitView implements GitView {
  constructor(
    private readonly commits: ReadonlyMap<string, string | null>,
    private readonly statuses: ReadonlyMap<string, string | null>,
  ) {}

  commit(ref: string): string | null {
    return this.commits.get(ref) ?? null;
  }

  /**
   * The status at a commit. A pair that the forge layer did not load gives null, as a commit
   * without the spec file.
   */
  statusAt(commit: string, number: string): string | null {
    return this.statuses.get(`${commit}#${number}`) ?? null;
  }
}

/**
 * Build the `GitView` for the files of a commit: resolve each ref of `neededRefs` through the
 * forge, and read the status of each referenced number at that commit.
 *
 * A ref that the forge does not know gives null. A different error of the forge stops the
 * build.
 */
export async function buildGitView(
  files: Files,
  client: ForgeClient,
  refs: RefCache,
  statuses: StatusCache,
  neededRefs: NeededRefs,
): Promise<GitView> {
  const commits = new Map<string, string | null>();
  const pairs: { commit: string; number: string }[] = [];
  for (const ref of neededRefs(files)) {
    let commit: string | null;
    try {
      commit = await refs.resolve(client, ref);
    } catch (error) {
      if (!(error instanceof ForgeError) || error.kind !== 'not-found') throw error;
      commit = null;
    }
    commits.set(ref, commit);
    if (commit === null) continue;
    for (const number of numbersOf(files, ref)) pairs.push({ commit, number });
  }
  const found = await mapLimit(pairs, PARALLEL, (p) => statuses.status(client, p.commit, p.number));
  const byPair = new Map(pairs.map((p, i) => [`${p.commit}#${p.number}`, found[i]]));
  return new PrecomputedGitView(commits, byPair);
}
