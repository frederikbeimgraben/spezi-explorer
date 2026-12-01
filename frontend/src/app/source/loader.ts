/**
 * The source loader: it resolves the ref of a source, loads the tree and the needed files of
 * the commit, and builds the snapshot that the pages and the check read
 * (spec 000004, 000006, 000032, 000034, 000108, 000110, 000120).
 */
import type { GitView, NeededRefs } from '../spezi/api';
import { Files, type Content } from '../spezi/files';
import { firstFiles, secondFiles } from '../spezi/needed';
import type { CommitData, SnapshotCache } from './cache';
import {
  ForgeError,
  MAX_FILE_BYTES,
  knownHost,
  repoUrl,
  type ErrorKind,
  type ForgeClient,
  type Head,
  type RepoId,
  type Source,
  type TreeFile,
} from './forge';
import { buildGitView, type StatusCache } from './gitview';
import { PARALLEL, mapLimit } from './pool';
import type { RefCache } from './refcache';

/** The file that makes a repository a spezi project (spec 000110). */
export const PROJECT_FILE = 'spezi.toml';

/** A source as the URL gives it: the host is not checked yet. */
export interface SourceInput {
  readonly host: string;
  readonly owner: string;
  readonly repo: string;
  /** A branch, a tag or a commit SHA. An empty text means the default branch (spec 000009). */
  readonly ref: string;
}

/** The snapshot of one commit in memory. */
export interface Snapshot {
  readonly source: Source;
  /** The full commit SHA of the ref (spec 000006). */
  readonly commit: string;
  /** The default branch and its newest commit (spec 000120). */
  readonly head: Head;
  /** True for a private repository (spec 000033). */
  readonly private: boolean;
  readonly files: Files;
  readonly git: GitView;
  /** True when the forge could not run the check of the base branch (spec 000116). */
  readonly baseUnchecked: boolean;
}

/** The result of a load. Each state other than `ok` is a state of the page. */
export type LoadResult =
  | { readonly state: 'ok'; readonly snapshot: Snapshot }
  /** spec 000108 */
  | { readonly state: 'host-not-supported' }
  /** spec 000110: the link goes to the repository on its forge. */
  | { readonly state: 'no-project'; readonly url: string; readonly commit: string; readonly head: Head }
  | { readonly state: Exclude<ErrorKind, 'http'> }
  /** spec 000125: GitHub gives 404 for the repository although the user has a token. */
  | { readonly state: 'no-access' }
  | { readonly state: 'http'; readonly status: number | null };

/** What the loader needs. */
export interface LoaderDeps {
  readonly clientFor: (id: RepoId) => ForgeClient;
  readonly refs: RefCache;
  readonly cache: SnapshotCache;
  readonly statuses: StatusCache;
  /** The refs of the `@<ref>:<number>` references, from the check. */
  readonly neededRefs: NeededRefs;
  /** The number of downloads at the same time. */
  readonly parallel?: number;
}

/** The source with a known host, or null for a host that the app does not read (spec 000108). */
export function toSource(input: SourceInput): Source | null {
  const host = knownHost(input.host);
  return host === null ? null : { host, owner: input.owner, repo: input.repo, ref: input.ref };
}

/**
 * Download files of a commit with bounded parallelism. A file larger than 1 MB is not
 * downloaded and becomes `too-large` (spec 000034). When the tree gives no size, the file is
 * downloaded and then checked.
 */
export async function download(
  client: ForgeClient,
  commit: string,
  files: readonly TreeFile[],
  parallel = PARALLEL,
): Promise<Map<string, Content>> {
  const contents = await mapLimit(files, parallel, async (file): Promise<Content> => {
    if (file.size !== null && file.size > MAX_FILE_BYTES) return 'too-large';
    const data = await client.file(commit, file.path);
    return data.length > MAX_FILE_BYTES ? 'too-large' : data;
  });
  return new Map(files.map((f, i) => [f.path, contents[i]]));
}

/**
 * Load the files of a commit in two steps: first the files that the tree names, then the code
 * and test files that the settings and the specs name (spec 000032).
 */
export async function loadCommit(
  client: ForgeClient,
  commit: string,
  parallel = PARALLEL,
): Promise<CommitData> {
  const tree = await client.tree(commit);
  const paths = tree.map((f) => f.path);
  if (!paths.includes(PROJECT_FILE)) return { tree: paths, contents: new Map() };
  const bySize = new Map(tree.map((f) => [f.path, f]));
  const pick = (wanted: readonly string[]): TreeFile[] =>
    wanted.flatMap((p) => {
      const file = bySize.get(p);
      return file ? [file] : [];
    });
  const contents = await download(client, commit, pick(firstFiles(paths)), parallel);
  const second = secondFiles(new Files(paths, contents));
  for (const [path, content] of await download(client, commit, pick(second), parallel)) {
    contents.set(path, content);
  }
  return { tree: paths, contents };
}

/** The state of a page for an error of a forge. */
export function errorResult(error: unknown): LoadResult {
  if (!(error instanceof ForgeError)) throw error;
  if (error.kind === 'http') return { state: 'http', status: error.status };
  return { state: error.kind };
}

/**
 * Load a source: resolve the ref and the default branch, take the commit from the cache or
 * from the forge, and build the `GitView` (spec 000004, 000006, 000032, 000033, 000120).
 */
export async function loadSource(input: SourceInput, deps: LoaderDeps): Promise<LoadResult> {
  const source = toSource(input);
  if (source === null) return { state: 'host-not-supported' };
  const client = deps.clientFor(source);
  try {
    const info = await deps.refs.info(client).catch((error: unknown) => {
      if (source.host === 'github.com' && error instanceof ForgeError && error.kind === 'not-found') return null;
      throw error;
    });
    if (info === null) return { state: 'no-access' };
    const commit = await deps.refs.resolve(client, source.ref || info.defaultBranch);
    const head: Head = {
      branch: info.defaultBranch,
      commit: await deps.refs.resolve(client, info.defaultBranch),
    };
    let data = await deps.cache.get(source, commit, info.private);
    if (!data) {
      data = await loadCommit(client, commit, deps.parallel);
      await deps.cache.put(source, commit, info.private, data);
    }
    if (!data.tree.includes(PROJECT_FILE)) {
      return { state: 'no-project', url: repoUrl(source), commit, head };
    }
    const files = new Files(data.tree, data.contents);
    const git = await buildGitView(files, commit, client, deps.refs, deps.statuses, deps.neededRefs);
    return {
      state: 'ok',
      snapshot: { source, commit, head, private: info.private, files, git, baseUnchecked: git.baseUnchecked },
    };
  } catch (error) {
    return errorResult(error);
  }
}
