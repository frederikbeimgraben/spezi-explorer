/**
 * Check the fixed sections of protocol, structure and decision specs, and the headings of the
 * rest. A port of `sections.py` of the kit. The texts of JSON and JSON Schema errors can differ
 * from the kit, because the kit uses the parser and the validator of Python.
 */
import { Validator } from '@cfworker/json-schema';
import type { Context } from './context';
import { where } from './context';
import { Spec } from './project';
import { escape, findall, repr, sorted, splitlines, strip } from './py';

const PROTOCOL_SECTIONS = ['## Transport', '## Schema', '## Example', '## Compatibility'];
export const SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema';
const JSON_BLOCK = /^```json\n([\s\S]*?)^```/gm;
const FENCE = /^```/gm;
const STRUCTURE_SECTIONS = ['## Diagram', '## Elements'];
const DECISION_SECTIONS = ['## Context', '## Decision', '## Alternatives', '## Consequences'];

export const DIAGRAMS: ReadonlyMap<string, readonly string[]> = new Map([
  ['class', ['classDiagram']],
  ['state', ['stateDiagram-v2']],
  ['sequence', ['sequenceDiagram']],
  ['entity', ['erDiagram']],
  ['component', ['flowchart']],
]);
const MERMAID_STYLE =
  /^[ \t]*(?:(?:style|linkStyle)[ \t]+\S+[ \t]+\S|(?:classDef|click|cssClass)[ \t])|:::/m;
export const MERMAID_BLOCK = /^```mermaid\n([\s\S]*?)^```/gm;
export const ELEMENTS_HEAD = '| Element | Path | Meaning |';
const NAME = '[A-Za-z_][A-Za-z0-9_-]*';
const CLASS_LINK = String.raw`(?:<\|--|\*--|o--|-->|<--|--\*|--o|--\|>|\.\.\|>|<\|\.\.|\.\.>|<\.\.|--|\.\.)`;
export const FIND_ELEMENTS: ReadonlyMap<string, readonly RegExp[]> = new Map([
  [
    'class',
    [
      new RegExp(String.raw`^\s*class\s+(${NAME})`, 'gm'),
      new RegExp(String.raw`^\s*(${NAME})\s*(?:"[^"]*"\s*)?${CLASS_LINK}\s*(?:"[^"]*"\s*)?(${NAME})`, 'gm'),
    ],
  ],
  [
    'state',
    [
      new RegExp(String.raw`^\s*state\s+(?:"[^"]*"\s+as\s+)?(${NAME})`, 'gm'),
      new RegExp(String.raw`^\s*(\[\*\]|${NAME})\s*-->\s*(\[\*\]|${NAME})`, 'gm'),
    ],
  ],
  [
    'sequence',
    [
      new RegExp(String.raw`^\s*(?:participant|actor)\s+(${NAME})`, 'gm'),
      new RegExp(String.raw`^\s*(${NAME})\s*(?:-->>|->>|-->|->|--x|-x|--\)|-\))[+-]?\s*(${NAME})\s*:`, 'gm'),
    ],
  ],
  [
    'entity',
    [
      new RegExp(String.raw`^\s*(${NAME})\s*\{`, 'gm'),
      new RegExp(String.raw`^\s*(${NAME})\s*[|}o][|o]?(?:--|\.\.)[|o][|{o]?\s*(${NAME})\s*:`, 'gm'),
    ],
  ],
]);

type Errors = string[];

/** The text below each `##` heading of a body. */
export function sectionsOf(body: string): Map<string, string> {
  const parts = body.split(/^(## .+)$/m);
  const out = new Map<string, string>();
  for (let i = 1; i < parts.length - 1; i += 2) out.set(parts[i], parts[i + 1]);
  return out;
}

/** The Markdown headings of a body, outside code blocks. */
export function headings(spec: Spec): string[] {
  const lines = splitlines(spec.body);
  const fences = lines.map((l, i) => (l.startsWith('```') ? i : -1)).filter((i) => i >= 0);
  return lines.filter((line, i) => line.startsWith('#') && fences.filter((f) => f < i).length % 2 === 0);
}

function same(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** The path of the schema file beside a protocol spec. */
export function schemaPath(specPath: string): string {
  return `${specPath.slice(0, -'.md'.length)}.schema.json`;
}

function isJson(mediaType: unknown): boolean {
  return mediaType === 'application/json' || String(mediaType).endsWith('+json');
}

function name(path: string): string {
  return path.split('/').pop() ?? path;
}

function plainProtocol(ctx: Context, rel: string, schema: string, sections: Map<string, string>): Errors {
  const hasTable = /^\|/m.test(sections.get('## Schema') ?? '');
  return [
    ...(ctx.project.files.exists(schema) ? [`${rel}: a format that is not JSON has no schema file (000028)`] : []),
    ...(hasTable ? [] : [`${rel}: ## Schema of a format that is not JSON must hold a table (000028)`]),
  ];
}

function readSchema(ctx: Context, rel: string, schema: string): Record<string, unknown> | string {
  const file = name(schema);
  if (!ctx.project.files.isFile(schema)) return `${rel}: the schema file ${file} is missing (000028)`;
  let data: unknown;
  try {
    data = JSON.parse(ctx.project.files.text(schema) ?? '');
  } catch (error) {
    return `${rel}: ${file} is no JSON: ${(error as Error).message} (000028)`;
  }
  return typeof data === 'object' && data !== null && !Array.isArray(data) && (data as Record<string, unknown>)['$schema'] === SCHEMA_DIALECT
    ? (data as Record<string, unknown>)
    : `${rel}: ${file} must set $schema to ${SCHEMA_DIALECT} (000028)`;
}

const CONTAINERS = new Set(['properties', 'items', 'prefixItems', 'allOf', 'anyOf', 'oneOf', '$ref', 'additionalProperties', 'patternProperties', 'contains', 'dependentSchemas', 'if', 'then', 'else', 'not', 'unevaluatedProperties', 'unevaluatedItems', 'propertyNames']);

function exampleErrors(rel: string, validator: Validator, n: number, block: string): Errors {
  let instance: unknown;
  try {
    instance = JSON.parse(block);
  } catch (error) {
    return [`${rel}: example ${n} is no JSON: ${(error as Error).message} (000029)`];
  }
  return validator
    .validate(instance)
    .errors.filter((e) => !CONTAINERS.has(e.keyword))
    .map((e) => `${rel}: example ${n} at /${e.instanceLocation.replace(/^#\/?/, '')}: ${e.error} (000029)`);
}

function checkExamples(rel: string, schema: Record<string, unknown>, example: string): Errors {
  let validator: Validator;
  try {
    validator = new Validator(schema as never, '2020-12', false);
  } catch (error) {
    return [`${rel}: the schema is no valid JSON Schema 2020-12: ${(error as Error).message} (000028)`];
  }
  const blocks = findall(example, JSON_BLOCK) as string[];
  return blocks.length
    ? blocks.flatMap((b, i) => exampleErrors(rel, validator, i + 1, b))
    : [`${rel}: ## Example has no json code block (000029)`];
}

function checkProtocol(ctx: Context, spec: Spec): Errors {
  const rel = where(spec);
  if (!same(headings(spec), [`# ${spec.title}`, ...PROTOCOL_SECTIONS])) {
    return [`${rel}: the body must have the # title, then ${PROTOCOL_SECTIONS.join(', ')} (000027)`];
  }
  const sections = sectionsOf(spec.body);
  const example = sections.get('## Example') ?? '';
  if (findall(example, FENCE).length < 2) return [`${rel}: ## Example must hold at least one code block (000029)`];
  const schema = schemaPath(spec.path);
  if (!isJson(spec.meta.get('media_type'))) return plainProtocol(ctx, rel, schema, sections);
  const data = readSchema(ctx, rel, schema);
  return typeof data === 'string' ? [data] : checkExamples(rel, data, example);
}

/** The element names that a Mermaid diagram of one kind declares or connects. */
export function diagramElements(diagram: string, kind: string): Set<string> {
  const text = diagram.replace(/%%.*$/gm, '');
  const found = (FIND_ELEMENTS.get(kind) ?? []).flatMap((pattern) =>
    findall(text, pattern).flatMap((m) => (Array.isArray(m) ? m : [m])),
  );
  return new Set(found.filter((n) => n !== '[*]'));
}

/** The name and the path of each row of the element table, or null without a valid table. */
export function elementRows(section: string): [string, string][] | null {
  const lines = splitlines(section)
    .map((ln) => ln.trim())
    .filter((ln) => ln.startsWith('|'));
  if (lines.length < 3 || lines[0].replace(/\s+/g, ' ') !== ELEMENTS_HEAD) return null;
  const cells = lines.slice(2).map((ln) => strip(ln, '|').split('|').map((c) => strip(c.trim(), '`')));
  return cells.some((c) => c.length !== 3) ? null : cells.map((c) => [c[0], c[1]]);
}

function checkRows(ctx: Context, rel: string, rows: [string, string][], diagram: string, kind: string): Errors {
  const limit = ctx.project.config.maxElements;
  const listed = new Set(rows.map(([n]) => n));
  return [
    ...(rows.length > limit ? [`${rel}: ${rows.length} elements; a diagram has at most ${limit} (000037)`] : []),
    ...rows
      .filter(([n]) => !new RegExp(`(?<![A-Za-z0-9_-])${escape(n)}(?![A-Za-z0-9_-])`).test(diagram))
      .map(([n]) => `${rel}: element ${repr(n)} of the table is not in the diagram (000189)`),
    ...rows
      .filter(([, p]) => p !== '-' && !ctx.project.files.exists(p))
      .map(([n, p]) => `${rel}: path ${repr(p)} of element ${repr(n)} does not exist (000192)`),
    ...sorted([...diagramElements(diagram, kind)].filter((n) => !listed.has(n))).map(
      (n) => `${rel}: element ${repr(n)} of the diagram has no row in ## Elements (000190)`,
    ),
  ];
}

function checkStructure(ctx: Context, spec: Spec): Errors {
  const rel = where(spec);
  if (!same(headings(spec), [`# ${spec.title}`, ...STRUCTURE_SECTIONS])) {
    return [`${rel}: the body must have the # title, then ${STRUCTURE_SECTIONS.join(', ')} (000033)`];
  }
  const sections = sectionsOf(spec.body);
  const diagramSection = sections.get('## Diagram') ?? '';
  const blocks = findall(diagramSection, MERMAID_BLOCK) as string[];
  if (blocks.length !== 1 || findall(diagramSection, FENCE).length !== 2) {
    return [`${rel}: ## Diagram must hold exactly one mermaid code block (000034)`];
  }
  const diagram = blocks[0];
  const kind = String(spec.meta.get('diagram') ?? 'None');
  const lines = splitlines(diagram)
    .map((ln) => ln.trim())
    .filter((ln) => ln && !ln.startsWith('%%'));
  const firstWord = lines.length ? lines[0].split(/\s+/)[0] : '';
  const rows = elementRows(sections.get('## Elements') ?? '');
  const allowed = DIAGRAMS.get(kind);
  const head = [
    ...(allowed && !allowed.includes(firstWord)
      ? [`${rel}: a ${kind} diagram must start with ${allowed.join(' or ')} (000187)`]
      : []),
    ...(MERMAID_STYLE.test(diagram) ? [`${rel}: the diagram must not hold styles, colors or click actions (000188)`] : []),
  ];
  return rows === null
    ? [...head, `${rel}: ## Elements must hold the table ${ELEMENTS_HEAD} (000035)`]
    : [...head, ...checkRows(ctx, rel, rows, diagram, kind)];
}

function checkDecision(_ctx: Context, spec: Spec): Errors {
  return same(headings(spec), [`# ${spec.title}`, ...DECISION_SECTIONS])
    ? []
    : [`${where(spec)}: the body must have the # title, then ${DECISION_SECTIONS.join(', ')} (000042)`];
}

/** Check the headings of a spec without fixed sections. */
export function checkPlain(_ctx: Context, spec: Spec): Errors {
  return same(headings(spec), [`# ${spec.title}`])
    ? []
    : [`${where(spec)}: the body must have one # heading equal to the title (000011)`];
}

export const SECTION_CHECKS: ReadonlyMap<string, (ctx: Context, spec: Spec) => Errors> = new Map([
  ['P', checkProtocol],
  ['U', checkStructure],
  ['D', checkDecision],
]);
