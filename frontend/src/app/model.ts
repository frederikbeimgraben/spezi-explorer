/**
 * The data of the API and the pure functions of the pages: list filters, list groups and the
 * code excerpt of a reference. The functions hold no state, so the unit tests call them directly.
 */

import type { UmlView } from './uml';

export interface PathRef {
  path: string;
  exists: boolean;
}

export interface TestRef {
  entry: string;
  path: string;
  fn: string;
  line: number | null;
  exists: boolean;
}

export interface CodeRef {
  ref: string;
  /** (spec 000105): the repository of a reference with a repository name. */
  repo?: string | null;
  path: string;
  line: number;
  text: string;
  from: number;
  context: string[];
}

export interface Spec {
  id: string;
  num: string;
  file: string;
  title: string;
  kind: string;
  status: string;
  owner: string;
  updated: string;
  replacedBy: string | null;
  tests: TestRef[];
  implementation: PathRef[] | null;
  scope: PathRef[];
  body: string;
  errors: string[];
  codeRefs: CodeRef[];
  mentions: string[];
  /** (spec 000105): the rule IDs of other repositories that the body names. */
  external?: ExternalId[];
  mentionedBy: string[];
  replaces: string[];
  /** (spec 000102): `version` and `media_type` of a protocol spec, else null. */
  version: string | null;
  mediaType: string | null;
  /** (spec 000103): the parsed schema file of a protocol spec, else null. */
  schema: unknown;
  schemaFile: string | null;
  /** (spec 000104): the protocol specs of `protocols`, and the reverse. */
  protocols: string[];
  usedBy: string[];
}

export interface SourceIndex {
  repo: string;
  ref: string;
  sha: string;
  specs: Spec[];
  broken: CodeRef[];
  /** (spec 000105): the references to a spec of another repository. */
  external?: CodeRef[];
  /** (spec 000095): the views of `specs/uml/`; empty when the source has none. */
  uml: UmlView[];
}

/** A rule ID of another repository. */
export interface ExternalId {
  repo: string;
  id: string;
}

export interface RepoRefs {
  repo: string;
  defaultBranch: string;
  branches: string[];
  tags: string[];
}

/** A reference with whether it names a spec at the source. */
export interface RefRow extends CodeRef {
  ok: boolean;
}

export const KINDS = ['functional', 'non-functional', 'style', 'protocol'] as const;
export const STATUSES = ['approved', 'draft', 'replaced', 'removed', 'error'] as const;
export const ORG = 'STUPA-MAKERS';
export const DEFAULT_REPO = 'STUPA-Workflow';

/** (spec 000005): a commit SHA has 7 to 40 hexadecimal characters. */
export const SHA_RE = /^[0-9a-fA-F]{7,40}$/;
/** The form of a rule ID. */
export const RULE_ID_RE = /^(F|NF|S|P)(\/[a-z0-9-]+)+\/[0-9]{6}$/;

/** (spec 000014): a spec with a format violation has the status `error`. */
export function statusOf(spec: Spec): string {
  return spec.errors.length ? 'error' : spec.status;
}

export interface SpecFilter {
  q: string;
  status: string;
  kind: string;
}

/**
 * (spec 000012) and (spec 000013): the search matches the number, the rule ID
 * and the title, without case. An empty filter shows every status and every kind.
 */
export function filterSpecs(specs: readonly Spec[], f: SpecFilter): Spec[] {
  const q = f.q.trim().toLowerCase();
  return specs.filter(
    (s) =>
      (!f.status || statusOf(s) === f.status) &&
      (!f.kind || s.kind === f.kind) &&
      (!q ||
        s.num.includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q)),
  );
}

export interface SpecGroup {
  key: string;
  kind: string;
  topic: string;
  specs: Spec[];
}

/**
 * (spec 000011): groups by kind, area and topic in the order of the index of
 * `specs/README.md`, which sorts by rule ID. Inside a topic, the specs sort by number.
 */
export function groupSpecs(specs: readonly Spec[]): SpecGroup[] {
  const groups = new Map<string, SpecGroup>();
  for (const s of [...specs].sort((a, b) => cmp(a.id, b.id))) {
    const parts = s.id.split('/');
    const key = parts.slice(0, -1).join('/');
    let group = groups.get(key);
    if (!group) {
      group = { key, kind: s.kind, topic: parts.slice(1, -1).join(' / '), specs: [] };
      groups.set(key, group);
    }
    group.specs.push(s);
  }
  for (const g of groups.values()) g.specs.sort((a, b) => cmp(a.num, b.num));
  return [...groups.values()];
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** (spec 000021): every reference; the ones without a spec come first. */
export function refRows(index: SourceIndex | null): RefRow[] {
  if (!index) return [];
  const ok = index.specs.flatMap((s) => s.codeRefs.map((r) => ({ ...r, ok: true })));
  const external = (index.external ?? []).map((r) => ({ ...r, ok: true }));
  return [...index.broken.map((r) => ({ ...r, ok: false })), ...ok, ...external];
}

export interface RefFilter {
  q: string;
  /** `''` all, `ok` with a spec, `none` without a spec. */
  spec: string;
}

/**
 * (spec 000021) and (spec 000072): the filter `Spec` limits the list
 * to one group; the search matches the rule ID and the path, without case.
 */
export function filterRefs(rows: readonly RefRow[], f: RefFilter): { row: RefRow; i: number }[] {
  const q = f.q.trim().toLowerCase();
  return rows
    .map((row, i) => ({ row, i }))
    .filter(
      ({ row }) =>
        (!f.spec || (f.spec === 'ok') === row.ok) &&
        (!q || row.ref.toLowerCase().includes(q) || row.path.toLowerCase().includes(q)),
    );
}

/**
 * (spec 000071): the lines around a reference as a fenced code block, with line
 * numbers. The common indent goes, so a deep line still fits. Each line starts with its number,
 * so no line of the code can close the fence.
 */
export function codeExcerpt(ref: Pick<CodeRef, 'from' | 'context'>): string {
  const filled = ref.context.filter((l) => l.trim());
  const indent = filled.length
    ? Math.min(...filled.map((l) => l.length - l.trimStart().length))
    : 0;
  const width = String(ref.from + ref.context.length - 1).length;
  const lines = ref.context.map(
    (l, i) => `${String(ref.from + i).padStart(width)}  ${l.slice(indent)}`,
  );
  return '```\n' + lines.join('\n') + '\n```';
}

/**
 * (spec 000020), (spec 000017): a link to GitHub at the commit SHA of
 * the source, with the line when one is given.
 */
export function blobUrl(repo: string, sha: string, path: string, line?: number | null): string {
  const file = path
    .split('/')
    .filter((p) => p && p !== '.')
    .map(encodeURIComponent)
    .join('/');
  const kind = file ? 'blob' : 'tree';
  return `https://github.com/${ORG}/${encodeURIComponent(repo)}/${kind}/${sha}/${file}${line ? `#L${line}` : ''}`;
}

/** One row of the field table of a schema. */
export interface SchemaField {
  path: string;
  type: string;
  required: boolean;
  description: string;
}

type SchemaNode = Record<string, unknown>;

function isNode(v: unknown): v is SchemaNode {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function typeOf(node: SchemaNode): string {
  const t = node['type'];
  const base = Array.isArray(t) ? t.join(' | ') : typeof t === 'string' ? t : '';
  const values = node['enum'];
  if (Array.isArray(values)) return values.map((v) => JSON.stringify(v)).join(' | ');
  if ('const' in node) return JSON.stringify(node['const']);
  const format = node['format'];
  return typeof format === 'string' ? `${base || 'string'} (${format})` : base;
}

/**
 * (spec 000103): one row for each field of a JSON Schema. A nested field has the path
 * of its parent, a `.` and its name; an array item has `[]` after the path of the array.
 */
export function schemaFields(schema: unknown): SchemaField[] {
  const rows: SchemaField[] = [];
  const walk = (node: unknown, path: string): void => {
    if (!isNode(node)) return;
    const props = node['properties'];
    if (isNode(props)) {
      const req = Array.isArray(node['required']) ? (node['required'] as unknown[]) : [];
      for (const [name, child] of Object.entries(props)) {
        if (!isNode(child)) continue;
        const p = path ? `${path}.${name}` : name;
        const description = child['description'];
        rows.push({
          path: p,
          type: typeOf(child),
          required: req.includes(name),
          description: typeof description === 'string' ? description : '',
        });
        walk(child, p);
      }
    }
    const items = node['items'];
    if (isNode(items)) {
      const p = `${path}[]`;
      if (!isNode(items['properties'])) {
        const description = items['description'];
        rows.push({
          path: p,
          type: typeOf(items),
          required: false,
          description: typeof description === 'string' ? description : '',
        });
      }
      walk(items, p);
    }
  };
  walk(schema, '');
  return rows;
}

/**
 * (spec 000105): the ref to open in another repository: the same branch or tag
 * when it has it, else its default branch. Without its refs yet, the same name.
 */
export function externalRef(ref: string, other: RepoRefs | undefined): string {
  if (!other) return ref;
  return other.branches.includes(ref) || other.tags.includes(ref) ? ref : other.defaultBranch;
}
