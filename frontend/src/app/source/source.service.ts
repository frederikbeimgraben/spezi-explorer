/**
 * The source that the pages show, as signals: the snapshot of one commit, or the state of the
 * page when the load failed (spec 000004, 000006, 000007, 000032, 000033, 000108, 000109).
 */
import { Injectable, inject, signal } from '@angular/core';
import { neededRefs } from '../spezi/check';
import { AuthService } from './auth.service';
import { IndexedDbStore, SnapshotCache } from './cache';
import { clientFor } from './clients';
import type { RepoId } from './forge';
import { StatusCache } from './gitview';
import { loadSource, type LoadResult, type LoaderDeps, type SourceInput } from './loader';
import { REF_MAX_AGE_MS, RefCache } from './refcache';
import { pickerRepos, type PickerRepo } from './repos';

@Injectable({ providedIn: 'root' })
export class SourceService {
  private readonly auth = inject(AuthService);
  private readonly refs = new RefCache();
  private readonly cache = new SnapshotCache(IndexedDbStore.ofBrowser());
  private readonly statuses = new StatusCache();
  private requestId = 0;

  /** The result of the last load, or null while it runs. */
  readonly result = signal<LoadResult | null>(null);

  private deps(): LoaderDeps {
    return {
      clientFor: (id: RepoId) => clientFor(id, this.auth.fetchFn, () => this.auth.currentToken()),
      refs: this.refs,
      cache: this.cache,
      statuses: this.statuses,
      neededRefs,
    };
  }

  /**
   * Load a source. A branch or a tag resolves again when the last resolution is older than 60
   * seconds (spec 000007), so a call after a push shows the new commit. When GitHub needs a
   * login, the login starts and comes back to the current URL (spec 000109).
   */
  async open(input: SourceInput): Promise<LoadResult> {
    const id = ++this.requestId;
    this.result.set(null);
    await this.auth.completeRedirect().catch(() => null);
    const result = await loadSource(input, this.deps());
    if (id === this.requestId) this.result.set(result);
    if (result.state === 'login' && id === this.requestId) await this.auth.autoLogin();
    return result;
  }

  /**
   * Resolve the default branch of the shown source again. When it has a new commit, the
   * snapshot gets the new head, so that the button `Current version` shows the push
   * (spec 000007, 000120). The shown commit stays.
   */
  async refreshHead(): Promise<void> {
    const before = this.result();
    if (before?.state !== 'ok') return;
    const snapshot = before.snapshot;
    const client = this.deps().clientFor(snapshot.source);
    let commit: string;
    try {
      const info = await this.refs.info(client);
      commit = await this.refs.resolve(client, info.defaultBranch);
      if (this.result() !== before || commit === snapshot.head.commit) return;
      this.result.set({ state: 'ok', snapshot: { ...snapshot, head: { branch: info.defaultBranch, commit } } });
    } catch {
      return;
    }
  }

  /**
   * Resolve the default branch again every 60 seconds while the page is visible
   * (spec 000007). The result stops the timer.
   */
  startRefresh(every = REF_MAX_AGE_MS): () => void {
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void this.refreshHead();
    }, every);
    return () => clearInterval(timer);
  }

  /** The branches and the tags of a repository, for the ref picker (spec 000004). */
  async refNames(id: RepoId): Promise<{ branches: string[]; tags: string[] }> {
    const client = this.deps().clientFor(id);
    const [branches, tags] = await Promise.all([client.branches(), client.tags()]);
    return { branches, tags };
  }

  /** The repositories for the picker; empty without a login (spec 000003, 000008). */
  async pickerRepos(): Promise<PickerRepo[]> {
    if (this.auth.currentToken() === null) return [];
    return pickerRepos(this.auth.fetchFn, () => this.auth.currentToken());
  }

  /**
   * True when the commit has a spec file with the number, for the button `Current version`
   * (spec 000120). It reads only the tree of the commit, and only once.
   */
  async specExists(id: RepoId, commit: string, number: string): Promise<boolean> {
    return this.statuses.specExists(this.deps().clientFor(id), commit, number);
  }

  /** Forget the private data in memory and the ref resolutions, for example after a logout. */
  forget(): void {
    this.cache.clearMemory();
    this.refs.clear();
  }
}
