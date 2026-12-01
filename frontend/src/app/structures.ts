/**
 * The structures of a source and the pure functions of the page `Structures`: the groups of the
 * list, the match of an element with the rules, and the graph of a Mermaid block
 * (spec 000095, 000096, 000097, 000098, 000099).
 */
import type { Element, Rule, Structure } from './catalog';

/** Whether `path` is `base` or lies below the folder `base`. */
export function pathCovers(base: string, path: string): boolean {
  const b = base.replace(/\/+$/, '');
  return b === '' || path === b || path.startsWith(`${b}/`);
}

/** The rules whose `implementation` holds the path of the element or a folder above it (spec 000098). */
export function rulesForPath(rules: readonly Rule[], path: string): Rule[] {
  return path === '-' ? [] : rules.filter((r) => (r.implementation ?? []).some((p) => pathCovers(p.path, path)));
}

/** One element of a structure that a rule implements. */
export interface ElementHit {
  readonly structure: Structure;
  readonly element: Element;
}

/** The structure elements whose path is below a path of the `implementation` of a rule (spec 000099). */
export function elementsForRule(structures: readonly Structure[], rule: Rule): ElementHit[] {
  const paths = (rule.implementation ?? []).map((p) => p.path);
  return paths.length
    ? structures.flatMap((structure) =>
        structure.elements
          .filter((element) => element.path !== '-' && paths.some((p) => pathCovers(p, element.path)))
          .map((element) => ({ structure, element })),
      )
    : [];
}

/** One group of the list of structures: an area and a topic (spec 000095). */
export interface StructureGroup {
  readonly key: string;
  readonly label: string;
  readonly structures: readonly Structure[];
}

/** The structures grouped by origin, area and topic, each group sorted by number. */
export function groupStructures(structures: readonly Structure[]): StructureGroup[] {
  const groups = new Map<string, Structure[]>();
  for (const s of structures) {
    const key = [s.rule.repo, s.rule.area, s.rule.topic].filter(Boolean).join(' · ');
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, list]) => ({
      key,
      label: key,
      structures: [...list].sort((a, b) => (a.rule.num < b.rule.num ? -1 : a.rule.num > b.rule.num ? 1 : 0)),
    }));
}

/** A node of a diagram. */
export interface GraphNode {
  readonly id: string;
  readonly name: string;
}

/** A line of a diagram. */
export interface GraphEdge {
  readonly from: string;
  readonly to: string;
  readonly label: string;
}

/** The nodes and the lines of a Mermaid block. */
export interface Graph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
}

interface MermaidNode {
  readonly id: string;
  readonly label?: string;
  readonly isGroup?: boolean;
}

interface MermaidEdge {
  readonly start?: string;
  readonly end?: string;
  readonly label?: string;
}

interface UnifiedDb {
  getData(): { nodes: readonly MermaidNode[]; edges: readonly MermaidEdge[] };
}

interface SequenceDb {
  getActorKeys(): readonly string[];
  getActor(id: string): { description?: string } | undefined;
  getMessages(): readonly { from?: string; to?: string; message?: unknown }[];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.replace(/<[^>]*>/g, '').trim() : '';
}

/** The graph of the data of a Mermaid diagram (the unified data or the sequence data). */
export function graphOf(type: string, db: unknown): Graph {
  if (type === 'sequence') {
    const seq = db as SequenceDb;
    const ids = seq.getActorKeys();
    return {
      nodes: ids.map((id) => ({ id, name: text(seq.getActor(id)?.description) || id })),
      edges: seq
        .getMessages()
        .filter((m) => m.from && m.to)
        .map((m) => ({ from: m.from as string, to: m.to as string, label: text(m.message) })),
    };
  }
  const data = (db as UnifiedDb).getData();
  const nodes = data.nodes.filter((n) => !n.isGroup);
  const known = new Set(nodes.map((n) => n.id));
  return {
    nodes: nodes.map((n) => ({ id: n.id, name: text(n.label) || n.id })),
    edges: data.edges
      .filter((e) => e.start && e.end && known.has(e.start) && known.has(e.end))
      .map((e) => ({ from: e.start as string, to: e.end as string, label: text(e.label) })),
  };
}

let ready: Promise<typeof import('mermaid').default> | null = null;

/**
 * Parse a Mermaid block with the bundled Mermaid at `securityLevel: 'strict'` (spec 000096).
 * Mermaid loads on first use, so only the page `Structures` loads it.
 */
export async function parseDiagram(source: string): Promise<Graph> {
  ready ??= import('mermaid').then((m) => {
    m.default.initialize({ startOnLoad: false, securityLevel: 'strict' });
    return m.default;
  });
  const mermaid = await ready;
  const diagram = await mermaid.mermaidAPI.getDiagramFromText(source);
  return graphOf(diagram.type, diagram.db);
}
