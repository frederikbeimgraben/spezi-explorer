/**
 * The client for `gitlab.com`: the API v4 (spec 000032, 000108). GitLab has no login in the
 * app, so the client never sends a token.
 */
import { nextLink } from './github';
import {
  ForgeError,
  MAX_TREE_ENTRIES,
  bytes,
  classifyPlain,
  get,
  json,
  type Fetch,
  type ForgeClient,
  type RepoId,
  type RepoInfo,
  type TreeFile,
} from './forge';

export const GITLAB_API = 'https://gitlab.com/api/v4';

/** The largest number of pages that a list reads. */
const MAX_PAGES = 50;

/** A client for the GitLab API. */
export class GitLabClient implements ForgeClient {
  constructor(
    readonly id: RepoId,
    private readonly fetchFn: Fetch,
  ) {}

  private request(url: string): Promise<Response> {
    return get(this.fetchFn, url, { Accept: 'application/json' }, classifyPlain);
  }

  private get base(): string {
    return `${GITLAB_API}/projects/${encodeURIComponent(`${this.id.owner}/${this.id.repo}`)}`;
  }

  /**
   * Every item of a list over all pages, with the `Link` header or `x-next-page`.
   *
   * @param tooLarge True to fail with `too-large` after `MAX_TREE_ENTRIES` items. Else the list
   *   stops after `MAX_PAGES` pages.
   */
  private async pages<T>(url: string, tooLarge = false): Promise<T[]> {
    const all: T[] = [];
    let next: string | null = url;
    for (let page = 1; next; page += 1) {
      if (!tooLarge && page > MAX_PAGES) break;
      const response = await this.request(next);
      all.push(...(await json<T[]>(response)));
      if (tooLarge && all.length > MAX_TREE_ENTRIES) throw new ForgeError('too-large');
      const nextPage = response.headers.get('x-next-page');
      next = nextLink(response.headers.get('link')) ?? (nextPage ? withPage(url, nextPage) : null);
    }
    return all;
  }

  async info(): Promise<RepoInfo> {
    const project = await json<{ default_branch: string; visibility?: string }>(
      await this.request(this.base),
    );
    return {
      defaultBranch: project.default_branch,
      private: project.visibility !== undefined && project.visibility !== 'public',
    };
  }

  async resolve(ref: string): Promise<string> {
    const commit = await json<{ id: string }>(
      await this.request(`${this.base}/repository/commits/${encodeURIComponent(ref)}`),
    );
    return commit.id;
  }

  async mergeBase(a: string, b: string): Promise<string | null> {
    const commit = await json<{ id?: string }>(
      await this.request(`${this.base}/repository/merge_base?refs[]=${a}&refs[]=${b}`),
    );
    return commit.id ?? null;
  }

  async branches(): Promise<string[]> {
    const list = await this.pages<{ name: string }>(`${this.base}/repository/branches?per_page=100`);
    return list.map((b) => b.name);
  }

  async tags(): Promise<string[]> {
    const list = await this.pages<{ name: string }>(`${this.base}/repository/tags?per_page=100`);
    return list.map((t) => t.name);
  }

  /**
   * GitLab sends the tree only in pages of 100 entries, so this is one request per page, not one
   * request for the tree (spec 000032). GitLab does not tell the size of a file.
   */
  async tree(commit: string): Promise<TreeFile[]> {
    const url = `${this.base}/repository/tree?ref=${commit}&recursive=true&per_page=100&pagination=keyset`;
    const list = await this.pages<{ path: string; type: string }>(url, true);
    return list.filter((e) => e.type === 'blob').map((e) => ({ path: e.path, size: null }));
  }

  async file(commit: string, path: string): Promise<Uint8Array> {
    return bytes(
      await this.request(
        `${this.base}/repository/files/${encodeURIComponent(path)}/raw?ref=${commit}`,
      ),
    );
  }
}

/** The URL with the query parameter `page`. */
function withPage(url: string, page: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set('page', page);
  return parsed.toString();
}
