import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NoteComponent, type FilterDef, type ListGroup, type ListQuery, type ListRow, type LoadState } from '@stupa-makers/ui-kit';
import { ListDetailScreenComponent, ScreenListHeadDirective } from '@stupa-makers/ui-kit/screens';
import { issues } from './catalog';
import { CurrentVersionComponent } from './current.component';
import { DataService } from './data.service';
import { queryValue } from './explorer.component';
import { I18n } from './i18n';
import { SourceService } from './source.component';
import { sourceState } from './states';
import type { Finding } from './spezi/api';

/** The file and the line of a finding, as `spezi check` names them. */
export function findingPlace(f: Finding): string {
  return f.file === null ? '' : f.line === null ? f.file : `${f.file}:${f.line}`;
}

/** The path of a finding without the quotes of a path with a space. */
export function plainFile(file: string): string {
  return /^'.*'$/.test(file) ? file.slice(1, -1).replace(/\\(.)/g, '$1') : file;
}

/** The ID of an issue in the URL: its position in the list, from 000001 (spec 000009). */
export function issueId(index: number): string {
  return String(index + 1).padStart(6, '0');
}

/**
 * The page `Issues`: each error and each warning of `spezi check` at the source, the errors
 * first; an entry opens its detail. A note tells when the forge could not run
 * the check of the base branch (spec 000116).
 */
@Component({
  selector: 'app-issues',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ListDetailScreenComponent, ScreenListHeadDirective, CurrentVersionComponent, NoteComponent],
  template: `
    <app-list-detail-screen
      [head]="{ title: t('issues') }"
      [scope]="source.scope()"
      [search]="{ placeholder: t('searchIssues') }"
      [filters]="filters()"
      [filtersLabel]="t('filter')"
      [rows]="rows()"
      [none]="{ heading: t('pickIssue'), icon: 'alert' }"
      [config]="{ reset: true }"
      (scopeChange)="source.change('issues', $event)"
      (query)="onQuery($event)"
    >
      <ng-template screenListHead>
        <app-current-version />
        @if (data.snapshot()?.baseUnchecked) {
          <app-note icon="info">{{ t('baseUnchecked') }}</app-note>
        }
      </ng-template>
    </app-list-detail-screen>
  `,
})
export class IssuesComponent {
  readonly data = inject(DataService);
  readonly source = inject(SourceService);
  readonly t = inject(I18n).t;

  readonly q = signal('');
  readonly level = signal('');
  readonly filters = computed<readonly FilterDef[]>(() => [
    {
      key: 'level',
      label: this.t('level'),
      kind: 'single',
      value: null,
      options: [
        { value: '', label: this.t('all') },
        { value: 'error', label: this.t('errors') },
        { value: 'warning', label: this.t('warnings') },
      ],
    },
  ]);

  readonly rows = computed<LoadState<readonly ListGroup[]>>(() => {
    const before = sourceState<readonly ListGroup[]>(this.data, this.t);
    if (before) return before;
    const report = this.data.catalog()?.report;
    const q = this.q().trim().toLowerCase();
    const all = report ? issues(report) : [];
    const shown = all.filter(
      (f) =>
        (!this.level() || f.level === this.level()) &&
        (!q || `${findingPlace(f)} ${f.message} ${f.rule ?? ''}`.toLowerCase().includes(q)),
    );
    if (!shown.length) {
      return all.length
        ? { state: 'empty', heading: this.t('noIssueMatch'), icon: 'searchOff' }
        : { state: 'empty', heading: this.t('noIssues'), icon: 'circleok' };
    }
    const group = (level: 'error' | 'warning'): ListGroup | null => {
      const rows = shown.filter((f) => f.level === level).map((f) => this.row(f, issueId(all.indexOf(f))));
      return rows.length
        ? { key: level, label: this.t(level === 'error' ? 'errors' : 'warnings'), ...(level === 'error' ? { tone: 'warn' as const } : {}), rows }
        : null;
    };
    return {
      state: 'ready',
      data: [group('error'), group('warning')].filter((g): g is ListGroup => g !== null),
    };
  });

  private row(f: Finding, id: string): ListRow {
    return {
      id,
      title: f.message,
      meta: [findingPlace(f), ...(f.rule ? [`${this.t('checkRule')} ${f.rule}`] : [])].filter(Boolean),
      link: { commands: this.data.link('issues', id) },
    };
  }

  onQuery(q: ListQuery): void {
    this.q.set(q.search);
    this.level.set(queryValue(q, 'level'));
  }
}
