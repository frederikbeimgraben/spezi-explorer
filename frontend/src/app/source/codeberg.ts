/**
 * The client for `codeberg.org`: the Forgejo API v1 (spec 000032, 000108). Codeberg has no login
 * in the app, so the client never sends a token.
 */
import {
  ForgeError,
  MAX_TREE_ENTRIES,
  bytes,
  classifyPlain,
  encodePath,
  get,
  json,
  type Fetch,
  type ForgeClient,
  type RepoId,
  type RepoInfo,
  type TreeFile,
} from './forge';

export const CODEBERG_API = 'https://codeberg.org/api/v1';

/** The largest number of pages that a list of branches or tags reads. */
const MAX_PAGES = 50;
/** The page size of a list. */
const LIMIT = 50;
/** The page size of a tree. */
const TREE_PAGE = 1000;

/** A client for the Forgejo API of Codeberg. */
export class CodebergClient implements ForgeClient {
  constructor(
    readonly id: RepoId,
    private readonly fetchFn: Fetch,
  ) {}

  private request(url: string): Promise<Response> {
    return get(this.fetchFn, url, { Accept: 'application/json' }, classifyPlain);
  }

  private get base(): string {
    return `${CODEBERG_API}/repos/${encodeURIComponent(this.id.owner)}/${encodeURIComponent(this.id.repo)}`;
  }

  private async pages<T>(url: string): Promise<T[]> {
    const all: T[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const batch = await json<T[]>(await this.request(`${url}?page=${page}&limit=${LIMIT}`));
      all.push(...batch);
      if (batch.length < LIMIT) break;
    }
    return all;
  }

  async info(): Promise<RepoInfo> {
    const repo = await json<{ default_branch: string; private: boolean }>(
      await this.request(this.base),
    );
    return { defaultBranch: repo.default_branch, private: repo.private };
  }

  async resolve(ref: string): Promise<string> {
    const list = await json<{ sha: string }[]>(
      await this.request(
        `${this.base}/commits?sha=${encodeURIComponent(ref)}&limit=1&stat=false&verification=false&files=false`,
      ),
    );
    const sha = list[0]?.sha;
    if (sha === undefined) throw new ForgeError('not-found');
    return sha;
  }

  /** The compare API of Forgejo does not give the merge base. */
  mergeBase(): Promise<undefined> {
    return Promise.resolve(undefined);
  }

  async branches(): Promise<string[]> {
    return (await this.pages<{ name: string }>(`${this.base}/branches`)).map((b) => b.name);
  }

  async tags(): Promise<string[]> {
    return (await this.pages<{ name: string }>(`${this.base}/tags`)).map((t) => t.name);
  }

  /**
   * Forgejo sends a large tree in pages and sets `truncated` while more pages follow. The app
   * reads the pages up to `MAX_TREE_ENTRIES` entries; a larger tree is `too-large`
   * (spec 000034).
   */
  async tree(commit: string): Promise<TreeFile[]> {
    const all: TreeFile[] = [];
    let count = 0;
    for (let page = 1; ; page += 1) {
      const answer = await json<{
        truncated: boolean;
        tree: { path: string; type: string; size?: number }[];
      }>(
        await this.request(
          `${this.base}/git/trees/${commit}?recursive=true&per_page=${TREE_PAGE}&page=${page}`,
        ),
      );
      count += answer.tree.length;
      if (count > MAX_TREE_ENTRIES) throw new ForgeError('too-large');
      for (const e of answer.tree) {
        if (e.type === 'blob') all.push({ path: e.path, size: e.size ?? null });
      }
      if (!answer.truncated || answer.tree.length === 0) return all;
    }
  }

  async file(commit: string, path: string): Promise<Uint8Array> {
    return bytes(await this.request(`${this.base}/raw/${encodePath(path)}?ref=${commit}`));
  }
}
