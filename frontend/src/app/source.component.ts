import {
  ChangeDetectionStrategy,
  Component,
  Injectable,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { SelectSheetComponent, type SelectSheetOption } from '@stupa-makers/ui-kit';
import type { ScreenScope } from '@stupa-makers/ui-kit/screens';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { placeFromInput, placeLink, type Page } from './place';
import { isSha, repoKey } from './source/forge';
import type { PickerRepo } from './source/repos';
import { SourceService as Loader } from './source/source.service';
import { AuthService } from './source/auth.service';

/** The value of the ref chip that opens the sheet. */
export const OTHER = '\u0000other';

/** The branches and the tags of the repository that the page shows. */
interface RepoRefs {
  readonly key: string;
  readonly defaultBranch: string;
  readonly branches: readonly string[];
  readonly tags: readonly string[];
}

/**
 * The source of a page: the chips `Repo` and `Ref` of the list screen and the sheet for any
 * branch, tag or commit SHA (spec 000003, 000004, 000006).
 */
@Injectable({ providedIn: 'root' })
export class SourceService {
  private readonly data = inject(DataService);
  private readonly router = inject(Router);
  private readonly loader = inject(Loader);
  private readonly auth = inject(AuthService);
  private readonly t = inject(I18n).t;

  /** The sheet "Choose ref" is open, for this page. */
  readonly sheet = signal<Page | null>(null);
  /** The refs of the last repository that loaded them. */
  private readonly loadedRefs = signal<RepoRefs | null>(null);
  /** The refs of the current repository, loaded once per repository; null while they load. */
  readonly repoRefs = computed<RepoRefs | null>(() => {
    const p = this.data.place();
    const refs = this.loadedRefs();
    return p && refs?.key === repoKey(p) ? refs : null;
  });
  /** The repositories of the picker after the login (spec 000003). */
  readonly picker = signal<readonly PickerRepo[]>([]);

  private readonly repoName = computed(() => {
    const p = this.data.place();
    return p ? `${p.host}/${p.owner}/${p.repo}` : '';
  });

  constructor() {
    effect(() => {
      const p = this.data.place();
      const snap = this.data.snapshot();
      if (!p || !snap) return;
      const key = repoKey(p);
      if (repoKey(snap.source) !== key || untracked(this.loadedRefs)?.key === key) return;
      const head = snap.head;
      void this.loader.refNames(p).then(
        (r) => {
          const now = this.data.place();
          if (now && repoKey(now) === key) this.loadedRefs.set({ key, defaultBranch: head.branch, ...r });
        },
        () => undefined,
      );
    });
    effect(() => {
      if (this.auth.token() === null) this.picker.set([]);
      else void this.loader.pickerRepos().then((r) => this.picker.set(r), () => this.picker.set([]));
    });
  }

  private readonly repoOptions = computed(() => {
    const current = this.repoName();
    const repos = this.picker().map((r) => `github.com/${r.fullName}`);
    const list = !current || repos.includes(current) ? repos : [current, ...repos];
    return list.map((r) => ({ value: r, label: r }));
  });
  private readonly refOptions = computed(() => {
    const refs = this.repoRefs();
    const list = [refs?.defaultBranch ?? '', this.refValue(), ...(refs?.tags.slice(0, 4) ?? [])];
    const unique = [...new Set(list.filter(Boolean))];
    return [
      ...unique.map((r) => ({ value: r, label: isSha(r) ? r.slice(0, 7) : r })),
      { value: OTHER, label: this.t('otherRef') },
    ];
  });
  /** The chosen version: the name of the ref, or the commit SHA (spec 000006). */
  private readonly refValue = computed(() => {
    const ref = this.data.place()?.ref ?? '';
    return ref && !isSha(ref) ? ref : this.data.sha() || ref;
  });
  /** The first 7 characters of the commit (spec 000006). */
  readonly refText = computed(() => this.data.sha().slice(0, 7) || (this.data.place()?.ref ?? ''));
  /** The scope of the list screen: the chips `Repo` and `Ref`. */
  readonly scope = computed<ScreenScope>(() => ({
    label: this.t('source'),
    chips: [
      {
        key: 'repo',
        label: this.t('repo'),
        icon: 'package',
        options: this.repoOptions(),
        value: this.repoName(),
      },
      {
        key: 'ref',
        label: this.t('ref'),
        icon: 'flow',
        options: this.refOptions(),
        value: this.refValue(),
        text: this.refText(),
      },
    ],
  }));

  /** A chip of the scope got a new value. */
  change(page: Page, e: { readonly key: string; readonly value: string }): void {
    if (e.key === 'repo') this.openRepo(page, e.value);
    else if (e.value === OTHER) this.sheet.set(page);
    else this.go(page, e.value);
  }

  private openRepo(page: Page, repo: string): void {
    const place = placeFromInput(repo);
    if (place && repo !== this.repoName()) void this.router.navigate(placeLink({ ...place, page }));
  }

  /** Open a ref of the current repository on a page. */
  go(page: Page, ref: string): void {
    this.sheet.set(null);
    const p = this.data.place();
    if (p) void this.router.navigate(placeLink({ ...p, ref, page, id: null, item: null }));
  }
}

/**
 * The sheet "Stand wählen": the branches and tags of the repository, and a commit SHA that the
 * search names. (spec 000004), (spec 000005)
 */
@Component({
  selector: 'app-source-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SelectSheetComponent],
  template: `
    <app-select-sheet
      [open]="source.sheet() !== null"
      (openChange)="$event || source.sheet.set(null)"
      [heading]="t('chooseRef')"
      [options]="options()"
      [value]="data.place()?.ref ?? ''"
      [search]="{ placeholder: t('searchRef') }"
      [(query)]="query"
      [listLabel]="t('refList')"
      [emptyHeading]="t('noRefFound')"
      [submitLabel]="t('open')"
      (picked)="pick($event)"
    />
  `,
})
export class SourceSheetComponent {
  readonly data = inject(DataService);
  readonly source = inject(SourceService);
  readonly t = inject(I18n).t;
  readonly query = signal('');

  /**
   * The branches (the default branch first) and the tags that match the search, at most 100,
   * and the commit when the search is a SHA of 7 to 40 hex characters.
   */
  readonly options = computed<readonly SelectSheetOption[] | null>(() => {
    const refs = this.source.repoRefs();
    if (!refs) return null;
    const q = this.query().trim().toLowerCase();
    const branches = [refs.defaultBranch, ...refs.branches.filter((b) => b !== refs.defaultBranch)];
    const rows: SelectSheetOption[] = [
      ...branches.map((b) => ({ value: b, label: b, sub: this.t('branch') })),
      ...refs.tags.map((x) => ({ value: x, label: x, sub: this.t('tag') })),
    ].filter((o) => o.label.toLowerCase().includes(q));
    const sha = isSha(q) ? [{ value: q, label: q, sub: this.t('commit') }] : [];
    return [...sha, ...rows].slice(0, 100);
  });

  pick(value: string | readonly string[]): void {
    const page = this.source.sheet() ?? 'specs';
    this.query.set('');
    this.source.go(page, String(value));
  }
}
