/**
 * The `GitView` of a snapshot (spec 000118): the commits of the `@<ref>:<number>` references
 * and the status of a rule at such a commit. The forge layer loads all of it before the check,
 * so that the methods of the view are synchronous.
 */
import type { GitView, NeededRefs } from '../spezi/api';
import { universal, type Files } from '../spezi/files';
import { gitNumbers } from '../spezi/check';
import { configFile, parseFrontMatter, readConfig } from '../spezi/project';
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

/** The answers for the check of the base branch (spec 000013): the merge base and two trees. */
export interface BaseView {
  /** The `base_ref` of `spezi.toml`, as the check asks for it. */
  readonly ref: string;
  /** The merge base of the snapshot and the base branch, or null when it is not known. */
  readonly fork: string | null;
  readonly baseNumbers: ReadonlyMap<string, string> | null;
  readonly forkNumbers: ReadonlyMap<string, string> | null;
  /** True when the forge has no API for the merge base, so the check did not run (spec 000116). */
  readonly unchecked: boolean;
}

const NO_BASE: BaseView = { ref: '', fork: null, baseNumbers: null, forkNumbers: null, unchecked: false };

/** The branch name of a `base_ref` on the forge: the browser has no remote, so `origin/` goes. */
export function forgeRef(baseRef: string): string {
  return baseRef.replace(/^refs\/remotes\/origin\//, '').replace(/^refs\/heads\//, '').replace(/^origin\//, '');
}

/** The `base_ref` of the settings, or null when the settings do not parse. */
function baseRefOf(files: Files): string | null {
  try {
    const path = configFile(files);
    return readConfig(files.isFile(path) ? files.text(path) : undefined).baseRef;
  } catch {
    return null;
  }
}

/**
 * Find the merge base of the snapshot and the base branch, and the spec numbers of both trees
 * (spec 000013). When the base branch is the snapshot or its merge base, both trees are the
 * same, so the forge layer reads no tree.
 */
export async function buildBase(files: Files, commit: string, client: ForgeClient, refs: RefCache): Promise<BaseView> {
  const ref = baseRefOf(files);
  if (ref === null) return NO_BASE;
  const optional = async <T>(work: () => Promise<T>): Promise<T | null> => {
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof ForgeError) || error.kind !== 'not-found') throw error;
      return null;
    }
  };
  const baseCommit = await optional(() => refs.resolve(client, forgeRef(ref)));
  if (baseCommit === null) return { ...NO_BASE, ref };
  const found = baseCommit === commit ? commit : await optional(() => client.mergeBase(baseCommit, commit));
  if (found === null) return { ...NO_BASE, ref };
  if (found === undefined) return { ...NO_BASE, ref, unchecked: true };
  const fork = found;
  if (fork === baseCommit) {
    const same = new Map<string, string>();
    return { ref, fork, baseNumbers: same, forkNumbers: same, unchecked: false };
  }
  const [baseTree, forkTree] = await Promise.all([client.tree(baseCommit), client.tree(fork)]);
  return {
    ref,
    fork,
    baseNumbers: gitNumbers(baseTree.map((f) => f.path)),
    forkNumbers: gitNumbers(forkTree.map((f) => f.path)),
    unchecked: false,
  };
}

/** A `GitView` from precomputed answers. */
export class PrecomputedGitView implements GitView {
  constructor(
    private readonly commits: ReadonlyMap<string, string | null>,
    private readonly statuses: ReadonlyMap<string, string | null>,
    private readonly base: BaseView = NO_BASE,
  ) {}

  /** True when the forge could not run the check of the base branch (spec 000116). */
  get baseUnchecked(): boolean {
    return this.base.unchecked;
  }

  mergeBase(ref: string): string | null {
    return ref === this.base.ref ? this.base.fork : null;
  }

  numbersAt(ref: string): ReadonlyMap<string, string> | null {
    return ref === this.base.ref ? this.base.baseNumbers : ref === this.base.fork ? this.base.forkNumbers : null;
  }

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
  commit: string,
  client: ForgeClient,
  refs: RefCache,
  statuses: StatusCache,
  neededRefs: NeededRefs,
): Promise<PrecomputedGitView> {
  const base = await buildBase(files, commit, client, refs);
  const commits = new Map<string, string | null>();
  const pairs: { commit: string; number: string }[] = [];
  for (const ref of neededRefs(files)) {
    let at: string | null;
    try {
      at = await refs.resolve(client, ref);
    } catch (error) {
      if (!(error instanceof ForgeError) || error.kind !== 'not-found') throw error;
      at = null;
    }
    commits.set(ref, at);
    if (at === null) continue;
    for (const number of numbersOf(files, ref)) pairs.push({ commit: at, number });
  }
  const found = await mapLimit(pairs, PARALLEL, (p) => statuses.status(client, p.commit, p.number));
  const byPair = new Map(pairs.map((p, i) => [`${p.commit}#${p.number}`, found[i]]));
  return new PrecomputedGitView(commits, byPair, base);
}
