import { DEMO_COMMIT, demoCatalog } from '../testing/demo';
import { withBadges } from './badges';
import { issues } from './catalog';

const S = '(spec';
const catalog = demoCatalog();
const rule = (id: string) => catalog.byId.get(id)!;

describe('catalog', () => {
  it('everySpecFile: lists every .md file below the kind folders and the upstream rules (spec 000010, 000115)', () => {
    expect(catalog.rules.map((r) => r.id)).toEqual([
      '000004',
      '000005',
      '000006',
      '000007',
      '000008',
      '000010',
      '000020',
      'github.com/o/kit:000017',
    ]);
    expect(rule('github.com/o/kit:000017').repo).toBe('github.com/o/kit');
  });

  it('formatError: a file that breaks the format stays with each violation (spec 000014)', () => {
    expect(rule('000008').title).toBe('000008_broken.md');
    expect(rule('000008').errors).toEqual(['no front matter']);
  });

  it('protocolSpecs: the files below specs/protocols are of the kind protocol (spec 000100, 000102)', () => {
    expect(rule('000010').kind).toBe('protocol');
    expect([rule('000010').version, rule('000010').mediaType]).toEqual(['2', 'application/json']);
  });

  it('protocolFormatErrors: each error of spezi check on a protocol spec is in its detail (spec 000101)', () => {
    const changed = demoCatalog({ 'specs/protocols/api/token/000010_token.schema.json': null });
    expect(changed.byId.get('000010')!.errors.join('\n')).toMatch(/schema/);
  });

  it('protocolSchema: the schema file of a protocol spec is parsed (spec 000103)', () => {
    expect(rule('000010').schemaFile).toBe('specs/protocols/api/token/000010_token.schema.json');
    expect(rule('000010').schema).toMatchObject({ required: ['token'] });
  });

  it('protocolLinks: a rule lists its protocols, a protocol the rules that name it (spec 000104)', () => {
    expect(rule('000004').protocols.map((p) => p.target.id)).toEqual(['000010']);
    expect(rule('000010').usedBy).toEqual(['000004']);
  });

  it('replacedBy: the new rule lists each rule that it replaces (spec 000018)', () => {
    expect(rule('000007').replaces.map((m) => m.target.id)).toEqual(['000006']);
  });

  it('implementationPaths: each path with whether it exists at the commit (spec 000022)', () => {
    expect(rule('000004').implementation).toEqual([
      { path: 'src/a.ts', exists: true },
      { path: 'src/gone.ts', exists: false },
    ]);
  });

  it('notImplemented: implementation null stays null (spec 000023)', () => {
    expect(rule('000005').implementation).toBeNull();
  });

  it('tests: each entry with the line of its function, or no line (spec 000024)', () => {
    expect(rule('000004').tests.map((t) => [t.path, t.fn, t.line])).toEqual([
      ['src/a.spec.ts', 'refs.kinds', 2],
      ['src/a.spec.ts', 'refs.gone', null],
    ]);
  });

  it('scopePaths: each scope path with whether it exists (spec 000025)', () => {
    expect(rule('000005').scope).toEqual([{ path: 'src', exists: true }]);
  });

  it('specMentions: the rules that the body names, and the specs that name the rule (spec 000026)', () => {
    expect(rule('000004').mentions.map((m) => m.text)).toEqual([
      '000005',
      'github.com/o/kit:000017',
      'github.com/x/other:000001',
      '@v1:000005',
    ]);
    expect(rule('000005').mentionedBy).toEqual(['000004']);
  });

  it('externalReferences: a reference to a different repository links there and is not broken (spec 000105)', () => {
    const [, kit, other, atRef] = rule('000004').mentions;
    expect(kit.target).toMatchObject({ id: 'github.com/o/kit:000017', ok: true });
    expect(other.target).toMatchObject({ id: null, ok: true });
    expect(other.target.place).toMatchObject({ host: 'github.com', owner: 'x', repo: 'other', ref: null, id: '000001' });
    expect(atRef.target.place).toMatchObject({ repo: 'demo', ref: 'v1', id: '000005' });
    const locked = demoCatalog({
      'specs/.upstream/github.com/o/kit/conventions/specs/format/000017_reference.md': null,
      'spezi.lock': `[upstream."github.com/o/kit"]\nref = "v1"\ncommit = "${'b'.repeat(40)}"\ninclude = []\nhash = "x"\n`,
    });
    expect(locked.byId.get('000004')!.mentions[1].target.place).toMatchObject({
      owner: 'o',
      repo: 'kit',
      ref: 'b'.repeat(40),
    });
  });

  it('sectionReferences: finds each reference in the files of code_dirs with path and line (spec 000019)', () => {
    expect(catalog.codeRefs.map((r) => [r.ref, r.path, r.line, r.target.ok])).toEqual([
      ['000004', 'src/a.ts', 3, true],
      ['000099', 'src/a.ts', 8, false],
      ['github.com/x/other:000001', 'src/a.ts', 9, true],
    ]);
    expect(rule('000004').codeRefs.map((r) => r.line)).toEqual([3]);
  });

  it('referenceContext: four lines before and after a reference (spec 000071)', () => {
    const broken = catalog.codeRefs[1];
    expect(broken.from).toBe(4);
    expect(broken.context).toHaveLength(7);
  });

  it('issues: the errors come first, then the warnings (spec 000116)', () => {
    const all = issues(catalog.report);
    const firstWarning = all.findIndex((f) => f.level === 'warning');
    expect(all.slice(0, catalog.report.errors.length).every((f) => f.level === 'error')).toBe(true);
    expect(firstWarning === -1 || firstWarning === catalog.report.errors.length).toBe(true);
  });

  it('badges: each reference of the body links to its rule in the explorer (spec 000117)', () => {
    const body = `A ${S} 000005, @v1:000005) and ${S} github.com/x/other:000001).\n\n\`\`\`\n${S} 000005)\n\`\`\``;
    const out = withBadges(body, '', catalog.scope);
    expect(out).toContain(`[\`000005\`](/github.com/o/demo@${DEMO_COMMIT}:000005)`);
    expect(out).toContain('[`@v1:000005`](/github.com/o/demo@v1:000005)');
    expect(out).toContain('[`github.com/x/other:000001`](/github.com/x/other:000001)');
    expect(out.endsWith(`\`\`\`\n${S} 000005)\n\`\`\``)).toBe(true);
  });
});
