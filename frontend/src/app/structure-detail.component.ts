import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  SegmentedComponent,
  type Action,
  type ListRow,
  type LoadState,
  type ScreenHead,
  type SegmentedOption,
} from '@stupa-makers/ui-kit';
import { DetailScreenComponent, RecordSectionComponent, ScreenBodyDirective } from '@stupa-makers/ui-kit/screens';
import type { Structure } from './catalog';
import { CURRENT_KEY, CurrentVersion } from './current.component';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { StructureDiagramComponent } from './structure-diagram.component';

/**
 * The detail of one structure in the right column of the page `Structures`: its title, the
 * segments `Diagram` and `List`, the diagram over the full width of the detail, and the list
 * of its elements (spec 000095, 000096, 000097). An element opens its detail (spec 000098).
 */
@Component({
  selector: 'app-structure-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DetailScreenComponent, RecordSectionComponent, ScreenBodyDirective, SegmentedComponent, StructureDiagramComponent],
  template: `
    <app-detail-screen [head]="head()" [state]="state()" [actions]="actions()" (action)="onAction($event.key)">
      <ng-template screenBody>
        @if (structure(); as s) {
          <app-segmented
            [options]="modeOptions()"
            [ariaLabel]="t('uml.mode')"
            [value]="mode()"
            (valueChange)="mode.set($event === 'list' ? 'list' : 'diagram')"
          />
          @if (mode() === 'diagram') {
            <app-structure-diagram [structure]="s" (pick)="pick($event)" />
          } @else {
            <app-record-section [heading]="t('elements')" [level]="2" [rows]="elements()" />
          }
        }
      </ng-template>
    </app-detail-screen>
  `,
})
export class StructureDetailComponent {
  readonly data = inject(DataService);
  private readonly current = inject(CurrentVersion);
  private readonly router = inject(Router);
  readonly t = inject(I18n).t;

  /** The ID of the structure spec from the URL. */
  readonly id = input('');
  readonly mode = signal<'diagram' | 'list'>('diagram');

  readonly structure = computed<Structure | null>(
    () => this.data.catalog()?.structures.find((s) => s.rule.id === this.id()) ?? null,
  );
  readonly state = computed<LoadState<Structure>>(() => {
    const s = this.structure();
    if (s) return { state: 'ready', data: s };
    if (!this.data.catalog()) return { state: 'loading' };
    return { state: 'empty', heading: this.t('uml.missingStructure'), icon: 'shapes' };
  });
  readonly head = computed<ScreenHead>(() => {
    const s = this.structure();
    return s ? { title: s.rule.title, meta: [{ label: s.rule.id }] } : { title: '' };
  });
  readonly actions = computed<readonly Action[]>(() => [
    { key: 'spec', label: this.t('openSpec'), icon: 'document', priority: 'head' },
    ...this.current.actions(),
  ]);
  readonly modeOptions = computed<SegmentedOption[]>(() => [
    { value: 'diagram', label: this.t('uml.diagram') },
    { value: 'list', label: this.t('uml.list') },
  ]);
  /** The list of the elements with path and meaning (spec 000097). */
  readonly elements = computed<LoadState<readonly ListRow[]>>(() => {
    const s = this.structure();
    if (!s) return { state: 'loading' };
    return {
      state: 'ready',
      data: s.elements.map((e) => ({
        id: e.name,
        title: e.name,
        meta: [e.path, e.meaning].filter((x) => x && x !== '-'),
        link: { commands: this.data.link('structures', s.rule.id, e.name) },
      })),
    };
  });

  /** A click on a box opens the element of the same name (spec 000098). */
  pick(name: string): void {
    void this.router.navigate(this.data.link('structures', this.id(), name));
  }

  onAction(key: string): void {
    if (key === 'spec') void this.router.navigate(this.data.specLink(this.id()));
    if (key === CURRENT_KEY) this.current.open();
  }
}
