/**
 * The pure functions of the pages: list filters, list groups, the code excerpt of a reference,
 * the links to the forge and the field table of a schema. They hold no state, so the unit tests
 * call them directly.
 */
import type { CodeRef, Rule } from './catalog';
import { shownStatus } from './catalog';
import type { RepoId } from './source/forge';

/** The kinds of the kit, in the order of `specs/README.md`. */
export const KINDS = [
  'functional',
  'non-functional',
  'protocol',
  'structure',
  'style',
  'convention',
  'workflow',
  'agent',
  'decision',
] as const;
export const STATUSES = ['approved', 'draft', 'replaced', 'removed', 'error'] as const;
export const ORIGINS = ['own', 'upstream'] as const;

export interface SpecFilter {
  readonly q: string;
  readonly status: string;
  readonly kind: string;
  /** `''` all, `own` the specs of the project, `upstream` the rules of the copies (spec 000115). */
  readonly origin: string;
}

/**
 * The search matches the number, the rule ID and the title, without case (spec 000012). An
 * empty filter shows every status, every kind and every origin (spec 000013, 000115).
 */
export function filterSpecs(rules: readonly Rule[], f: SpecFilter): Rule[] {
  const q = f.q.trim().toLowerCase();
  return rules.filter(
    (r) =>
      (!f.status || shownStatus(r) === f.status) &&
      (!f.kind || r.kind === f.kind) &&
      (!f.origin || (f.origin === 'upstream') === (r.repo !== '')) &&
      (!q ||
        r.num.includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.fullId.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q)),
  );
}

export interface SpecGroup {
  readonly key: string;
  readonly repo: string;
  readonly kind: string;
  readonly topic: string;
  readonly rules: readonly Rule[];
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Groups by origin, kind, area and topic in the order of `specs/README.md`, which sorts by rule
 * ID. Inside a topic, the specs sort by number (spec 000011).
 */
export function groupSpecs(rules: readonly Rule[]): SpecGroup[] {
  const groups = new Map<string, Rule[]>();
  for (const r of [...rules].sort((a, b) => cmp(a.repo, b.repo) || cmp(a.fullId, b.fullId))) {
    const key = `${r.repo}|${r.fullId.split('/').slice(0, -1).join('/')}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.entries()].map(([key, list]) => ({
    key,
    repo: list[0].repo,
    kind: list[0].kind,
    topic: `${list[0].area} / ${list[0].topic}`,
    rules: [...list].sort((a, b) => cmp(a.num, b.num)),
  }));
}

export interface RefFilter {
  readonly q: string;
  /** `''` all, `ok` with a spec, `none` without a spec. */
  readonly spec: string;
}

/**
 * The filter `Spec` limits the list to one group; the search matches the rule ID and the path,
 * without case (spec 000021, 000072).
 */
export function filterRefs(rows: readonly CodeRef[], f: RefFilter): CodeRef[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (!f.spec || (f.spec === 'ok') === row.target.ok) &&
      (!q || row.ref.toLowerCase().includes(q) || row.path.toLowerCase().includes(q)),
  );
}

/** The item of a reference in the URL: its file path and its line (spec 000009). */
export function refItem(ref: Pick<CodeRef, 'path' | 'line'>): string {
  return `${ref.path}/${ref.line}`;
}

/** The reference of an item of the URL. */
export function refOfItem(rows: readonly CodeRef[], id: string, item: string): CodeRef | null {
  return rows.find((r) => r.ref === id && refItem(r) === item) ?? null;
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
 * A link to a file, a folder or a line on the forge at the commit SHA of the source
 * (spec 000017, 000020, 000022, 000024, 000025).
 */
export function blobUrl(id: RepoId, sha: string, path: string, line?: number | null): string {
  const file = path
    .split('/')
    .filter((p) => p && p !== '.')
    .map(encodeURIComponent)
    .join('/');
  const base = `https://${id.host}/${id.owner}/${id.repo}`;
  const anchor = line ? `#L${line}` : '';
  switch (id.host) {
    case 'gitlab.com':
      return `${base}/-/${file ? 'blob' : 'tree'}/${sha}/${file}${anchor}`;
    case 'codeberg.org':
      return `${base}/src/commit/${sha}/${file}${anchor}`;
    default:
      return `${base}/${file ? 'blob' : 'tree'}/${sha}/${file}${anchor}`;
  }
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
