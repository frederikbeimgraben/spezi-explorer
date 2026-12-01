import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  SegmentedComponent,
  type ListGroup,
  type LoadState,
  type SegmentedOption,
} from '@stupa-makers/ui-kit';
import {
  ListDetailScreenComponent,
  ScreenBodyDirective,
  ScreenToolsDirective,
} from '@stupa-makers/ui-kit/screens';
import type { Structure } from './catalog';
import { CurrentVersionComponent } from './current.component';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { SourceService } from './source.component';
import { sourceState } from './states';
import { StructureDiagramComponent } from './structure-diagram.component';
import { groupStructures } from './structures';

/**
 * The page `Structures`: the structure specs at the source, and for one structure its Mermaid
 * diagram or its element list and the detail of one element, on the list/detail screen of the
 * kit with the UML view of the kit (spec 000095, 000096, 000097).
 */
@Component({
  selector: 'app-uml',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CurrentVersionComponent,
    ListDetailScreenComponent,
    ScreenBodyDirective,
    ScreenToolsDirective,
    SegmentedComponent,
    StructureDiagramComponent,
  ],
  template: `
    <app-current-version />
    <app-list-detail-screen
      [head]="{ title: title() }"
      [scope]="source.scope()"
      [rows]="rows()"
      [none]="{ heading: t('uml.pick'), icon: 'shapes' }"
      [config]="{ param: 'item', listWidth: 'fill' }"
      (scopeChange)="source.change('structures', $event)"
    >
      @if (current()) {
        <ng-template screenTools>
          <app-segmented
            [options]="modeOptions()"
            [ariaLabel]="t('uml.mode')"
            [value]="mode()"
            (valueChange)="mode.set($event === 'list' ? 'list' : 'diagram')"
          />
        </ng-template>
        @if (mode() === 'diagram') {
          <ng-template screenBody>
            @if (current(); as s) {
              <app-structure-diagram [structure]="s" [selected]="selected()" (pick)="pick($event)" />
            }
          </ng-template>
        }
      }
    </app-list-detail-screen>
  `,
})
export class UmlComponent {
  readonly data = inject(DataService);
  readonly source = inject(SourceService);
  private readonly router = inject(Router);
  readonly t = inject(I18n).t;

  /** The ID of the structure spec from the URL. */
  readonly id = input('');

  /** The element of the open detail; the detail sets it. */
  readonly selected = signal<string | null>(null);
  readonly mode = signal<'diagram' | 'list'>('diagram');
  readonly structures = computed(() => this.data.catalog()?.structures ?? []);
  readonly current = computed<Structure | null>(
    () => this.structures().find((s) => s.rule.id === this.id()) ?? null,
  );
  readonly title = computed(() => this.current()?.rule.title ?? this.t('uml'));
  /** The list: the structures, or the elements of one structure (spec 000095, 000097). */
  readonly rows = computed<LoadState<readonly ListGroup[]>>(() => {
    const before = sourceState<readonly ListGroup[]>(this.data, this.t);
    if (before) return before;
    const s = this.current();
    if (s) {
      return {
        state: 'ready',
        data: [
          {
            key: s.rule.id,
            label: this.t('elements'),
            rows: s.elements.map((e) => ({
              id: e.name,
              title: e.name,
              meta: [e.path, e.meaning].filter((x) => x && x !== '-'),
              link: { commands: this.data.link('structures', s.rule.id, e.name) },
            })),
          },
        ],
      };
    }
    const groups = groupStructures(this.structures());
    if (!groups.length) return { state: 'empty', heading: this.t('uml.none'), icon: 'shapes' };
    return {
      state: 'ready',
      data: groups.map((g) => ({
        key: g.key,
        label: g.label,
        rows: g.structures.map((x) => ({
          id: x.rule.id,
          title: x.rule.title,
          meta: [x.rule.id],
          link: { commands: this.data.link('structures', x.rule.id) },
        })),
      })),
    };
  });

  readonly modeOptions = computed<SegmentedOption[]>(() => [
    { value: 'diagram', label: this.t('uml.diagram') },
    { value: 'list', label: this.t('uml.list') },
  ]);
  /** A click on a box opens the element of the same name (spec 000098). */
  pick(name: string): void {
    const s = this.current();
    if (!s) return;
    void this.router.navigate(this.data.link('structures', s.rule.id, name));
  }
}
