/**
 * The common parts of the forge clients: the source, the errors, the HTTP helper and the
 * interface that each forge implements (spec 000004, 000108).
 */

/** A host that the explorer reads (spec 000108). */
export type Host = 'github.com' | 'gitlab.com' | 'codeberg.org';

/** The hosts that the explorer reads (spec 000108). */
export const HOSTS: readonly Host[] = ['github.com', 'gitlab.com', 'codeberg.org'];

/** The largest file that the app downloads and searches, in bytes (spec 000034). */
export const MAX_FILE_BYTES = 1_000_000;

/**
 * The largest tree that the app reads from a forge that sends the tree in pages (GitLab,
 * Codeberg). A larger tree is `too-large` (spec 000034).
 */
export const MAX_TREE_ENTRIES = 20_000;

/** A repository on a forge. On GitLab, `owner` can hold subgroups with `/`. */
export interface RepoId {
  readonly host: Host;
  readonly owner: string;
  readonly repo: string;
}

/** A source: one repository and one ref (spec 000004). */
export interface Source extends RepoId {
  /** A branch, a tag or a commit SHA. */
  readonly ref: string;
}

/** The host as a known host, or null for a host that the app does not read (spec 000108). */
export function knownHost(host: string): Host | null {
  const lower = host.toLowerCase();
  return HOSTS.find((h) => h === lower) ?? null;
}

/** True for a text of 7 to 40 hex characters (spec 000005). */
export function isSha(ref: string): boolean {
  return /^[0-9a-fA-F]{7,40}$/.test(ref);
}

/** True for a full commit SHA of 40 hex characters. */
export function isFullSha(ref: string): boolean {
  return /^[0-9a-fA-F]{40}$/.test(ref);
}

/** The path of a repository on its forge: `owner/repo`. */
export function repoPath(id: RepoId): string {
  return `${id.owner}/${id.repo}`;
}

/** The web URL of a repository on its forge (spec 000110). */
export function repoUrl(id: RepoId): string {
  return `https://${id.host}/${repoPath(id)}`;
}

/** A key for a repository, for the caches. */
export function repoKey(id: RepoId): string {
  return `${id.host}/${repoPath(id)}`;
}

/**
 * Why a request to a forge failed.
 *
 * - `login`: the app must start the login (spec 000109).
 * - `not-found`: the forge does not know the repository, the ref or the file.
 * - `rate-limit`: the logged-in user has no requests left.
 * - `too-large`: the forge cut the tree (spec 000034).
 * - `network`: the request did not reach the forge.
 * - `http`: a different answer of the forge.
 */
export type ErrorKind = 'login' | 'not-found' | 'rate-limit' | 'too-large' | 'network' | 'http';

/** A failed request to a forge. */
export class ForgeError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly status: number | null = null,
    message: string = kind,
  ) {
    super(message);
    this.name = 'ForgeError';
  }
}

/** The `fetch` function, so that tests can give a mock. */
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/** One file of a tree. `size` is null when the forge does not tell it. */
export interface TreeFile {
  readonly path: string;
  readonly size: number | null;
}

/** The default branch of a repository and its newest commit (spec 000120). */
export interface Head {
  readonly branch: string;
  readonly commit: string;
}

/** The facts of a repository that the loader needs. */
export interface RepoInfo {
  readonly defaultBranch: string;
  /** True for a private repository. Its data stays only in memory (spec 000033). */
  readonly private: boolean;
}

/** What the app reads from one repository on a forge. */
export interface ForgeClient {
  readonly id: RepoId;
  /** The default branch and the visibility. */
  info(): Promise<RepoInfo>;
  /**
   * The full commit SHA of a branch, a tag or a commit SHA (spec 000004, 000005, 000006).
   * A short SHA that matches more than one commit gives `not-found`.
   */
  resolve(ref: string): Promise<string>;
  /** The names of the branches. */
  branches(): Promise<string[]>;
  /** The names of the tags. */
  tags(): Promise<string[]>;
  /** Every file of a commit. A cut tree gives `too-large` (spec 000032, 000034). */
  tree(commit: string): Promise<TreeFile[]>;
  /** The bytes of one file at a commit SHA (spec 000032). */
  file(commit: string, path: string): Promise<Uint8Array>;
  /**
   * The merge base of two commits, as `git merge-base`, null when the commits have none, or
   * undefined when the forge has no API for it (spec 000013, 000116).
   */
  mergeBase(a: string, b: string): Promise<string | null | undefined>;
}

/** The default branch of a repository and its newest commit (spec 000120). */
export async function head(client: ForgeClient): Promise<Head> {
  const { defaultBranch } = await client.info();
  return { branch: defaultBranch, commit: await client.resolve(defaultBranch) };
}

/** Encode each segment of a path, but keep the `/`. */
export function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

/**
 * Send one GET request and give the answer. A failed request becomes a `ForgeError` through
 * `classify`.
 */
export async function get(
  fetchFn: Fetch,
  url: string,
  headers: Record<string, string>,
  classify: (response: Response) => ForgeError,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetchFn(url, { headers, credentials: 'omit' });
  } catch (error) {
    throw new ForgeError('network', null, error instanceof Error ? error.message : String(error));
  }
  if (!response.ok) throw classify(response);
  return response;
}

/** The JSON body of an answer, as the type that the caller expects. */
export async function json<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

/** The bytes of an answer. */
export async function bytes(response: Response): Promise<Uint8Array> {
  return new Uint8Array(await response.arrayBuffer());
}

/** The error of a GitLab or Codeberg answer: these forges have no login in the app (spec 000108). */
export function classifyPlain(response: Response): ForgeError {
  const status = response.status;
  if (status === 401 || status === 403 || status === 404) return new ForgeError('not-found', status);
  if (status === 429) return new ForgeError('rate-limit', status);
  return new ForgeError('http', status);
}
