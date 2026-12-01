/**
 * A small spezi project in memory for the unit tests of the pages. The references are built
 * from parts, so the check of this repository does not read them as references.
 */
import { TestBed } from '@angular/core/testing';
import { buildCatalog, type Catalog } from '../app/catalog';
import { DataService } from '../app/data.service';
import type { Page, Place } from '../app/place';
import type { Snapshot } from '../app/source/loader';
import { SourceService } from '../app/source/source.service';
import type { GitView } from '../app/spezi/api';
import { runCheck } from '../app/spezi/check';
import { Files } from '../app/spezi/files';

const S = '(spec';
const KIT = 'github.com/o/kit';

function spec(lines: readonly string[], body: string): string {
  return ['---', ...lines, '---', '', body, ''].join('\n');
}

/** The files of the demo project. */
export const DEMO: Readonly<Record<string, string>> = {
  'spezi.toml': ['forge = "github"', 'code_dirs = ["src"]', '', `[upstream."${KIT}"]`, 'ref = "v1"', ''].join('\n'),
  'specs/requirements/functional/sources/refs/000004_ref-kinds.md': spec(
    [
      'id: "000004"',
      'title: A source is a repository and a ref',
      'kind: functional',
      'status: approved',
      'owner: o',
      'updated: 2026-11-06',
      'tests:',
      '  - "src/a.spec.ts:refs.kinds"',
      '  - "src/a.spec.ts:refs.gone"',
      'protocols:',
      '  - "000010"',
      'implementation:',
      '  - src/a.ts',
      '  - src/gone.ts',
      'scope:',
      '  - src',
    ],
    `# A source is a repository and a ref\n\nA source must have a ref ${S} 000005). It follows ${S} ${KIT}:000017, github.com/x/other:000001) and ${S} @v1:000005).\n\nReason: Text.\n\nTest: Unit test.`,
  ),
  'specs/requirements/functional/sources/refs/000005_commit-sha.md': spec(
    [
      'id: "000005"',
      'title: A commit SHA has 7 to 40 hex characters',
      'kind: functional',
      'status: draft',
      'owner: o',
      'updated: 2026-11-06',
      'implementation: null',
      'scope:',
      '  - src',
    ],
    '# A commit SHA has 7 to 40 hex characters\n\nA SHA must have 7 to 40 hex characters.',
  ),
  'specs/requirements/functional/sources/refs/000006_old.md': spec(
    [
      'id: "000006"',
      'title: An old rule',
      'kind: functional',
      'status: replaced',
      'owner: o',
      'updated: 2026-11-06',
      'scope:',
      '  - src',
    ],
    '# An old rule\n\nThe app must do the old thing.',
  ),
  'specs/requirements/functional/sources/refs/000007_new.md': spec(
    [
      'id: "000007"',
      'title: A new rule',
      'kind: functional',
      'status: approved',
      'owner: o',
      'updated: 2026-11-06',
      'replaces:',
      '  - "000006"',
      'implementation:',
      '  - src',
      'scope:',
      '  - src',
    ],
    '# A new rule\n\nThe app must do the new thing.',
  ),
  'specs/requirements/functional/sources/refs/000008_broken.md': '# No front matter\n',
  'specs/protocols/api/token/000010_token.md': spec(
    [
      'id: "000010"',
      'title: The token answer',
      'kind: protocol',
      'status: approved',
      'owner: o',
      'updated: 2026-11-06',
      'version: 2',
      'media_type: application/json',
      'implementation:',
      '  - src/a.ts',
      'scope:',
      '  - src',
    ],
    '# The token answer\n\n## Transport\n\nHTTP.\n\n## Schema\n\nThe file.\n\n## Example\n\n```json\n{"token": "x"}\n```\n\n## Compatibility\n\nThe app must keep the field.',
  ),
  'specs/protocols/api/token/000010_token.schema.json': JSON.stringify({
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    required: ['token'],
    properties: { token: { type: 'string', description: 'The token.' } },
  }),
  'specs/structures/model/specs/000020_model.md': spec(
    [
      'id: "000020"',
      'title: The model of a spec',
      'kind: structure',
      'status: approved',
      'owner: o',
      'updated: 2026-11-06',
      'implementation:',
      '  - src/a.ts',
      'scope:',
      '  - src',
    ],
    '# The model of a spec\n\n## Diagram\n\n```mermaid\nclassDiagram\n  Project --> Spec : loads\n```\n\n## Elements\n\n| Element | Path | Meaning |\n| --- | --- | --- |\n| Project | src/a.ts | The project. |\n| Spec | - | One rule. |\n',
  ),
  [`specs/.upstream/${KIT}/conventions/specs/format/000017_reference.md`]: spec(
    [
      'id: "000017"',
      'title: Code refers to a rule',
      'kind: convention',
      'status: approved',
      'owner: o',
      'updated: 2026-11-06',
      'implementation: null',
      'scope:',
      '  - specs/',
    ],
    `# Code refers to a rule\n\nA text must refer to a rule ${S} 000047).`,
  ),
  'src/a.ts': ['export const a = 1;', '', `// ${S} 000004)`, '', '', '', '', `// ${S} 000099)`, `// ${S} github.com/x/other:000001)`, ''].join('\n'),
  'src/a.spec.ts': "describe('refs', () => {\n  it('kinds', () => undefined);\n});\n",
};

/** A git view without history. */
export const NO_GIT: GitView = {
  commit: () => null,
  statusAt: () => null,
  mergeBase: () => null,
  numbersAt: () => null,
};

/** The files of the demo project, with changes. */
export function demoFiles(changes: Readonly<Record<string, string | null>> = {}): Files {
  const all = Object.entries({ ...DEMO, ...changes }).filter((e): e is [string, string] => e[1] !== null);
  const encoder = new TextEncoder();
  const contents = new Map(all.map(([p, t]) => [p, encoder.encode(t)]));
  return new Files(all.map(([p]) => p).sort(), contents);
}

/** The commit of the demo project. */
export const DEMO_COMMIT = 'a'.repeat(40);

/** The catalog of the demo project. */
export function demoCatalog(changes: Readonly<Record<string, string | null>> = {}): Catalog {
  const files = demoFiles(changes);
  return buildCatalog({ host: 'github.com', owner: 'o', repo: 'demo' }, DEMO_COMMIT, files, runCheck(files, NO_GIT));
}

/** The snapshot of the demo project, as the loader gives it. */
export function demoSnapshot(changes: Readonly<Record<string, string | null>> = {}, head = DEMO_COMMIT): Snapshot {
  return {
    source: { host: 'github.com', owner: 'o', repo: 'demo', ref: DEMO_COMMIT },
    commit: DEMO_COMMIT,
    head: { branch: 'main', commit: head },
    private: false,
    files: demoFiles(changes),
    git: NO_GIT,
    baseUnchecked: false,
  };
}

/** The place of the demo project at its commit. */
export function demoPlace(page: Page = 'specs', id: string | null = null, item: string | null = null): Place {
  return { host: 'github.com', owner: 'o', repo: 'demo', ref: DEMO_COMMIT, page, id, item };
}

/** Show the demo project in the services of the test bed. */
export function showDemo(place: Place = demoPlace(), changes: Readonly<Record<string, string | null>> = {}, head = DEMO_COMMIT): void {
  TestBed.inject(SourceService).result.set({ state: 'ok', snapshot: demoSnapshot(changes, head) });
  TestBed.inject(DataService).place.set(place);
}
