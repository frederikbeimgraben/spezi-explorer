import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Action, ListRow, LoadState, ScreenHead } from '@stupa-makers/ui-kit';
import { DetailScreenComponent, RecordSectionComponent, ScreenBodyDirective } from '@stupa-makers/ui-kit/screens';
import { issues } from './catalog';
import { CURRENT_KEY, CurrentVersion } from './current.component';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { findingPlace, plainFile } from './issues.component';
import type { Finding } from './spezi/api';

type Issue = Finding & { readonly level: 'error' | 'warning' };

/**
 * The detail of one error or warning of the check: the level, the message, the file, the
 * line and the rule of the check, and the action `Open the line on the forge` (spec 000116).
 */
@Component({
  selector: 'app-issue-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DetailScreenComponent, RecordSectionComponent, ScreenBodyDirective],
  template: `
    <app-detail-screen [head]="head()" [state]="state()" [actions]="actions()" (action)="onAction($event.key)">
      <ng-template screenBody>
        <app-record-section [heading]="t('message')" [level]="2" [rows]="message()" />
        <app-record-section [heading]="t('file')" [level]="2" [rows]="file()" />
        @if (issue()?.rule; as rule) {
          <app-record-section [heading]="t('checkRule')" [level]="2" [rows]="ruleRows()" />
        }
      </ng-template>
    </app-detail-screen>
  `,
})
export class IssueDetailComponent {
  readonly data = inject(DataService);
  private readonly current = inject(CurrentVersion);
  readonly t = inject(I18n).t;

  /** The position of the issue from the URL, from 000001 (spec 000009). */
  readonly id = input('');

  readonly issue = computed<Issue | null>(() => {
    const report = this.data.catalog()?.report;
    return (report ? issues(report)[Number(this.id()) - 1] : undefined) ?? null;
  });
  readonly state = computed<LoadState<Issue>>(() => {
    const i = this.issue();
    if (i) return { state: 'ready', data: i };
    if (!this.data.catalog()) return { state: 'loading' };
    return { state: 'empty', heading: this.t('issueMissing'), icon: 'alert' };
  });
  readonly head = computed<ScreenHead>(() => {
    const i = this.issue();
    return i
      ? {
          title: findingPlace(i) || this.t('issue'),
          status: { label: this.t(i.level === 'error' ? 'error' : 'warning'), kind: i.level === 'error' ? 'error' : 'warn' },
        }
      : { title: '' };
  });
  readonly actions = computed<readonly Action[]>(() => [
    ...(this.issue()?.file ? [{ key: 'open', label: this.t('openLine'), icon: 'ext' as const, priority: 'head' as const }] : []),
    ...this.current.actions(),
  ]);
  readonly message = computed<LoadState<readonly ListRow[]>>(() => {
    const i = this.issue();
    return i ? { state: 'ready', data: [{ id: 'message', title: i.message }] } : { state: 'loading' };
  });
  readonly file = computed<LoadState<readonly ListRow[]>>(() => {
    const i = this.issue();
    if (!i) return { state: 'loading' };
    if (i.file === null) return { state: 'empty', heading: this.t('noFile'), icon: 'file' };
    return {
      state: 'ready',
      data: [
        {
          id: i.file,
          title: plainFile(i.file),
          code: 'title',
          meta: i.line === null ? [] : [this.t('line', { n: i.line })],
          href: this.data.blob(plainFile(i.file), i.line),
        },
      ],
    };
  });
  readonly ruleRows = computed<LoadState<readonly ListRow[]>>(() => {
    const rule = this.issue()?.rule;
    if (!rule) return { state: 'loading' };
    const byId = this.data.catalog()?.byId;
    const own = byId?.get(`github.com/frederikbeimgraben/spezi:${rule}`) ?? byId?.get(rule);
    return {
      state: 'ready',
      data: [
        {
          id: rule,
          title: own?.title ?? rule,
          meta: [rule],
          ...(own ? { link: { commands: this.data.specLink(own.id) } } : {}),
        },
      ],
    };
  });

  onAction(key: string): void {
    const i = this.issue();
    if (key === 'open' && i?.file) window.open(this.data.blob(plainFile(i.file), i.line), '_blank', 'noopener');
    if (key === CURRENT_KEY) this.current.open();
  }
}
