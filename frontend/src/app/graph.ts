/**
 * The pure functions of the page `Graph` (spec 000127): the rules as nodes, the links between
 * them as lines, and the search and the filters of the page. They hold no state, so the unit
 * tests call them directly.
 */
import type { IconName } from '@stupa-makers/ui-kit';
import type { GraphKind, GraphLine } from '@stupa-makers/ui-kit/views/graph';
import { shownStatus, type Catalog, type Mention, type Rule } from './catalog';
import type { Place } from './place';

/** A rule as a node: a rule at the source, or a rule of a different repository. */
export interface SpecNode {
  readonly key: string;
  /** The rule at the source, or null for a rule of a different repository. */
  readonly rule: Rule | null;
  readonly title: string;
  /** The kind of the rule, or `''` for a rule of a different repository. */
  readonly kind: string;
  readonly status: string;
  /** The rule is in force (`approved` or `draft`). */
  readonly inForce: boolean;
  /** The place of a rule of a different repository, or null (a rule at the source opens on `Specs`). */
  readonly place: Place | null;
}

export interface SpecGraph {
  readonly nodes: readonly SpecNode[];
  readonly lines: readonly GraphLine[];
}

/** The search and the filters; an empty list of a filter keeps every value. */
export interface GraphFilter {
  readonly q: string;
  readonly kind: readonly string[];
  readonly status: readonly string[];
  readonly origin: readonly string[];
}

/** The colour of each kind of rule: a kind of the graph view of the ui-kit. */
export const KIND_COLOR: Readonly<Record<string, GraphKind>> = {
  functional: 'application',
  'non-functional': 'meeting',
  protocol: 'ticket',
  structure: 'agenda_item',
  style: 'vote',
  convention: 'invoice',
  workflow: 'appointment',
  agent: 'todo',
  decision: 'budget',
};

/** The icon of each kind of rule. */
export const KIND_ICON: Readonly<Record<string, IconName>> = {
  functional: 'document',
  'non-functional': 'tune',
  protocol: 'send',
  structure: 'shapes',
  style: 'palette',
  convention: 'book',
  workflow: 'flow',
  agent: 'bolt',
  decision: 'bulb',
};

const IN_FORCE = new Set(['approved', 'draft']);

/** The key of the node of a link: the ID of the rule at the source, or the text of the link. */
function targetKey(m: Mention): string {
  return m.target.id ?? m.text;
}

/** The links of a rule: the references in its text, `replaces` and `replaced_by`. */
function links(rule: Rule): readonly Mention[] {
  return [...rule.mentions, ...rule.replaces, ...(rule.replacedBy ? [rule.replacedBy] : [])];
}

/** The node of a rule at the source. */
function ruleNode(rule: Rule): SpecNode {
  const status = shownStatus(rule);
  return {
    key: rule.id,
    rule,
    title: rule.title,
    kind: rule.kind,
    status,
    inForce: IN_FORCE.has(status),
    place: null,
  };
}

/**
 * Each rule at the source as a node, each rule of a different repository that a link names as
 * a node, and one line for each pair of linked nodes.
 */
export function specGraph(catalog: Catalog): SpecGraph {
  const nodes = new Map<string, SpecNode>(catalog.rules.map((r) => [r.id, ruleNode(r)]));
  const lines = new Map<string, GraphLine>();
  for (const rule of catalog.rules) {
    for (const m of links(rule)) {
      const key = targetKey(m);
      if (m.target.id !== null && !nodes.has(key)) continue;
      if (!nodes.has(key)) {
        nodes.set(key, {
          key,
          rule: null,
          title: m.text,
          kind: '',
          status: '',
          inForce: false,
          place: m.target.place,
        });
      }
      if (key === rule.id) continue;
      const [a, b] = [rule.id, key].sort();
      const lineKey = `${a}|${b}`;
      if (!lines.has(lineKey)) lines.set(lineKey, { key: lineKey, a, b, source: 'link' });
    }
  }
  return { nodes: [...nodes.values()], lines: [...lines.values()] };
}

/** The node passes the filters `Kind`, `Status` and `Origin`. */
function passes(n: SpecNode, f: GraphFilter): boolean {
  const origin = n.rule === null ? 'other' : n.rule.repo ? 'upstream' : 'own';
  const ok = (values: readonly string[], value: string): boolean => !values.length || values.includes(value);
  return ok(f.kind, n.kind) && ok(f.status, n.status) && ok(f.origin, origin);
}

/** The search matches the number, the ID and the title, without case. */
function hit(n: SpecNode, q: string): boolean {
  return [n.key, n.rule?.num ?? '', n.title].some((t) => t.toLowerCase().includes(q));
}

/**
 * The filters keep the nodes of the kind, the status and the origin. The search keeps the
 * nodes that it finds and their neighbours. A line stays when both of its ends stay.
 */
export function filterGraph(graph: SpecGraph, f: GraphFilter): SpecGraph {
  const kept = new Set(graph.nodes.filter((n) => passes(n, f)).map((n) => n.key));
  const lines = graph.lines.filter((l) => kept.has(l.a) && kept.has(l.b));
  const q = f.q.trim().toLowerCase();
  const shown = q
    ? new Set(
        graph.nodes
          .filter((n) => kept.has(n.key) && hit(n, q))
          .flatMap((n) => [n.key, ...lines.flatMap((l) => (l.a === n.key ? [l.b] : l.b === n.key ? [l.a] : []))]),
      )
    : kept;
  return {
    nodes: graph.nodes.filter((n) => shown.has(n.key)),
    lines: lines.filter((l) => shown.has(l.a) && shown.has(l.b)),
  };
}

/** The keys of the neighbours of each node. */
export function neighbours(lines: readonly GraphLine[]): ReadonlyMap<string, readonly string[]> {
  const near = new Map<string, string[]>();
  for (const l of lines) {
    near.set(l.a, [...(near.get(l.a) ?? []), l.b]);
    near.set(l.b, [...(near.get(l.b) ?? []), l.a]);
  }
  return near;
}
