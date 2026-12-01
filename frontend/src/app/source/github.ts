/**
 * The client for `github.com`: the REST API at `api.github.com` and the file content at
 * `raw.githubusercontent.com` (spec 000032, 000108).
 */
import {
  ForgeError,
  bytes,
  encodePath,
  get,
  json,
  type Fetch,
  type ForgeClient,
  type RepoId,
  type RepoInfo,
  type TreeFile,
} from './forge';

export const GITHUB_API = 'https://api.github.com';
export const GITHUB_RAW = 'https://raw.githubusercontent.com';

/** The largest number of pages that a list reads. */
const MAX_PAGES = 50;

/** The token of the logged-in user, or null without a login. */
export type TokenSource = () => string | null;

/**
 * The error of a GitHub answer (spec 000109).
 *
 * Without a token, 401 and 404 start the login, because a private repository gives 404. 401
 * with a token also starts the login, because the token expired (spec 000112). A rate limit
 * without a token starts the login; with a token it is the state `rate-limit`. GitHub gives 422
 * for a SHA that it cannot resolve to one commit (spec 000005).
 */
export function classifyGitHub(response: Response, loggedIn: boolean): ForgeError {
  const status = response.status;
  const limited =
    status === 429 || (status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
  if (limited) return new ForgeError(loggedIn ? 'rate-limit' : 'login', status);
  if (status === 401) return new ForgeError('login', status);
  if (status === 404) return new ForgeError(loggedIn ? 'not-found' : 'login', status);
  if (status === 422) return new ForgeError('not-found', status);
  return new ForgeError('http', status);
}

/** The URL of the next page from a `Link` header, or null. */
export function nextLink(link: string | null): string | null {
  if (!link) return null;
  for (const part of link.split(',')) {
    const found = /<([^>]+)>\s*;\s*rel="next"/.exec(part);
    if (found) return found[1];
  }
  return null;
}

/** A client for the GitHub API with an optional user token. */
export class GitHubClient implements ForgeClient {
  constructor(
    readonly id: RepoId,
    private readonly fetchFn: Fetch,
    private readonly token: TokenSource = () => null,
  ) {}

  /**
   * Send a GET request. Only requests to `api.github.com` get the token, and only with a login
   * (spec 000002).
   */
  async request(url: string, accept = 'application/vnd.github+json'): Promise<Response> {
    const token = this.token();
    const headers: Record<string, string> = { Accept: accept };
    if (token && url.startsWith(`${GITHUB_API}/`)) headers['Authorization'] = `Bearer ${token}`;
    return get(this.fetchFn, url, headers, (r) => classifyGitHub(r, token !== null));
  }

  /** The body of each page of a list, with the `Link` header. */
  async bodies<T>(url: string): Promise<T[]> {
    const all: T[] = [];
    let next: string | null = url;
    for (let page = 0; next && page < MAX_PAGES; page += 1) {
      const response = await this.request(next);
      all.push(await json<T>(response));
      next = nextLink(response.headers.get('link'));
    }
    return all;
  }

  /** Every item of a list over all pages. */
  async pages<T>(url: string): Promise<T[]> {
    return (await this.bodies<T[]>(url)).flat();
  }

  private get base(): string {
    return `${GITHUB_API}/repos/${encodeURIComponent(this.id.owner)}/${encodeURIComponent(this.id.repo)}`;
  }

  async info(): Promise<RepoInfo> {
    const repo = await json<{ default_branch: string; private: boolean }>(
      await this.request(this.base),
    );
    return { defaultBranch: repo.default_branch, private: repo.private };
  }

  async resolve(ref: string): Promise<string> {
    const response = await this.request(
      `${this.base}/commits/${encodePath(ref)}`,
      'application/vnd.github.sha',
    );
    const sha = (await response.text()).trim();
    if (!/^[0-9a-f]{40}$/.test(sha)) throw new ForgeError('not-found', response.status);
    return sha;
  }

  async branches(): Promise<string[]> {
    const list = await this.pages<{ name: string }>(`${this.base}/branches?per_page=100`);
    return list.map((b) => b.name);
  }

  async tags(): Promise<string[]> {
    const list = await this.pages<{ name: string }>(`${this.base}/tags?per_page=100`);
    return list.map((t) => t.name);
  }

  async mergeBase(a: string, b: string): Promise<string | null> {
    const answer = await json<{ merge_base_commit?: { sha?: string } }>(
      await this.request(`${this.base}/compare/${a}...${b}?per_page=1`),
    );
    return answer.merge_base_commit?.sha ?? null;
  }

  async tree(commit: string): Promise<TreeFile[]> {
    const answer = await json<{
      truncated: boolean;
      tree: { path: string; type: string; size?: number }[];
    }>(await this.request(`${this.base}/git/trees/${commit}?recursive=1`));
    if (answer.truncated) throw new ForgeError('too-large');
    return answer.tree
      .filter((e) => e.type === 'blob')
      .map((e) => ({ path: e.path, size: e.size ?? null }));
  }

  /**
   * Without a login, from `raw.githubusercontent.com`. With a login, from the contents API,
   * because `raw.githubusercontent.com` refuses the preflight of a request with a token
   * (spec 000032).
   */
  async file(commit: string, path: string): Promise<Uint8Array> {
    if (this.token()) {
      const api = `${this.base}/contents/${encodePath(path)}?ref=${commit}`;
      return bytes(await this.request(api, 'application/vnd.github.raw+json'));
    }
    const url = `${GITHUB_RAW}/${encodeURIComponent(this.id.owner)}/${encodeURIComponent(this.id.repo)}/${commit}/${encodePath(path)}`;
    return bytes(await this.request(url, '*/*'));
  }
}
