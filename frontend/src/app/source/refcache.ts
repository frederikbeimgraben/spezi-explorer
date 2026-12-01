/**
 * The cache of the ref resolutions: a branch or a tag resolves again when the last resolution
 * is older than 60 seconds (spec 000007).
 */
import { isFullSha, repoKey, type ForgeClient, type RepoInfo } from './forge';

/** The age after which a branch or a tag resolves again, in milliseconds (spec 000007). */
export const REF_MAX_AGE_MS = 60_000;

interface Entry<T> {
  readonly value: Promise<T>;
  readonly at: number;
}

/** The resolutions of refs and the facts of repositories, with their time. */
export class RefCache {
  private readonly refs = new Map<string, Entry<string>>();
  private readonly infos = new Map<string, Entry<RepoInfo>>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly maxAge = REF_MAX_AGE_MS,
  ) {}

  /**
   * The full commit SHA of a ref. A full SHA never moves, so it stays. A branch, a tag or a
   * short SHA resolves again after `maxAge` (spec 000007). A failed resolution does not stay.
   */
  resolve(client: ForgeClient, ref: string): Promise<string> {
    if (isFullSha(ref)) return Promise.resolve(ref.toLowerCase());
    return this.cached(this.refs, `${repoKey(client.id)}@${ref}`, () => client.resolve(ref));
  }

  /** The default branch and the visibility of a repository, again after `maxAge`. */
  info(client: ForgeClient): Promise<RepoInfo> {
    return this.cached(this.infos, repoKey(client.id), () => client.info());
  }

  /** Forget every entry, for example after a login or a logout. */
  clear(): void {
    this.refs.clear();
    this.infos.clear();
  }

  private cached<T>(map: Map<string, Entry<T>>, key: string, load: () => Promise<T>): Promise<T> {
    const now = this.now();
    const entry = map.get(key);
    if (entry && now - entry.at <= this.maxAge) return entry.value;
    const value = load();
    map.set(key, { value, at: now });
    value.catch(() => {
      if (map.get(key)?.value === value) map.delete(key);
    });
    return value;
  }
}
