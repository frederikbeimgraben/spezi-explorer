import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { NoteComponent } from '@stupa-makers/ui-kit';
import { UmlDiagramViewComponent, type UmlLayout } from '@stupa-makers/ui-kit/views/uml';
import type { Structure } from './catalog';
import { I18n } from './i18n';
import { parseDiagram } from './structures';
import { drawingKind, umlData } from './uml';
import { layoutUml } from './uml-layout';

/**
 * The drawing of the Mermaid block of a structure spec with the UML view of the kit, on the
 * page `Structures` and on the page of the spec (spec 000096, 000097).
 */
@Component({
  selector: 'app-structure-diagram',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NoteComponent, UmlDiagramViewComponent],
  template: `
    @if (failed()) {
      <app-note kind="error" icon="alert">{{ t('uml.broken') }}</app-note>
    } @else if (layout(); as l) {
      <app-uml-diagram-view
        [layout]="l"
        [selected]="selectedNode()"
        [state]="structure().diagramKind === 'state'"
        [label]="label()"
        (pick)="onPick($event)"
      />
    }
  `,
})
export class StructureDiagramComponent {
  readonly t = inject(I18n).t;

  readonly structure = input.required<Structure>();
  /** The name of the selected element, or null. */
  readonly selected = input<string | null>(null);
  /** A click on a box gives the name of its element (spec 000098). */
  readonly pick = output<string>();

  readonly layout = signal<UmlLayout | null>(null);
  readonly failed = signal(false);
  /** The node IDs of the drawing by element name. */
  private readonly nodes = signal<ReadonlyMap<string, string>>(new Map());

  readonly selectedNode = computed(() => {
    const name = this.selected();
    return name === null ? null : (this.nodes().get(name) ?? name);
  });
  /** The name of the drawing: it points to the list (spec 000097). */
  readonly label = computed(() =>
    this.t('uml.diagramLabel', { view: this.structure().rule.title, n: this.structure().elements.length }),
  );

  constructor() {
    let run = 0;
    effect(() => {
      const s = this.structure();
      const id = ++run;
      this.layout.set(null);
      this.failed.set(false);
      const paths = new Map(s.elements.map((e) => [e.name, e.path]));
      void parseDiagram(s.diagram)
        .then((graph) => {
          if (id !== run) return null;
          this.nodes.set(new Map(graph.nodes.map((n) => [n.name, n.id])));
          const kind = drawingKind(s.diagramKind);
          return layoutUml(kind, umlData(s.rule.title, graph, paths, kind === 'state'), (n) =>
            this.t('uml.layer', { n }),
          );
        })
        .then(
          (l) => {
            if (id === run && l) this.layout.set(l);
          },
          () => {
            if (id === run) this.failed.set(true);
          },
        );
    });
  }

  onPick(node: string): void {
    this.pick.emit([...this.nodes()].find(([, id]) => id === node)?.[0] ?? node);
  }
}
