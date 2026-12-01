import { demoCatalog } from '../testing/demo';
import { filterGraph, specGraph } from './graph';

const catalog = demoCatalog();

describe('graph', () => {
  const none = { q: '', kind: [], status: [], origin: [] };

  it('links: each rule is a node, each link in the text or in replaces is one line (spec 000127)', () => {
    const graph = specGraph(catalog);
    for (const rule of catalog.rules) expect(graph.nodes.some((n) => n.key === rule.id)).toBe(true);
    const keys = graph.lines.map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const rule of catalog.rules) {
      for (const m of [...rule.mentions, ...rule.replaces]) {
        const other = m.target.id ?? m.text;
        if (other === rule.id || (m.target.id !== null && !catalog.byId.has(other))) continue;
        expect(graph.lines.some((l) => [l.a, l.b].includes(rule.id) && [l.a, l.b].includes(other))).toBe(true);
      }
    }
    expect(graph.lines.length).toBeGreaterThan(0);
  });

  it('filter: the filters keep their nodes, the search keeps its hits and their neighbours (spec 000127)', () => {
    const graph = specGraph(catalog);
    expect(filterGraph(graph, none).nodes).toHaveLength(graph.nodes.length);
    const own = filterGraph(graph, { ...none, origin: ['own'] });
    expect(own.nodes.every((n) => n.rule !== null && !n.rule.repo)).toBe(true);
    const line = graph.lines[0];
    const a = graph.nodes.find((n) => n.key === line.a)!;
    const found = filterGraph(graph, { ...none, q: a.title.toUpperCase() });
    expect(found.nodes.map((n) => n.key)).toEqual(expect.arrayContaining([line.a, line.b]));
    expect(filterGraph(graph, { ...none, kind: ['decision'] }).lines).toEqual([]);
  });
});
