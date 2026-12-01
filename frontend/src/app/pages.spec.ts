import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlSerializer, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideUiKit } from '@stupa-makers/ui-kit';
import { screen } from '@testing-library/angular';
import { DEMO_COMMIT, demoSnapshot } from '../testing/demo';
import { DataService } from './data.service';
import { I18n } from './i18n';
import { PlaceUrlSerializer, routes } from './routes';
import { OTHER, SourceService, SourceSheetComponent } from './source.component';
import type { LoadResult, SourceInput } from './source/loader';
import { SourceService as Loader } from './source/source.service';

jest.mock('mermaid', () => ({
  __esModule: true,
  default: {
    initialize: () => undefined,
    mermaidAPI: {
      getDiagramFromText: async () => ({
        type: 'class',
        db: {
          getData: () => ({
            nodes: [
              { id: 'Project', label: 'Project' },
              { id: 'Spec', label: 'Spec' },
            ],
            edges: [{ start: 'Project', end: 'Spec', label: 'loads' }],
          }),
        },
      }),
    },
  },
}));

const BASE = `/github.com/o/demo@${DEMO_COMMIT}`;
const NEWER = 'c'.repeat(40);

/** A loader that gives the demo project for each source, or a fixed state. */
class FakeLoader {
  readonly result = signal<LoadResult | null>(null);
  state: LoadResult | null = null;
  head = DEMO_COMMIT;
  readonly opened: SourceInput[] = [];
  async open(input: SourceInput): Promise<LoadResult> {
    this.opened.push(input);
    const snapshot = demoSnapshot({}, this.head);
    const commit = /^[0-9a-f]{40}$/.test(input.ref) ? input.ref : snapshot.commit;
    const result = this.state ?? { state: 'ok' as const, snapshot: { ...snapshot, commit } };
    this.result.set(result);
    return result;
  }
  async refNames(): Promise<{ branches: string[]; tags: string[] }> {
    return { branches: ['main', 'dev'], tags: ['v1'] };
  }
  async pickerRepos(): Promise<[]> {
    return [];
  }
  async specExists(_id: unknown, _commit: string, number: string): Promise<boolean> {
    return number !== '000005';
  }
  forget(): void {}
}

let loader: FakeLoader;

async function open(url: string, reuse?: RouterTestingHarness): Promise<RouterTestingHarness> {
  const harness = reuse ?? (await RouterTestingHarness.create());
  await harness.navigateByUrl(url);
  for (let i = 0; i < 4; i++) {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }
  return harness;
}

describe('pages', () => {
  beforeEach(() => {
    loader = new FakeLoader();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideUiKit(),
        { provide: UrlSerializer, useClass: PlaceUrlSerializer },
        { provide: Loader, useValue: loader },
      ],
    });
    TestBed.inject(I18n).lang.set('de');
  });

  it('fullSha: after the load, the URL holds the full commit SHA (spec 000006, 000009)', async () => {
    await open('/github.com/o/demo@main:000004');
    expect(loader.opened[0]).toEqual({ host: 'github.com', owner: 'o', repo: 'demo', ref: 'main' });
    expect(TestBed.inject(Router).url).toBe(`${BASE}:000004`);
    expect(TestBed.inject(DataService).sha()).toBe(DEMO_COMMIT);
  });

  it('defaultBranch: a URL without a ref opens the default branch (spec 000009)', async () => {
    await open('/github.com/o/demo');
    expect(loader.opened[0].ref).toBe('');
    expect(TestBed.inject(Router).url).toBe(BASE);
  });

  it('listsSpecs: groups, status and detail with its sections (spec 000010, 000011, 000037)', async () => {
    await open(`${BASE}:000004`);
    expect(screen.getAllByText('A source is a repository and a ref').length).toBeGreaterThan(0);
    expect(screen.getByText('Entwurf')).toBeTruthy();
    expect(screen.getByText('Umsetzung')).toBeTruthy();
    expect(screen.getByText('refs.kinds')).toBeTruthy();
    expect(screen.getByText('a.ts:3')).toBeTruthy();
    expect(screen.getAllByText(/Nennt · 000005/).length).toBe(1);
  });

  it('upstreamRule: the list shows an upstream rule with its long ID (spec 000115)', async () => {
    await open(`${BASE}:github.com/o/kit:000017`);
    expect(screen.getAllByText('github.com/o/kit:000017').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Code refers to a rule').length).toBeGreaterThan(0);
  });

  it('missingSpec: an unknown rule ID shows an empty state', async () => {
    await open(`${BASE}:000777`);
    expect(screen.getByText('Diese Spec gibt es an diesem Stand nicht')).toBeTruthy();
  });

  it('replacedNote: a replaced spec links to the new spec (spec 000018)', async () => {
    await open(`${BASE}:000007`);
    expect(screen.getByText(/Ersetzt · 000006/)).toBeTruthy();
  });

  it('noProject: a repository without spezi.toml shows No spezi project (spec 000110)', async () => {
    loader.state = { state: 'no-project', url: 'https://github.com/o/demo', commit: DEMO_COMMIT, head: { branch: 'main', commit: DEMO_COMMIT } };
    await open(BASE);
    expect(screen.getAllByText('No spezi project').length).toBeGreaterThan(0);
  });

  it('hostNotSupported: a different host shows Host not supported (spec 000108)', async () => {
    loader.state = { state: 'host-not-supported' };
    await open(BASE);
    expect(screen.getAllByText('Host not supported').length).toBeGreaterThan(0);
  });

  it('issues: the errors first, each opens its detail with its line on the forge (spec 000116)', async () => {
    const harness = await open(`${BASE}/issues`);
    expect(screen.getAllByText('Fehler').length).toBeGreaterThan(0);
    const link = screen.getByText('no front matter').closest('a');
    expect(link?.getAttribute('href')).toBe(`${BASE}/issues:000002`);
    await open(`${BASE}/issues:000002`, harness);
    expect(screen.getAllByText('no front matter').length).toBeGreaterThan(1);
    const file = screen.getAllByText('specs/requirements/functional/sources/refs/000008_broken.md').at(-1)?.closest('a');
    expect(file?.getAttribute('href')).toBe(
      `https://github.com/o/demo/blob/${DEMO_COMMIT}/specs/requirements/functional/sources/refs/000008_broken.md#L1`,
    );
  });

  it('baseUnchecked: a note tells when the forge could not check the base branch (spec 000116)', async () => {
    loader.state = { state: 'ok', snapshot: { ...demoSnapshot(), baseUnchecked: true } };
    await open(`${BASE}/issues`);
    expect(screen.getByText(/keine API für die Merge-Base/)).toBeTruthy();
  });

  it('uml: the list of structures, the diagram, the list and the element (spec 000095, 000096, 000097, 000098)', async () => {
    const harness = await open(`${BASE}/structures`);
    expect(screen.getByText('The model of a spec')).toBeTruthy();
    await open(`${BASE}/structures:000020`, harness);
    for (let i = 0; i < 20 && !document.querySelector('[role=img]'); i++) {
      await new Promise((r) => setTimeout(r, 50));
      harness.detectChanges();
    }
    expect(screen.queryByText('Die Datei verletzt das UML-Format')).toBeNull();
    expect(screen.getByRole('img', { name: /The model of a spec/ })).toBeTruthy();
    await open(`${BASE}/structures:000020/Project`, harness);
    expect(screen.getAllByText('The project.').length).toBeGreaterThan(0);
    expect(screen.getAllByText('A source is a repository and a ref').length).toBeGreaterThan(0);
  });

  it('graph: the rules and their links on the graph view (spec 000127)', async () => {
    await open(`${BASE}/graph`);
    expect(document.querySelector('app-graph-canvas-view')).toBeTruthy();
    expect(document.querySelectorAll('app-graph-canvas-view [data-kind]').length).toBeGreaterThan(0);
  });

  it('umlNone: a ref without structure specs shows No structures (spec 000095)', async () => {
    loader.state = {
      state: 'ok',
      snapshot: demoSnapshot({ 'specs/structures/model/specs/000020_model.md': null }),
    };
    await open(`${BASE}/structures`);
    expect(screen.getAllByText('No structures').length).toBeGreaterThan(0);
  });

  it('currentVersion: the button opens the same object at the newest commit (spec 000120)', async () => {
    loader.head = NEWER;
    const harness = await open(`${BASE}:000004`);
    const button = screen.getByRole('button', { name: 'Current version' });
    button.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe(`/github.com/o/demo@${NEWER}:000004`);
  });

  it('currentVersionDisabled: the button is disabled when the spec does not exist there (spec 000120)', async () => {
    loader.head = NEWER;
    await open(`${BASE}:000005`);
    expect((screen.getByRole('button', { name: 'Current version' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('source: the chips switch the ref and the sheet opens a SHA (spec 000004, 000006)', async () => {
    const harness = await open(BASE);
    const source = TestBed.inject(SourceService);
    expect(source.refText()).toBe(DEMO_COMMIT.slice(0, 7));
    expect(source.scope().chips[1]!.options.map((o) => o.value)).toEqual(['main', DEMO_COMMIT, 'v1', OTHER]);
    expect(source.scope().chips[1]!.value).toBe(DEMO_COMMIT);
    source.change('specs', { key: 'ref', value: OTHER });
    expect(source.sheet()).toBe('specs');
    const sheet = TestBed.createComponent(SourceSheetComponent).componentInstance;
    sheet.query.set('de');
    expect(sheet.options()?.map((o) => o.value)).toEqual(['dev']);
    sheet.query.set('abcdef1');
    expect(sheet.options()?.map((o) => o.value)).toEqual(['abcdef1']);
    sheet.pick('abcdef1');
    await harness.fixture.whenStable();
    expect(loader.opened.at(-1)?.ref).toBe('abcdef1');
    expect(source.sheet()).toBeNull();
  });

  it('otherRepo: after a switch of the repository, the chip and the sheet show no refs of the old repository (spec 000004)', async () => {
    const harness = await open(BASE);
    const source = TestBed.inject(SourceService);
    expect(source.repoRefs()?.tags).toEqual(['v1']);
    loader.state = { state: 'host-not-supported' };
    await open('/github.com/o/other', harness);
    expect(source.repoRefs()).toBeNull();
    expect(source.scope().chips[1]!.options.map((o) => o.value)).not.toContain('v1');
    const sheet = TestBed.createComponent(SourceSheetComponent).componentInstance;
    expect(sheet.options()).toBeNull();
  });
});
