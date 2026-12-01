import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ButtonComponent,
  ButtonGroupComponent,
  EmptyStateComponent,
  FilterSelectComponent,
  IconComponent,
  MEDIA,
  SearchPillComponent,
  SheetBodyDirective,
  SideSheetComponent,
  mediaQuery,
  type IconName,
} from '@stupa-makers/ui-kit';
import { GraphCanvasViewComponent, type CanvasNode, type GraphKind } from '@stupa-makers/ui-kit/views/graph';
import { CurrentVersionComponent } from './current.component';
import { DataService } from './data.service';
import { KIND_COLOR, KIND_ICON, filterGraph, neighbours, specGraph, type SpecNode } from './graph';
import { I18n } from './i18n';
import { KINDS, ORIGINS, STATUSES } from './model';
import { placeLink } from './place';
import { SourceService } from './source.component';
import { sourceState } from './states';

/** A node as the drawing and the panel show it. */
interface GraphRow {
  readonly node: SpecNode;
  readonly color: GraphKind;
  readonly icon: IconName;
  /** The kind and the status, or the repository of a rule of a different repository. */
  readonly facts: string;
  /** Where `Open` goes, or null. */
  readonly link: string[] | null;
}

/**
 * The page `Graph` (spec 000127): the rules at the source as nodes and the links between them
 * as lines, on the graph view of the ui-kit, with the layout of the graph page of
 * STUPA-Workflow. The drawing fills the page, and the search and the filters float over it. A
 * press on a node shows its panel, on a phone a sheet at the bottom.
 */
@Component({
  selector: 'app-graph',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    ButtonGroupComponent,
    CurrentVersionComponent,
    EmptyStateComponent,
    FilterSelectComponent,
    GraphCanvasViewComponent,
    IconComponent,
    RouterLink,
    SearchPillComponent,
    SheetBodyDirective,
    SideSheetComponent,
  ],
  template: `
    <app-current-version />
    <div class="gr">
      <section class="gr__pane" aria-labelledby="gr-title">
        <h1 id="gr-title" class="sr-only">{{ t('graph') }}</h1>
        <div class="gr__float">
          <div class="gr__bar">
            @if (source.scope(); as sc) {
              <div class="gr__scope" role="group" [attr.aria-label]="sc.label">
                @for (c of sc.chips; track c.key) {
                  <app-filter-select
                    [label]="c.label"
                    [icon]="c.icon ?? null"
                    [options]="c.options"
                    [value]="c.value"
                    [text]="c.text ?? null"
                    [active]="true"
                    (valueChange)="source.change('graph', { key: c.key, value: $event })"
                  />
                }
              </div>
            }
            <div class="gr__search" role="search">
              <app-search-pill
                size="md"
                [clearable]="true"
                [placeholder]="t('searchSpecs')"
                [label]="t('graphSearch')"
                [value]="q()"
                (valueChange)="q.set($event)"
              />
            </div>
            <div class="gr__chips" role="group" [attr.aria-label]="t('filter')">
              <app-filter-select
                [label]="t('kind')"
                [options]="kindOptions()"
                [multiple]="true"
                [values]="kind()"
                (valuesChange)="kind.set($event)"
                [active]="kind().length > 0"
                [resetLabel]="t('reset')"
              />
              <app-filter-select
                [label]="t('status')"
                [options]="statusOptions()"
                [multiple]="true"
                [values]="status()"
                (valuesChange)="status.set($event)"
                [active]="status().length > 0"
                [resetLabel]="t('reset')"
              />
              <app-filter-select
                [label]="t('origin')"
                [options]="originOptions()"
                [multiple]="true"
                [values]="origin()"
                (valuesChange)="origin.set($event)"
                [active]="origin().length > 0"
                [resetLabel]="t('reset')"
              />
              @if (filtered()) {
                <app-button-group>
                  <app-button variant="text" size="sm" (click)="reset()">
                    <app-icon name="reset" />
                    {{ t('reset') }}
                  </app-button>
                </app-button-group>
              }
            </div>
          </div>
          @if (!phone()) {
            @if (chosen(); as c) {
              <aside class="gr__panel" aria-labelledby="gr-panel-title" [attr.data-kind]="c.color">
                <header class="gr__panelHead">
                  <span class="gr__mark" [class.gr__mark--muted]="!c.node.inForce">
                    <app-icon [name]="c.icon" [size]="18" />
                  </span>
                  <app-button-group [main]="true">
                    @if (c.link; as to) {
                      <a appButton="fill" [routerLink]="to">{{ t('open') }} <app-icon name="arrow" /></a>
                    }
                    <app-button [iconOnly]="true" [ariaLabel]="t('close')" (click)="selected.set(null)">
                      <app-icon name="x" />
                    </app-button>
                  </app-button-group>
                </header>
                <div class="gr__panelText">
                  <h2 id="gr-panel-title" class="gr__panelTitle">{{ c.node.title }}</h2>
                  <p class="gr__panelSub">{{ c.node.key }}</p>
                  <p class="gr__panelSub">{{ c.facts }}</p>
                </div>
              </aside>
            }
          }
        </div>
        <div class="gr__body">
          @if (state(); as s) {
            @if (s.state === 'loading') {
              <div class="gr__skel skel-in">
                <span class="sr-only" role="status">{{ t('loading') }}</span>
                @for (n of skelNodes; track $index) {
                  <span class="gr__skelNode" [style.--x.px]="n.x" [style.--y.px]="n.y" aria-hidden="true">
                    <span class="skel-box gr__skelDot"></span>
                  </span>
                }
              </div>
            } @else if (s.state === 'empty') {
              <app-empty-state fill [icon]="s.icon" [heading]="s.heading" />
            } @else if (s.state === 'error') {
              <app-empty-state fill icon="alert" [heading]="s.message" />
            }
          } @else if (!shown().nodes.length) {
            <app-empty-state fill icon="searchOff" [heading]="t('graphEmpty')" />
          } @else {
            <app-graph-canvas-view
              class="gr__canvas"
              [nodes]="canvasNodes()"
              [lines]="shown().lines"
              [selected]="selected()"
              [label]="t('graphLabel', { nodes: shown().nodes.length, lines: shown().lines.length })"
              [focusAt]="focusAt()"
              [edge]="80"
              (chosen)="selected.set($event)"
            />
          }
        </div>
      </section>
    </div>
    @if (phone()) {
      <app-side-sheet
        side="bottom"
        [heading]="sheetRow()?.node?.title ?? ''"
        [open]="chosen() !== null"
        (openChange)="$event ? null : selected.set(null)"
      >
        <ng-template sheetBody>
          @if (sheetRow(); as c) {
            <div class="gr__sheet">
              <div class="gr__sheetHead" [attr.data-kind]="c.color">
                <span class="gr__mark" [class.gr__mark--muted]="!c.node.inForce">
                  <app-icon [name]="c.icon" [size]="18" />
                </span>
                <div class="gr__panelText">
                  <p class="gr__panelSub">{{ c.node.key }}</p>
                  <p class="gr__panelSub">{{ c.facts }}</p>
                </div>
              </div>
              @if (c.link; as to) {
                <app-button-group [main]="true">
                  <a appButton="fill" [routerLink]="to">{{ t('open') }} <app-icon name="arrow" /></a>
                </app-button-group>
              }
            </div>
          }
        </ng-template>
      </app-side-sheet>
    }
  `,
  styleUrl: './graph.component.scss',
})
export class GraphComponent {
  readonly data = inject(DataService);
  readonly source = inject(SourceService);
  readonly t = inject(I18n).t;

  /** The nodes of the skeleton: a centre and its neighbours, in px from the middle. */
  protected readonly skelNodes = [
    { x: 0, y: 0 },
    { x: -70, y: -50 },
    { x: 60, y: -65 },
    { x: 85, y: 30 },
    { x: -15, y: 80 },
    { x: -90, y: 40 },
  ] as const;

  readonly q = signal('');
  readonly kind = signal<readonly string[]>([]);
  readonly status = signal<readonly string[]>([]);
  readonly origin = signal<readonly string[]>([]);
  readonly selected = signal<string | null>(null);

  readonly phone = mediaQuery(MEDIA.phone);
  /** Where the drawing shows a chosen node: beside the panel, on a phone above the sheet. */
  readonly focusAt = computed(() => (this.phone() ? { x: 0.5, y: 0.3 } : { x: 0.6, y: 0.5 }));

  readonly state = computed(() => sourceState<unknown>(this.data, this.t));

  private options(values: readonly string[], prefix: string): { value: string; label: string }[] {
    return values.map((v) => ({ value: v, label: this.t(prefix + v) }));
  }

  readonly kindOptions = computed(() => this.options(KINDS, 'kind.'));
  readonly statusOptions = computed(() => this.options(STATUSES, 'status.'));
  readonly originOptions = computed(() => this.options([...ORIGINS, 'other'], ''));
  readonly filtered = computed(
    () => !!this.q() || this.kind().length > 0 || this.status().length > 0 || this.origin().length > 0,
  );

  readonly graph = computed(() => {
    const catalog = this.data.catalog();
    return catalog ? specGraph(catalog) : { nodes: [], lines: [] };
  });
  readonly shown = computed(() =>
    filterGraph(this.graph(), { q: this.q(), kind: this.kind(), status: this.status(), origin: this.origin() }),
  );

  readonly rows = computed<ReadonlyMap<string, GraphRow>>(
    () => new Map(this.shown().nodes.map((n) => [n.key, this.row(n)] as const)),
  );

  readonly canvasNodes = computed<readonly CanvasNode[]>(() => {
    const rows = this.rows();
    const near = neighbours(this.shown().lines);
    return [...rows.values()].map((r) => {
      const names = (near.get(r.node.key) ?? []).map((k) => rows.get(k)?.node.title ?? k);
      return {
        key: r.node.key,
        kind: r.color,
        icon: r.icon,
        title: r.node.rule?.num || r.node.title,
        name: `${r.facts}: ${r.node.title}`,
        muted: !r.node.inForce,
        near: names.length ? this.t('graphNear', { names: names.join(', ') }) : '',
      };
    });
  });

  /** The chosen node; null without a choice. */
  readonly chosen = computed<GraphRow | null>(() => {
    const key = this.selected();
    return (key === null ? undefined : this.rows().get(key)) ?? null;
  });
  /** The node of the sheet: it stays while the sheet goes after the end of the choice. */
  readonly sheetRow = linkedSignal<GraphRow | null, GraphRow | null>({
    source: this.chosen,
    computation: (row, before) => row ?? before?.value ?? null,
  });

  reset(): void {
    this.q.set('');
    this.kind.set([]);
    this.status.set([]);
    this.origin.set([]);
  }

  private row(node: SpecNode): GraphRow {
    const rule = node.rule;
    return {
      node,
      color: KIND_COLOR[node.kind] ?? 'gremium',
      icon: KIND_ICON[node.kind] ?? 'ext',
      facts: rule
        ? `${this.t('kind.' + node.kind)} · ${this.t('status.' + (node.status || 'error'))}`
        : this.t('otherRepo'),
      link: rule ? this.data.specLink(rule.id) : node.place ? placeLink(node.place) : null,
    };
  }
}
