import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  SectionComponent,
  type Action,
  type ListRow,
  type LoadState,
  type ScreenHead,
} from '@stupa-makers/ui-kit';
import { MarkdownViewComponent } from '@stupa-makers/ui-kit/markdown-view';
import {
  DetailScreenComponent,
  RecordSectionComponent,
  ScreenBodyDirective,
} from '@stupa-makers/ui-kit/screens';
import { DataService } from './data.service';
import { I18n } from './i18n';
import type { CodeRef } from './catalog';
import { codeExcerpt, refOfItem } from './model';

/**
 * The detail of one reference: the lines around it, its spec and its file (spec 000020,
 * 000021, 000071, 000105).
 */
@Component({
  selector: 'app-ref-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DetailScreenComponent,
    MarkdownViewComponent,
    RecordSectionComponent,
    ScreenBodyDirective,
    SectionComponent,
  ],
  template: `
    <app-detail-screen
      [head]="head()"
      [state]="state()"
      [actions]="actions()"
      (action)="onAction($event.key)"
    >
      <ng-template screenBody>
        <app-section [heading]="t('codePlace')">
          <app-markdown-view [src]="code()" [imageSrc]="null" [mailto]="false" />
        </app-section>
        @if (specRows(); as rows) {
          <app-record-section [heading]="t('spec')" [level]="3" [rows]="rows" />
        }
        <app-record-section [heading]="t('file')" [level]="3" [rows]="fileRows()" />
      </ng-template>
    </app-detail-screen>
  `,
})
export class RefDetailComponent {
  readonly data = inject(DataService);
  readonly t = inject(I18n).t;
  /** The reference and its `<file>/<line>` from the URL (spec 000009). */
  readonly id = input('');
  readonly item = input('');
  readonly ref = computed(() => refOfItem(this.data.catalog()?.codeRefs ?? [], this.id(), this.item()));
  readonly spec = computed(() => {
    const id = this.ref()?.target.id;
    return id ? (this.data.byId().get(id) ?? null) : null;
  });
  readonly code = computed(() => {
    const r = this.ref();
    return r ? codeExcerpt(r) : '';
  });

  readonly state = computed<LoadState<CodeRef>>(() => {
    const r = this.ref();
    if (r) return { state: 'ready', data: r };
    if (!this.data.catalog()) return { state: 'loading' };
    return { state: 'empty', heading: this.t('refMissing'), icon: 'link' };
  });

  readonly head = computed<ScreenHead>(() => {
    const r = this.ref();
    if (!r) return { title: '' };
    return {
      title: r.ref,
      status: r.target.ok
        ? { label: this.t('withSpec'), kind: 'accent' }
        : { label: this.t('withoutSpec'), kind: 'error' },
      meta: [{ label: this.t('line', { n: r.line }) }],
    };
  });

  readonly actions = computed<readonly Action[]>(() => [
    { key: 'open', label: this.t('openLine'), icon: 'ext', priority: 'head' },
  ]);

  /** The spec of the reference, here or in another repository. */
  readonly specRows = computed<LoadState<readonly ListRow[]> | null>(() => {
    const r = this.ref();
    const s = this.spec();
    if (s) {
      return {
        state: 'ready',
        data: [{ id: s.id, title: s.title, meta: [s.id], link: { commands: this.data.specLink(s.id) } }],
      };
    }
    const link = r && r.target.id === null ? this.data.targetLink(r.target) : null;
    if (r && link) {
      return { state: 'ready', data: [{ id: r.ref, title: r.ref, code: 'title', link: { commands: link } }] };
    }
    return null;
  });

  /** (spec 000020): the file at the line, on GitHub. */
  readonly fileRows = computed<LoadState<readonly ListRow[]>>(() => {
    const r = this.ref();
    return r
      ? {
          state: 'ready',
          data: [{ id: r.path, title: r.path, code: 'title', href: this.data.blob(r.path, r.line) }],
        }
      : { state: 'loading' };
  });

  onAction(key: string): void {
    const r = this.ref();
    if (key === 'open' && r) window.open(this.data.blob(r.path, r.line), '_blank', 'noopener');
  }
}
