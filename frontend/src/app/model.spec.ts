import { demoCatalog } from '../testing/demo';
import { shownStatus } from './catalog';
import {
  blobUrl,
  codeExcerpt,
  filterRefs,
  filterSpecs,
  groupSpecs,
  refItem,
  refOfItem,
  schemaFields,
} from './model';

const ALL = { q: '', status: '', kind: '', origin: '' };
const catalog = demoCatalog();

describe('filterSpecs', () => {
  it('matchSearch: matches number, rule ID and title without case (spec 000012)', () => {
    const ids = (q: string): string[] => filterSpecs(catalog.rules, { ...ALL, q }).map((r) => r.id);
    expect(ids('000005')).toEqual(['000005']);
    expect(ids('f/sources/refs/000007')).toEqual(['000007']);
    expect(ids('COMMIT sha')).toEqual(['000005']);
    expect(ids('kit:000017')).toEqual(['github.com/o/kit:000017']);
  });

  it('statusAndKind: filters by status and kind; no filter shows every status (spec 000013, 000100)', () => {
    expect(filterSpecs(catalog.rules, ALL)).toHaveLength(catalog.rules.length);
    expect(filterSpecs(catalog.rules, { ...ALL, status: 'draft' }).map((r) => r.id)).toEqual(['000005']);
    expect(filterSpecs(catalog.rules, { ...ALL, kind: 'protocol' }).map((r) => r.id)).toEqual(['000010']);
  });

  it('origin: the filter Origin limits the list to own or upstream rules (spec 000115)', () => {
    expect(filterSpecs(catalog.rules, { ...ALL, origin: 'upstream' }).map((r) => r.id)).toEqual([
      'github.com/o/kit:000017',
    ]);
    expect(filterSpecs(catalog.rules, { ...ALL, origin: 'own' }).every((r) => r.repo === '')).toBe(true);
  });

  it('formatError: a file with a format error has the status error (spec 000014)', () => {
    const broken = filterSpecs(catalog.rules, { ...ALL, status: 'error' }).map((r) => r.id);
    expect(broken).toContain('000008');
    expect(shownStatus(catalog.byId.get('000008')!)).toBe('error');
  });
});

describe('groupSpecs', () => {
  it('treeGroups: groups by origin, kind, area and topic, sorted by number (spec 000011)', () => {
    const groups = groupSpecs(catalog.rules);
    expect(groups.map((g) => [g.repo, g.kind, g.topic])).toEqual([
      ['', 'functional', 'sources / refs'],
      ['', 'protocol', 'api / token'],
      ['', 'structure', 'model / specs'],
      ['github.com/o/kit', 'convention', 'specs / format'],
    ]);
    expect(groups[0].rules.map((r) => r.num)).toEqual(['000004', '000005', '000006', '000007', '000008']);
  });
});

describe('references', () => {
  it('specFilter: the filter Spec limits the list to one group (spec 000021)', () => {
    expect(filterRefs(catalog.codeRefs, { q: '', spec: 'none' }).map((r) => r.ref)).toEqual(['000099']);
    expect(filterRefs(catalog.codeRefs, { q: '', spec: 'ok' }).map((r) => r.ref)).toEqual([
      '000004',
      'github.com/x/other:000001',
    ]);
  });

  it('refSearch: matches the rule ID and the path without case (spec 000072)', () => {
    expect(filterRefs(catalog.codeRefs, { q: 'X/OTHER', spec: '' })).toHaveLength(1);
    expect(filterRefs(catalog.codeRefs, { q: 'src/A.TS', spec: '' })).toHaveLength(3);
  });

  it('refItem: the item of a reference is its file and line (spec 000009)', () => {
    const ref = catalog.codeRefs[0];
    expect(refItem(ref)).toBe('src/a.ts/3');
    expect(refOfItem(catalog.codeRefs, '000004', 'src/a.ts/3')).toBe(ref);
    expect(refOfItem(catalog.codeRefs, '000004', 'src/a.ts/4')).toBeNull();
  });
});

describe('codeExcerpt', () => {
  it('excerpt: the lines around a reference with line numbers (spec 000071)', () => {
    expect(codeExcerpt({ from: 9, context: ['    a', '      b'] })).toBe('```\n 9  a\n10    b\n```');
  });
});

describe('blobUrl', () => {
  const sha = 'f'.repeat(40);
  it('fileLink: links a file at the commit SHA on each forge (spec 000017, 000022)', () => {
    expect(blobUrl({ host: 'github.com', owner: 'o', repo: 'r' }, sha, 'a b/c.md')).toBe(
      `https://github.com/o/r/blob/${sha}/a%20b/c.md`,
    );
    expect(blobUrl({ host: 'gitlab.com', owner: 'g/s', repo: 'r' }, sha, 'src/')).toBe(
      `https://gitlab.com/g/s/r/-/blob/${sha}/src`,
    );
    expect(blobUrl({ host: 'codeberg.org', owner: 'o', repo: 'r' }, sha, '')).toBe(
      `https://codeberg.org/o/r/src/commit/${sha}/`,
    );
  });

  it('lineLink: links the line of a reference or a test (spec 000020, 000024)', () => {
    expect(blobUrl({ host: 'github.com', owner: 'o', repo: 'r' }, sha, 'x.ts', 7)).toBe(
      `https://github.com/o/r/blob/${sha}/x.ts#L7`,
    );
    expect(blobUrl({ host: 'gitlab.com', owner: 'o', repo: 'r' }, sha, 'x.ts', 7)).toBe(
      `https://gitlab.com/o/r/-/blob/${sha}/x.ts#L7`,
    );
  });
});

describe('schemaFields', () => {
  it('fieldTable: one row per field; nested with a dot, array items with [] (spec 000103)', () => {
    const rows = schemaFields({
      type: 'object',
      required: ['a'],
      properties: {
        a: { type: 'object', properties: { b: { type: 'string', description: 'B.' } } },
        c: { type: 'array', items: { type: 'integer' } },
      },
    });
    expect(rows.map((r) => [r.path, r.type, r.required])).toEqual([
      ['a', 'object', true],
      ['a.b', 'string', false],
      ['c', 'array', false],
      ['c[]', 'integer', false],
    ]);
  });
});
