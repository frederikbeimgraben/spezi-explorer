/**
 * The catalog of one commit: the rules, the code references, the structures and the issues
 * that the pages show. It reads the files of the snapshot with the port of spezi, so the
 * explorer and `spezi check` read the same rules (spec 000010, 000019, 000101, 000118).
 */
import type { Place } from './place';
import { knownHost, type RepoId } from './source/forge';
import type { Finding, Report } from './spezi/api';
import type { Files } from './spezi/files';
import { readLock } from './spezi/lock';
import { IN_FORCE, KINDS, Project, Spec, hidden, kindOf, shownPath, type Status } from './spezi/project';
import { basename, splitlines } from './spezi/py';
import { ITEM, items } from './spezi/refs';
import { sectionsOf, schemaPath } from './spezi/sections';

/** The largest file that the reference search reads, in bytes (spec 000034). */
export const MAX_SCAN_BYTES = 1_000_000;
/** The lines before and after a reference (spec 000071). */
export const CONTEXT_LINES = 4;

export interface PathRef {
  readonly path: string;
  readonly exists: boolean;
}

export interface TestRef {
  readonly entry: string;
  readonly path: string;
  readonly fn: string;
  readonly line: number | null;
  readonly exists: boolean;
}

/** Where a reference to a rule leads (spec 000105). */
export interface Target {
  /** The ID of the rule in this source, or null when it is in a different repository. */
  readonly id: string | null;
  /** The place of the rule in the explorer, or null for a host that the app does not read. */
  readonly place: Place | null;
  /** The reference names a rule in force of this source, or a rule of a different repository. */
  readonly ok: boolean;
}

/** One reference in the text of a spec (spec 000026, 000117). */
export interface Mention {
  readonly text: string;
  readonly target: Target;
}

/** One reference to a rule in a code file (spec 000019). */
export interface CodeRef {
  /** The text of the reference, for example `000017` or `github.com/o/r:000017`. */
  readonly ref: string;
  readonly target: Target;
  readonly path: string;
  readonly line: number;
  readonly text: string;
  /** The number of the first line of `context`. */
  readonly from: number;
  readonly context: readonly string[];
}

/** One rule of the source: a spec of the project or a rule of an upstream copy. */
export interface Rule {
  /** `000017` for a spec of the project, `github.com/o/r:000017` for an upstream rule. */
  readonly id: string;
  readonly num: string;
  /** The upstream repository, or `''` for a spec of the project. */
  readonly repo: string;
  /** `F/area/topic/000017`, the order of `specs/README.md`. */
  readonly fullId: string;
  readonly area: string;
  readonly topic: string;
  readonly file: string;
  readonly title: string;
  readonly kind: string;
  readonly status: string;
  readonly owner: string;
  readonly updated: string;
  readonly replacedBy: Mention | null;
  readonly replaces: readonly Mention[];
  readonly tests: readonly TestRef[];
  /** Null for `implementation: null` (spec 000023). */
  readonly implementation: readonly PathRef[] | null;
  readonly scope: readonly PathRef[];
  readonly body: string;
  readonly errors: readonly string[];
  readonly version: string | null;
  readonly mediaType: string | null;
  readonly schema: unknown;
  readonly schemaFile: string | null;
  readonly protocols: readonly Mention[];
  readonly mentions: readonly Mention[];
  readonly codeRefs: readonly CodeRef[];
  readonly mentionedBy: readonly string[];
  readonly usedBy: readonly string[];
}

/** One row of the table `## Elements` of a structure spec (spec 000097). */
export interface Element {
  readonly name: string;
  readonly path: string;
  readonly meaning: string;
}

/** One structure spec (spec 000095). */
export interface Structure {
  readonly rule: Rule;
  /** The kind of the diagram: `class`, `state`, `sequence`, `entity` or `component`. */
  readonly diagramKind: string;
  readonly diagram: string;
  readonly elements: readonly Element[];
}

export interface Catalog {
  readonly source: RepoId;
  readonly commit: string;
  readonly rules: readonly Rule[];
  readonly byId: ReadonlyMap<string, Rule>;
  readonly codeRefs: readonly CodeRef[];
  readonly structures: readonly Structure[];
  readonly report: Report;
  /** What `resolve` needs for this commit. */
  readonly scope: Scope;
}

/** What the resolution of a reference needs. */
export interface Scope {
  readonly source: RepoId;
  readonly commit: string;
  /** The status of each rule of the source by ID. */
  readonly status: ReadonlyMap<string, Status | null>;
  readonly copies: ReadonlySet<string>;
  /** The commit of each upstream in `spezi.lock`. */
  readonly locked: ReadonlyMap<string, string>;
}

function place(id: RepoId, ref: string | null, rule: string | null): Place {
  return { ...id, ref, page: 'specs', id: rule, item: null };
}

function repoOf(long: string): RepoId | null {
  const parts = long.split('/');
  const host = knownHost(parts[0] ?? '');
  return host === null || parts.length < 3
    ? null
    : { host, owner: parts.slice(1, -1).join('/'), repo: parts[parts.length - 1] };
}

function sameRepo(a: RepoId, b: RepoId): boolean {
  return a.host === b.host && a.owner.toLowerCase() === b.owner.toLowerCase() && a.repo.toLowerCase() === b.repo.toLowerCase();
}

/**
 * Where a reference leads (spec 000105). `owner` is the repository of the text: `''` for a
 * spec of the project, else the upstream of the copy.
 */
export function resolve(ref: string, owner: string, scope: Scope): Target {
  const cut = ref.lastIndexOf(':');
  const num = ref.slice(cut + 1);
  const head = cut < 0 ? '' : ref.slice(0, cut);
  const at = head.indexOf('@');
  const named = at < 0 ? head : head.slice(0, at);
  const atRef = at < 0 ? null : head.slice(at + 1);
  const repo = named || owner;
  const own = repo === '' || (repoOf(repo) !== null && sameRepo(repoOf(repo) as RepoId, scope.source));
  if (own && atRef === null) {
    const status = scope.status.get(num);
    return { id: num, place: place(scope.source, scope.commit, num), ok: IN_FORCE.has(status ?? null) && scope.status.has(num) };
  }
  if (own) return { id: null, place: place(scope.source, atRef, num), ok: true };
  const long = `${repo}:${num}`;
  if (atRef === null && scope.copies.has(repo) && scope.status.has(long)) {
    return { id: long, place: place(scope.source, scope.commit, long), ok: IN_FORCE.has(scope.status.get(long) ?? null) };
  }
  const other = repoOf(repo);
  const ref2 = atRef ?? scope.locked.get(repo) ?? null;
  return { id: null, place: other === null ? null : place(other, ref2, num), ok: !scope.copies.has(repo) || atRef !== null };
}

function list(value: unknown): readonly string[] {
  return Array.isArray(value) ? (value as string[]) : [];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function testRef(entry: string, files: Files): TestRef {
  const cut = entry.indexOf(':');
  const path = cut < 0 ? entry : entry.slice(0, cut);
  const fn = cut < 0 ? '' : entry.slice(cut + 1);
  const exists = files.isFile(path);
  const source = exists ? files.textIgnore(path) : undefined;
  const name = fn.split('.').pop() ?? '';
  const pattern = new RegExp(
    String.raw`(\bdef|\bfunction|\bit\(|\btest\(|\bdescribe\()\s*['"\x60]?${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\b`,
  );
  const index = source === undefined || !name ? -1 : splitlines(source).findIndex((l) => pattern.test(l));
  return { entry, path, fn, line: index < 0 ? null : index + 1, exists };
}

function paths(values: readonly string[], files: Files): PathRef[] {
  return values.map((p) => ({ path: p, exists: p.replace(/\/+$/, '') === '' || files.exists(p.replace(/\/+$/, '')) }));
}

function schemaOf(spec: Spec, files: Files): [unknown, string | null] {
  const path = schemaPath(spec.path);
  const source = spec.prefix === 'P' && files.isFile(path) ? files.textIgnore(path) : undefined;
  if (source === undefined) return [null, null];
  try {
    return [JSON.parse(source) as unknown, path];
  } catch {
    return [null, null];
  }
}

function mentions(body: string, owner: string, scope: Scope, self: string): Mention[] {
  const seen = new Set<string>();
  return items(body)
    .map((i) => i.text)
    .filter((t) => new RegExp(`^${ITEM.source}$`).test(t))
    .filter((t) => (seen.has(t) ? false : (seen.add(t), true)))
    .map((t) => ({ text: t, target: resolve(t, owner, scope) }))
    .filter((m) => m.target.id !== self);
}

function errorsOf(report: Report, path: string): string[] {
  const shown = shownPath(path);
  return report.errors.filter((e) => e.file === shown || e.file === path).map((e) => e.message);
}

function areaTopic(spec: Spec): [string, string] {
  const parts = spec.fullId.split('/');
  return [parts[1] ?? '', parts[2] ?? ''];
}

function ruleOf(spec: Spec, files: Files, scope: Scope, report: Report): Omit<Rule, 'codeRefs' | 'mentionedBy' | 'usedBy'> {
  const meta = spec.meta;
  const id = spec.short;
  const [schema, schemaFile] = schemaOf(spec, files);
  const implementation = meta.get('implementation');
  const replacedBy = text(meta.get('replaced_by'));
  const [area, topic] = areaTopic(spec);
  return {
    id,
    num: spec.number,
    repo: spec.repo,
    fullId: spec.fullId,
    area,
    topic,
    file: spec.path,
    title: spec.title || basename(spec.path),
    kind: KINDS.find(([, p]) => p === spec.prefix)?.[2] ?? text(meta.get('kind')),
    status: spec.status ?? text(meta.get('status')),
    owner: text(meta.get('owner')),
    updated: text(meta.get('updated')),
    replacedBy: replacedBy ? { text: replacedBy, target: resolve(replacedBy, spec.repo, scope) } : null,
    replaces: (spec.entries('replaces') ?? []).map((t) => ({ text: t, target: resolve(t, spec.repo, scope) })),
    tests: (spec.entries('tests') ?? []).map((e) => testRef(e, files)),
    implementation: Array.isArray(implementation) ? paths(implementation as string[], files) : null,
    scope: paths(list(meta.get('scope')), files),
    body: spec.body,
    errors: spec.repo ? [] : errorsOf(report, spec.path),
    version: meta.has('version') ? text(meta.get('version')) : null,
    mediaType: meta.has('media_type') ? text(meta.get('media_type')) : null,
    schema,
    schemaFile,
    protocols: (spec.entries('protocols') ?? []).map((t) => ({ text: t, target: resolve(t, spec.repo, scope) })),
    mentions: mentions(spec.body, spec.repo, scope, id),
  };
}

/** A rule for a file that the port cannot read: it stays in the list with its errors (spec 000014). */
function brokenRule(path: string, report: Report): Omit<Rule, 'codeRefs' | 'mentionedBy' | 'usedBy'> {
  const found = kindOf(path.slice('specs/'.length));
  const [prefix, kind, below] = found ?? ['', '', []];
  const name = basename(path);
  return {
    id: name.slice(0, 6),
    num: name.slice(0, 6),
    repo: '',
    fullId: [prefix, ...below.slice(0, -1), name.slice(0, 6)].join('/'),
    area: below[0] ?? '',
    topic: below[1] ?? '',
    file: path,
    title: name,
    kind,
    status: '',
    owner: '',
    updated: '',
    replacedBy: null,
    replaces: [],
    tests: [],
    implementation: [],
    scope: [],
    body: '',
    errors: errorsOf(report, path),
    version: null,
    mediaType: null,
    schema: null,
    schemaFile: null,
    protocols: [],
    mentions: [],
  };
}

function codeFiles(project: Project): string[] {
  return project.config.codeDirs.flatMap((folder) =>
    project.files
      .below(folder.replace(/\/+$/, ''))
      .filter((p) => project.config.codeSuffixes.has(`.${p.split('.').pop() ?? ''}`) && !p.split('/').includes('node_modules')),
  );
}

/** Each reference in the code files of `code_dirs`, in path order (spec 000019, 000071). */
export function codeRefs(project: Project, scope: Scope): CodeRef[] {
  const exact = new RegExp(`^${ITEM.source}$`);
  return codeFiles(project).flatMap((path) => {
    const source = project.files.textIgnore(path);
    if (source === undefined || source.length > MAX_SCAN_BYTES) return [];
    const lines = source.split('\n');
    const starts = lines.reduce<number[]>((acc, l, i) => [...acc, i === 0 ? 0 : acc[i - 1] + lines[i - 1].length + 1], []);
    const lineOf = (offset: number): number => {
      let i = 0;
      while (i + 1 < starts.length && starts[i + 1] <= offset) i += 1;
      return i + 1;
    };
    return items(source)
      .filter((i) => exact.test(i.text))
      .map((i): CodeRef => {
        const line = lineOf(i.start);
        const from = Math.max(1, line - CONTEXT_LINES);
        return {
          ref: i.text,
          target: resolve(i.text, '', scope),
          path,
          line,
          text: lines[line - 1].trim().slice(0, 200),
          from,
          context: lines.slice(from - 1, line + CONTEXT_LINES),
        };
      });
  });
}

const ELEMENTS_HEAD = /^\|\s*Element\s*\|\s*Path\s*\|\s*Meaning\s*\|$/;

function cell(text: string): string {
  const t = text.trim();
  return t.startsWith('`') && t.endsWith('`') && t.length > 1 ? t.slice(1, -1) : t;
}

/** The rows of the table `## Elements`. */
export function elementsOf(section: string): Element[] {
  const rows = splitlines(section)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'));
  if (rows.length < 2 || !ELEMENTS_HEAD.test(rows[0])) return [];
  return rows.slice(2).flatMap((row) => {
    const cells = row.replace(/^\||\|$/g, '').split('|');
    return cells.length === 3 ? [{ name: cell(cells[0]), path: cell(cells[1]), meaning: cells[2].trim() }] : [];
  });
}

const DIAGRAM_KINDS: readonly [string, string][] = [
  ['classDiagram', 'class'],
  ['stateDiagram', 'state'],
  ['sequenceDiagram', 'sequence'],
  ['erDiagram', 'entity'],
  ['flowchart', 'component'],
  ['graph', 'component'],
];

/** The diagram and the elements of a structure spec (spec 000096, 000097). */
export function structureOf(rule: Rule): Structure {
  const sections = sectionsOf(rule.body);
  const block = /^```mermaid\n([\s\S]*?)^```/m.exec(sections.get('## Diagram') ?? '');
  const diagram = block?.[1] ?? '';
  const first = diagram.trim().split(/\s/, 1)[0] ?? '';
  return {
    rule,
    diagramKind: DIAGRAM_KINDS.find(([head]) => first.startsWith(head))?.[1] ?? '',
    diagram,
    elements: elementsOf(sections.get('## Elements') ?? ''),
  };
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** The order of the list: the rules of the project by rule ID, then the upstream rules. */
function order(a: Rule, b: Rule): number {
  return compare(a.repo, b.repo) || compare(a.fullId, b.fullId);
}

/** Build the catalog of one commit from its files and the report of the check. */
export function buildCatalog(source: RepoId, commit: string, files: Files, report: Report): Catalog {
  let project: Project;
  try {
    project = Project.open(files);
  } catch {
    const scope: Scope = { source, commit, status: new Map(), copies: new Set(), locked: new Map() };
    return { source, commit, rules: [], byId: new Map(), codeRefs: [], structures: [], report, scope };
  }
  const [own] = project.load();
  const upstream = project.loadUpstream();
  const specs = [...own, ...upstream];
  const locked = readLockSafe(files);
  const scope: Scope = {
    source,
    commit,
    status: new Map(specs.map((s) => [s.short, s.status])),
    copies: project.copies(),
    locked,
  };
  const known = new Set(own.map((s) => s.path));
  const broken = files.paths
    .filter((p) => p.startsWith('specs/') && p.endsWith('.md') && !hidden(p.slice('specs/'.length)) && !known.has(p))
    .filter((p) => kindOf(p.slice('specs/'.length)) !== null)
    .map((p) => brokenRule(p, report));
  const base = [...specs.map((s) => ruleOf(s, files, scope, report)), ...broken];
  const refs = codeRefs(project, scope);
  const rules = base
    .map(
      (r): Rule => ({
        ...r,
        codeRefs: refs.filter((c) => c.target.id === r.id),
        mentionedBy: base.filter((o) => o.id !== r.id && o.mentions.some((m) => m.target.id === r.id)).map((o) => o.id),
        usedBy: base.filter((o) => o.protocols.some((m) => m.target.id === r.id)).map((o) => o.id),
      }),
    )
    .sort(order);
  const structures = rules.filter((r) => r.kind === 'structure').map(structureOf);
  return { source, commit, rules, byId: new Map(rules.map((r) => [r.id, r])), codeRefs: refs, structures, report, scope };
}

function readLockSafe(files: Files): Map<string, string> {
  try {
    return new Map([...readLock(files)].map(([repo, l]) => [repo, l.commit]));
  } catch {
    return new Map();
  }
}

/** The status that the list shows: `error` for a file with a format error (spec 000014). */
export function shownStatus(rule: Rule): string {
  return rule.errors.length ? 'error' : rule.status;
}

/** Errors first, then warnings, each in the order of the check (spec 000116). */
export function issues(report: Report): (Finding & { readonly level: 'error' | 'warning' })[] {
  return [
    ...report.errors.map((f) => ({ ...f, level: 'error' as const })),
    ...report.warnings.map((f) => ({ ...f, level: 'warning' as const })),
  ];
}
