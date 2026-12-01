import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { FilterDef, ListGroup, ListQuery, LoadState, StatusKind } from '@stupa-makers/ui-kit';
import { ListDetailScreenComponent, ScreenListHeadDirective } from '@stupa-makers/ui-kit/screens';
import { shownStatus, type Rule } from './catalog';
import { CurrentVersionComponent } from './current.component';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { KINDS, ORIGINS, STATUSES, filterSpecs, groupSpecs } from './model';
import { SourceService } from './source.component';
import { sourceState } from './states';

export const STATUS_KIND: Record<string, StatusKind> = {
  draft: 'warn',
  approved: 'accent',
  replaced: 'muted',
  removed: 'muted',
  error: 'error',
};

/** The value of one filter of a list query, or the empty string. */
export function queryValue(q: ListQuery, key: string): string {
  const v = q.filters[key];
  return typeof v === 'string' ? v : '';
}

/**
 * The page `Specs`: every rule at the source and the detail of one, on the list/detail screen
 * of the kit (spec 000010, 000011, 000012, 000013, 000037, 000100, 000115).
 */
@Component({
  selector: 'app-explorer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ListDetailScreenComponent, ScreenListHeadDirective, CurrentVersionComponent],
  template: `
    <app-list-detail-screen
      [head]="{ title: t('specs') }"
      [scope]="source.scope()"
      [search]="{ placeholder: t('searchSpecs') }"
      [filters]="filters()"
      [filtersLabel]="t('filter')"
      [rows]="rows()"
      [none]="{ heading: t('pickSpec'), icon: 'document' }"
      [config]="{ reset: true }"
      (scopeChange)="source.change('specs', $event)"
      (query)="onQuery($event)"
    >
      <ng-template screenListHead>
        <app-current-version />
      </ng-template>
    </app-list-detail-screen>
  `,
})
export class ExplorerComponent {
  readonly data = inject(DataService);
  readonly source = inject(SourceService);
  readonly t = inject(I18n).t;

  readonly q = signal('');
  readonly status = signal('');
  readonly kind = signal('');
  readonly origin = signal('');

  private options(values: readonly string[], prefix: string): { value: string; label: string }[] {
    return [{ value: '', label: this.t('all') }, ...values.map((v) => ({ value: v, label: this.t(prefix + v) }))];
  }

  readonly filters = computed<readonly FilterDef[]>(() => [
    { key: 'status', label: this.t('status'), kind: 'single', value: null, options: this.options(STATUSES, 'status.') },
    { key: 'kind', label: this.t('kind'), kind: 'single', value: null, options: this.options(KINDS, 'kind.') },
    { key: 'origin', label: this.t('origin'), kind: 'single', value: null, options: this.options(ORIGINS, '') },
  ]);
  readonly filtered = computed(() => !!(this.q() || this.status() || this.kind() || this.origin()));
  readonly groups = computed(() =>
    groupSpecs(
      filterSpecs(this.data.catalog()?.rules ?? [], {
        q: this.q(),
        status: this.status(),
        kind: this.kind(),
        origin: this.origin(),
      }),
    ),
  );
  readonly rows = computed<LoadState<readonly ListGroup[]>>(() => {
    const before = sourceState<readonly ListGroup[]>(this.data, this.t);
    if (before) return before;
    const groups = this.groups();
    if (!groups.length) {
      return this.filtered()
        ? { state: 'empty', heading: this.t('noSpecMatch'), icon: 'searchOff' }
        : { state: 'empty', heading: this.t('noSpecs'), icon: 'document' };
    }
    return {
      state: 'ready',
      data: groups.map((g) => ({
        key: g.key,
        label: [g.repo, this.t('kind.' + g.kind), g.topic].filter(Boolean).join(' · '),
        rows: g.rules.map((r) => this.row(r)),
      })),
    };
  });

  private row(r: Rule): ListGroup['rows'][number] {
    const status = shownStatus(r);
    return {
      id: r.id,
      title: r.title,
      meta: [r.id],
      code: 'meta',
      link: { commands: this.data.specLink(r.id) },
      ...(status === 'approved'
        ? {}
        : { status: { label: this.t(`status.${status || 'error'}`), kind: STATUS_KIND[status] ?? 'error' } }),
    };
  }

  onQuery(q: ListQuery): void {
    this.q.set(q.search);
    this.status.set(queryValue(q, 'status'));
    this.kind.set(queryValue(q, 'kind'));
    this.origin.set(queryValue(q, 'origin'));
  }
}
