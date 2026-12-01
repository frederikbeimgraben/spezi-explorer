import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  ColumnsComponent,
  NoteComponent,
  SectionComponent,
  TableComponent,
  type Action,
  type Column,
  type ListRow,
  type LoadState,
  type MetaChip,
  type ScreenHead,
  type SideSheetDef,
  type StatusKind,
} from '@stupa-makers/ui-kit';
import { MarkdownViewComponent } from '@stupa-makers/ui-kit/markdown-view';
import {
  DetailScreenComponent,
  RecordSectionComponent,
  ScreenBodyDirective,
  ScreenSheetDirective,
} from '@stupa-makers/ui-kit/screens';
import { withBadges } from './badges';
import { shownStatus, structureOf, type Mention, type PathRef, type Rule } from './catalog';
import { CURRENT_KEY, CurrentVersion } from './current.component';
import { DataService } from './data.service';
import { RuleTextComponent } from './rule-text.component';
import { STATUS_KIND } from './explorer.component';
import { I18n } from './i18n';
import { schemaFields } from './model';
import { StructureDiagramComponent } from './structure-diagram.component';
import { elementsForRule } from './structures';

/**
 * The detail of one spec: the front matter, the rule text and every reference.
 * (spec 000015), (spec 000016), (spec 000017),
 * (spec 000102), (spec 000103)
 */
interface FieldRow extends Record<string, unknown> {
  path: string;
  type: string;
  required: string;
  description: string;
}

/** The empty state of a section without rows. */
const empty = (heading: string): LoadState<readonly ListRow[]> => ({
  state: 'empty',
  heading,
  icon: 'circleok',
});

/** The rows of a section, or its empty state. */
const rowsOr = (rows: readonly ListRow[], heading: string): LoadState<readonly ListRow[]> =>
  rows.length ? { state: 'ready', data: rows } : empty(heading);

/** The rule text before and after the first Mermaid block, or the whole text. */
export function splitDiagram(body: string, draw: boolean): { before: string; after: string | null } {
  const m = draw ? /^(`{3,}|~{3,})\s*mermaid[^\n]*\n[\s\S]*?^\1[ \t]*$\n?/m.exec(body) : null;
  return m ? { before: body.slice(0, m.index), after: body.slice(m.index + m[0].length) } : { before: body, after: null };
}

@Component({
  selector: 'app-spec-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RuleTextComponent,
    RouterLink,
    ColumnsComponent,
    DetailScreenComponent,
    MarkdownViewComponent,
    NoteComponent,
    RecordSectionComponent,
    ScreenBodyDirective,
    ScreenSheetDirective,
    SectionComponent,
    StructureDiagramComponent,
    TableComponent,
  ],
  template: `
    <app-detail-screen
      [head]="head()"
      [state]="state()"
      [actions]="actions()"
      [sheets]="sheets()"
      (action)="onAction($event.key)"
    >
      <ng-template screenBody>
        @if (spec(); as s) {
          @if (s.errors.length) {
            <app-note kind="error" icon="alert">
              @for (e of s.errors; track $index) {
                <span>{{ e }}</span><br />
              }
            </app-note>
          }
          @if (s.replacedBy; as r) {
            <app-note icon="swap">
              {{ t('replacedBy') }}
              @if (data.targetLink(r.target); as link) {
                <a [routerLink]="link">{{ r.text }}</a>
              } @else {
                {{ r.text }}
              }
            </app-note>
          }
          <app-columns>
            <ng-container ngProjectAs="[main]">
              <app-section [heading]="t('rule')" [hideHeading]="true">
                <app-rule-text>
                <app-markdown-view
                  [src]="parts().before"
                  [headingOffset]="2"
                  [imageSrc]="null"
                  [mailto]="false"
                />
                @if (structure(); as st) {
                  @if (parts().after !== null) {
                    <app-structure-diagram [structure]="st" (pick)="pick(st.rule.id, $event)" />
                    <app-markdown-view
                      [src]="parts().after ?? ''"
                      [headingOffset]="2"
                      [imageSrc]="null"
                      [mailto]="false"
                    />
                  }
                }
                </app-rule-text>
              </app-section>
              @if (s.schema != null) {
                <app-record-section [heading]="t('schema')" [level]="3" [rows]="schemaFile()" />
                <app-table
                  [columns]="fieldColumns()"
                  [rows]="fields()"
                  [emptyText]="t('schemaEmpty')"
                />
              }
            </ng-container>
            <ng-container ngProjectAs="[side]">
              @if (s.status === 'draft' || s.status === 'approved') {
                <app-record-section
                  [heading]="t('implementation')"
                  [level]="3"
                  [rows]="implementation()"
                />
              }
              <app-record-section [heading]="t('tests')" [level]="3" [rows]="tests()" />
              <app-record-section [heading]="t('codeRefs')" [level]="3" [rows]="codeRefs()" />
              <app-record-section [heading]="t('scope')" [level]="3" [rows]="scope()" />
              @if (linked().length) {
                <app-record-section
                  [heading]="t('otherSpecs')"
                  [level]="3"
                  [rows]="{ state: 'ready', data: linked() }"
                />
              }
              @if (externalLinks().length) {
                <app-record-section
                  [heading]="t('otherRepos')"
                  [level]="3"
                  [rows]="{ state: 'ready', data: externalLinks() }"
                />
              }
              @if (umlHits().length) {
                <app-record-section
                  [heading]="t('uml')"
                  [level]="3"
                  [rows]="{ state: 'ready', data: umlHits() }"
                />
              }
            </ng-container>
          </app-columns>
        }
      </ng-template>
      <ng-template screenSheet="raw">
        <app-markdown-view [src]="rawSchema()" [imageSrc]="null" [mailto]="false" />
      </ng-template>
    </app-detail-screen>
  `,
})
export class SpecDetailComponent {
  readonly data = inject(DataService);
  private readonly current = inject(CurrentVersion);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  readonly t = this.i18n.t;
  /** The rule ID from the URL. */
  readonly id = input('');
  readonly spec = computed<Rule | null>(() => this.data.byId().get(this.id()) ?? null);
  readonly status = computed(() => {
    const s = this.spec();
    return s ? shownStatus(s) || 'error' : '';
  });
  /** The rule text with a link badge for each reference (spec 000016, 000117). */
  readonly body = computed(() => {
    const s = this.spec();
    const scope = this.data.catalog()?.scope;
    return s && scope ? withBadges(s.body, s.repo, scope).replace(/^\s*# [^\n]*\n/, '') : '';
  });
  /** The structure of a structure spec, or null (spec 000096). */
  readonly structure = computed(() => {
    const s = this.spec();
    return s?.kind === 'structure' ? structureOf(s) : null;
  });
  /**
   * The rule text around the Mermaid block of a structure: the page draws the block in its
   * place (spec 000096). `after` is null when the text has no drawing.
   */
  readonly parts = computed(() => splitDiagram(this.body(), this.structure() !== null));
  readonly statusKind = computed<StatusKind>(() => STATUS_KIND[this.status()] ?? 'muted');
  readonly updated = computed(() => {
    const d = this.spec()?.updated ?? '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (!m) return d;
    return this.i18n.lang() === 'de' ? `${m[3]}.${m[2]}.${m[1]}` : d;
  });

  /** The load state of the screen: the spec, or the text that it is missing. */
  readonly state = computed<LoadState<Rule>>(() => {
    const s = this.spec();
    if (s) return { state: 'ready', data: s };
    if (!this.data.catalog()) return { state: 'loading' };
    return { state: 'empty', heading: this.t('specMissing'), icon: 'file' };
  });

  /** (spec 000015), (spec 000102): the front matter as the head. */
  readonly head = computed<ScreenHead>(() => {
    const s = this.spec();
    if (!s) return { title: '' };
    const meta: MetaChip[] = [
      { label: s.id },
      ...(s.repo ? [{ label: s.fullId }] : []),
      { label: this.t('kind.' + s.kind) },
      ...(s.version ? [{ label: `v${s.version}` }] : []),
      ...(s.mediaType ? [{ label: s.mediaType }] : []),
      { label: s.owner },
      { label: this.updated() },
    ];
    return {
      title: s.title,
      status: { label: this.t('status.' + this.status()), kind: this.statusKind() },
      meta,
    };
  });

  /** (spec 000017): the spec file on GitHub. */
  readonly actions = computed<readonly Action[]>(() => [
    { key: 'open', label: this.t('openFile'), icon: 'ext', priority: 'head' },
    ...this.current.actions(),
  ]);

  /** (spec 000103): the raw schema of a protocol spec in a side sheet. */
  readonly sheets = computed<readonly SideSheetDef[]>(() =>
    this.spec()?.schema != null ? [{ key: 'raw', label: this.t('schemaRaw'), icon: 'code' }] : [],
  );

  /** The row of a path at the commit, or the text that it is missing. */
  private pathRow(p: PathRef): ListRow {
    return {
      id: p.path,
      title: p.path,
      code: 'title',
      href: this.data.blob(p.path),
      ...(p.exists ? {} : { status: { label: this.t('missing'), kind: 'error' } }),
    };
  }

  /** (spec 000022), (spec 000023) */
  readonly implementation = computed<LoadState<readonly ListRow[]>>(() => {
    const impl = this.spec()?.implementation;
    if (impl === null || impl === undefined) return empty(this.t('notImplemented'));
    return rowsOr(
      impl.map((p) => this.pathRow(p)),
      this.t('noPaths'),
    );
  });
  /** (spec 000024) */
  readonly tests = computed(() =>
    rowsOr(
      (this.spec()?.tests ?? []).map(
        (x): ListRow => ({
          id: x.entry,
          title: x.fn,
          meta: [x.path],
          code: 'title',
          href: this.data.blob(x.path, x.line),
          ...(x.exists ? {} : { status: { label: this.t('missing'), kind: 'error' } }),
        }),
      ),
      this.t('noTests'),
    ),
  );
  /** (spec 000019), (spec 000020) */
  readonly codeRefs = computed(() =>
    rowsOr(
      (this.spec()?.codeRefs ?? []).map(
        (r, i): ListRow => ({
          id: String(i),
          title: `${this.base(r.path)}:${r.line}`,
          meta: [this.dir(r.path)],
          code: 'title',
          href: this.data.blob(r.path, r.line),
        }),
      ),
      this.t('noCodeRefs'),
    ),
  );
  /** (spec 000025) */
  readonly scope = computed<LoadState<readonly ListRow[]>>(() => ({
    state: 'ready',
    data: (this.spec()?.scope ?? []).map((p) => this.pathRow(p)),
  }));
  /** The schema file of a protocol spec. */
  readonly schemaFile = computed<LoadState<readonly ListRow[]>>(() => {
    const s = this.spec();
    const file = s?.schemaFile ?? s?.file ?? '';
    return {
      state: 'ready',
      data: [{ id: file, title: this.base(file), code: 'title', href: this.data.blob(file) }],
    };
  });

  /** (spec 000099): the structure elements below a path of the implementation of the spec. */
  readonly umlHits = computed<readonly ListRow[]>(() => {
    const s = this.spec();
    if (!s) return [];
    return elementsForRule(this.data.catalog()?.structures ?? [], s).map((h) => ({
      id: `${h.structure.rule.id}/${h.element.name}`,
      title: h.element.name,
      meta: [h.structure.rule.title],
      link: { commands: this.data.link('structures', h.structure.rule.id, h.element.name) },
    }));
  });
  /** (spec 000105): the rules of different repositories that the body names. */
  readonly externalLinks = computed<readonly ListRow[]>(() =>
    (this.spec()?.mentions ?? [])
      .filter((m) => m.target.id === null)
      .flatMap((m) => {
        const link = this.data.targetLink(m.target);
        return link ? [{ id: m.text, title: m.text, code: 'title' as const, link: { commands: link } }] : [];
      }),
  );
  /** (spec 000026), (spec 000018), (spec 000104) */
  readonly linked = computed<readonly ListRow[]>(() => {
    const s = this.spec();
    if (!s) return [];
    const get = (how: string, ids: readonly string[]): ListRow[] =>
      ids.flatMap((i) => {
        const rule = this.data.byId().get(i);
        return rule
          ? [
              {
                id: how + rule.id,
                title: rule.title,
                meta: [`${this.t(how)} · ${rule.id}`],
                link: { commands: this.data.specLink(rule.id) },
              },
            ]
          : [];
      });
    const local = (list: readonly Mention[]): string[] =>
      list.flatMap((m) => (m.target.id === null ? [] : [m.target.id]));
    return [
      ...get('replaces', local(s.replaces)),
      ...get('replacedBy', s.replacedBy ? local([s.replacedBy]) : []),
      ...get('mentions', local(s.mentions)),
      ...get('mentionedBy', s.mentionedBy),
      ...get('protocols', local(s.protocols)),
      ...get('usedBy', s.usedBy),
    ];
  });
  /** (spec 000103): the field table of the schema of a protocol spec. */
  readonly fields = computed(() =>
    schemaFields(this.spec()?.schema).map((f) => ({
      path: f.path,
      type: f.type,
      required: this.t(f.required ? 'yes' : 'no'),
      description: f.description,
    })),
  );
  readonly fieldColumns = computed<Column<FieldRow>[]>(() => [
    { key: 'path', label: this.t('schemaField') },
    { key: 'type', label: this.t('schemaType') },
    { key: 'required', label: this.t('schemaRequired') },
    { key: 'description', label: this.t('schemaDescription') },
  ]);
  /** The raw schema as a fenced JSON block for the Markdown view. */
  readonly rawSchema = computed(() => {
    const schema = this.spec()?.schema;
    return schema == null ? '' : '```json\n' + JSON.stringify(schema, null, 2) + '\n```';
  });

  base(p: string): string {
    return p.split('/').pop() ?? p;
  }

  dir(p: string): string {
    return p.split('/').slice(0, -1).join('/');
  }

  /** (spec 000017): the head action opens the spec file at the commit SHA. */
  onAction(key: string): void {
    const s = this.spec();
    if (key === 'open' && s) window.open(this.data.blob(s.file), '_blank', 'noopener');
    if (key === CURRENT_KEY) this.current.open();
  }

  /** A click on a box opens the element on the page `Structures` (spec 000098). */
  pick(id: string, name: string): void {
    void this.router.navigate(this.data.link('structures', id, name));
  }
}
