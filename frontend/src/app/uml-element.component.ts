import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import type { Action, ListRow, LoadState, ScreenHead } from '@stupa-makers/ui-kit';
import {
  DetailScreenComponent,
  RecordSectionComponent,
  ScreenBodyDirective,
} from '@stupa-makers/ui-kit/screens';
import { CURRENT_KEY, CurrentVersion } from './current.component';
import { DataService } from './data.service';
import { I18n } from './i18n';
import type { Element } from './catalog';
import { rulesForPath } from './structures';

/**
 * The detail of one element: its name, its meaning, its path and the specs that implement the
 * path (spec 000098).
 */
@Component({
  selector: 'app-uml-element',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DetailScreenComponent, RecordSectionComponent, ScreenBodyDirective],
  template: `
    <app-detail-screen
      [head]="head()"
      [state]="state()"
      [actions]="actions()"
      (action)="onAction($event.key)"
    >
      <ng-template screenBody>
        <app-record-section [heading]="t('meaning')" [level]="3" [rows]="meaning()" />
        @if (element()?.path !== '-') {
          <app-record-section [heading]="t('file')" [level]="3" [rows]="fileRows()" />
          <app-record-section [heading]="t('specs')" [level]="3" [rows]="specs()" />
        }
      </ng-template>
    </app-detail-screen>
  `,
})
export class UmlElementComponent {
  readonly data = inject(DataService);
  private readonly current = inject(CurrentVersion);
  readonly t = inject(I18n).t;
  /** The ID of the structure spec and the element name from the URL. */
  readonly id = input('');
  readonly item = input('');
  readonly structure = computed(
    () => this.data.catalog()?.structures.find((s) => s.rule.id === this.id()) ?? null,
  );

  readonly element = computed(
    () => this.structure()?.elements.find((e) => e.name === this.item()) ?? null,
  );
  readonly state = computed<LoadState<Element>>(() => {
    const el = this.element();
    if (el) return { state: 'ready', data: el };
    if (!this.data.catalog()) return { state: 'loading' };
    return { state: 'empty', heading: this.t('uml.missing'), icon: 'shapes' };
  });
  readonly head = computed<ScreenHead>(() => {
    const el = this.element();
    return el
      ? { title: el.name, meta: [{ label: this.structure()?.rule.title ?? '' }], back: { commands: this.data.link('structures', this.id()) } }
      : { title: '' };
  });
  readonly actions = computed<readonly Action[]>(() => [
    ...(this.element()?.path === '-' ? [] : [{ key: 'open', label: this.t('openFile'), icon: 'ext' as const, priority: 'head' as const }]),
    ...this.current.actions(),
  ]);
  readonly meaning = computed<LoadState<readonly ListRow[]>>(() => {
    const el = this.element();
    return el ? { state: 'ready', data: [{ id: 'meaning', title: el.meaning }] } : { state: 'loading' };
  });
  readonly specs = computed<LoadState<readonly ListRow[]>>(() => {
    const el = this.element();
    const found = el ? rulesForPath(this.data.catalog()?.rules ?? [], el.path) : [];
    return found.length
      ? {
          state: 'ready',
          data: found.map((s) => ({
            id: s.id,
            title: s.title,
            meta: [s.id],
            link: { commands: this.data.specLink(s.id) },
          })),
        }
      : { state: 'empty', heading: this.t('uml.noSpecs'), icon: 'circleok' };
  });
  readonly fileRows = computed<LoadState<readonly ListRow[]>>(() => {
    const el = this.element();
    return el
      ? {
          state: 'ready',
          data: [{ id: el.path, title: el.path, code: 'title', href: this.data.blob(el.path) }],
        }
      : { state: 'loading' };
  });

  onAction(key: string): void {
    const el = this.element();
    if (key === 'open' && el) window.open(this.data.blob(el.path), '_blank', 'noopener');
    if (key === CURRENT_KEY) this.current.open();
  }
}
