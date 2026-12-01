import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { FilterDef, ListGroup, ListQuery, LoadState } from '@stupa-makers/ui-kit';
import { ListDetailScreenComponent } from '@stupa-makers/ui-kit/screens';
import { CurrentVersionComponent } from './current.component';
import { DataService } from './data.service';
import { queryValue } from './explorer.component';
import { I18n } from './i18n';
import { filterRefs, refItem } from './model';
import { sourceState } from './states';
import { SourceService } from './source.component';

/**
 * The page `References`: every reference in the code at the source, the ones without a spec
 * first, on the list/detail screen of the kit (spec 000019, 000021, 000037, 000072).
 */
@Component({
  selector: 'app-refs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ListDetailScreenComponent, CurrentVersionComponent],
  template: `
    <app-current-version />
    <app-list-detail-screen
      [head]="{ title: t('refs') }"
      [scope]="source.scope()"
      [search]="{ placeholder: t('searchRefs') }"
      [filters]="filters()"
      [filtersLabel]="t('filter')"
      [rows]="rows()"
      [none]="{ heading: t('pickRef'), icon: 'link' }"
      [config]="{ param: 'item', reset: true }"
      (scopeChange)="source.change('references', $event)"
      (query)="onQuery($event)"
    />
  `,
})
export class RefsComponent {
  readonly data = inject(DataService);
  readonly source = inject(SourceService);
  readonly t = inject(I18n).t;

  readonly q = signal('');
  readonly spec = signal('');
  readonly filters = computed<readonly FilterDef[]>(() => [
    {
      key: 'spec',
      label: this.t('spec'),
      kind: 'single',
      value: null,
      options: [
        { value: '', label: this.t('all') },
        { value: 'ok', label: this.t('withSpec') },
        { value: 'none', label: this.t('withoutSpec') },
      ],
    },
  ]);
  readonly filtered = computed(() => !!(this.q() || this.spec()));
  readonly rows = computed<LoadState<readonly ListGroup[]>>(() => {
    const before = sourceState<readonly ListGroup[]>(this.data, this.t);
    if (before) return before;
    const rows = filterRefs(this.data.catalog()?.codeRefs ?? [], { q: this.q(), spec: this.spec() });
    const groups = [false, true]
      .map((ok) => ({ ok, rows: rows.filter((x) => x.target.ok === ok) }))
      .filter((g) => g.rows.length);
    if (!groups.length) {
      return this.filtered()
        ? { state: 'empty', heading: this.t('noRefMatch'), icon: 'searchOff' }
        : { state: 'empty', heading: this.t('noRefs'), icon: 'link' };
    }
    return {
      state: 'ready',
      data: groups.map((g) => ({
        key: g.ok ? 'ok' : 'none',
        label: this.t(g.ok ? 'withSpec' : 'withoutSpec'),
        tone: g.ok ? 'accent' : 'warn',
        rows: g.rows.map((x) => ({
          id: refItem(x),
          title: x.ref,
          meta: [`${x.path}:${x.line}`],
          code: 'title',
          link: { commands: this.data.link('references', x.ref, refItem(x)) },
        })),
      })),
    };
  });

  onQuery(q: ListQuery): void {
    this.q.set(q.search);
    this.spec.set(queryValue(q, 'spec'));
  }
}
