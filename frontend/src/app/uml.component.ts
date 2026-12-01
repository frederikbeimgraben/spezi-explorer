import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { ListGroup, LoadState } from '@stupa-makers/ui-kit';
import { ListDetailScreenComponent, ScreenListHeadDirective } from '@stupa-makers/ui-kit/screens';
import { CurrentVersionComponent } from './current.component';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { SourceService } from './source.component';
import { sourceState } from './states';
import { groupStructures } from './structures';

/**
 * The page `Structures`: the list of the structure specs at the source, and in the right
 * column the detail of one structure or of one of its elements (spec 000037, 000095).
 */
@Component({
  selector: 'app-uml',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrentVersionComponent, ListDetailScreenComponent, ScreenListHeadDirective],
  template: `
    <app-list-detail-screen
      [head]="{ title: t('uml') }"
      [scope]="source.scope()"
      [rows]="rows()"
      [none]="{ heading: t('uml.pickStructure'), icon: 'shapes' }"
      (scopeChange)="source.change('structures', $event)"
    >
      <ng-template screenListHead>
        <app-current-version />
      </ng-template>
    </app-list-detail-screen>
  `,
})
export class UmlComponent {
  readonly data = inject(DataService);
  readonly source = inject(SourceService);
  readonly t = inject(I18n).t;

  /** The structures, grouped by area and topic (spec 000095). */
  readonly rows = computed<LoadState<readonly ListGroup[]>>(() => {
    const before = sourceState<readonly ListGroup[]>(this.data, this.t);
    if (before) return before;
    const groups = groupStructures(this.data.catalog()?.structures ?? []);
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
          code: 'meta',
          link: { commands: this.data.link('structures', x.rule.id) },
        })),
      })),
    };
  });
}
