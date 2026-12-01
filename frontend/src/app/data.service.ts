import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { buildCatalog, type Catalog, type Target } from './catalog';
import { blobUrl } from './model';
import { parsePlace, type Page, type Place } from './place';
import { placeLink } from './place';
import type { LoadResult } from './source/loader';
import { SourceService } from './source/source.service';
import { runCheck } from './spezi/check';

/** The key of a repository and a ref: one load. */
function loadKey(p: Place): string {
  return `${p.host}/${p.owner}/${p.repo}@${p.ref ?? ''}`;
}

/**
 * The source that the pages show: the place of the URL, the snapshot of its commit and the
 * catalog that the port of spezi builds from it (spec 000004, 000006, 000009, 000118).
 */
@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly source = inject(SourceService);
  private readonly router = inject(Router);
  private key = '';

  /** The place of the URL. */
  readonly place = signal<Place | null>(null);
  /** The result of the last load, or null while it runs. */
  readonly result = this.source.result;
  readonly snapshot = computed(() => {
    const r = this.result();
    return r?.state === 'ok' ? r.snapshot : null;
  });
  /** The rules, the references, the structures and the issues of the commit. */
  readonly catalog = computed<Catalog | null>(() => {
    const s = this.snapshot();
    return s ? buildCatalog(s.source, s.commit, s.files, runCheck(s.files, s.git)) : null;
  });
  /** The state of a failed load, or null (spec 000108, 000110). */
  readonly failure = computed<Exclude<LoadResult, { state: 'ok' }> | null>(() => {
    const r = this.result();
    return r === null || r.state === 'ok' ? null : r;
  });
  /** The full commit SHA that the page shows (spec 000006). */
  readonly sha = computed(() => this.snapshot()?.commit ?? '');
  readonly byId = computed(() => this.catalog()?.byId ?? new Map());

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const place = parsePlace(e.urlAfterRedirects);
      if (place === null) this.place.set(null);
      else this.select(place);
    });
  }

  /**
   * Show a place. A new repository or ref loads the source; when it is loaded, the URL gets the
   * full commit SHA (spec 000009).
   */
  select(place: Place): void {
    this.place.set(place);
    const key = loadKey(place);
    if (key === this.key) return;
    this.key = key;
    void this.load(place);
  }

  /** Load the current source again, for example after a failed load. */
  reload(): void {
    const p = this.place();
    if (p) void this.load(p);
  }

  private async load(place: Place): Promise<void> {
    const result = await this.source.open({
      host: place.host,
      owner: place.owner,
      repo: place.repo,
      ref: place.ref ?? '',
    });
    const now = this.place();
    if (result.state !== 'ok' || now === null || loadKey(now) !== loadKey(place)) return;
    const commit = result.snapshot.commit;
    if (now.ref === commit) return;
    const fixed = { ...now, ref: commit };
    this.key = loadKey(fixed);
    void this.router.navigate(placeLink(fixed), { replaceUrl: true });
  }

  /** The place of the source at its commit, on a page. */
  at(page: Page, id: string | null = null, item: string | null = null): Place | null {
    const p = this.place();
    const sha = this.sha();
    return p ? { host: p.host, owner: p.owner, repo: p.repo, ref: sha || p.ref, page, id, item } : null;
  }

  /** The router commands of a page of the source. */
  link(page: Page, id: string | null = null, item: string | null = null): string[] {
    const p = this.at(page, id, item);
    return p ? placeLink(p) : ['/'];
  }

  /** The router commands of a rule of the source (spec 000009). */
  specLink(id: string): string[] {
    return this.link('specs', id);
  }

  /** The router commands of a target of a reference, in this or a different repository (spec 000105). */
  targetLink(target: Target): string[] | null {
    return target.place === null ? null : placeLink(target.place);
  }

  /** The link to a file or a line on the forge at the commit of the source. */
  blob(path: string, line?: number | null): string {
    const s = this.snapshot();
    return s ? blobUrl(s.source, s.commit, path, line) : '';
  }
}
