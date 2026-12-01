import { demoCatalog } from '../testing/demo';
import { elementsForRule, graphOf, groupStructures, pathCovers, rulesForPath } from './structures';
import { drawingKind, edgeLabel, umlData, umlRows } from './uml';

const catalog = demoCatalog();

describe('uml', () => {
  it('specsForPath: the rules whose implementation holds the path or a folder above it (spec 000098)', () => {
    expect(rulesForPath(catalog.rules, 'src/a.ts').map((r) => r.id)).toEqual(['000004', '000007', '000010', '000020']);
    expect(rulesForPath(catalog.rules, '-')).toEqual([]);
    expect(pathCovers('src/', 'src/a.ts')).toBe(true);
    expect(pathCovers('sr', 'src/a.ts')).toBe(false);
  });

  it('elementsForSpec: the elements below a path of the implementation of a rule (spec 000099)', () => {
    const hits = elementsForRule(catalog.structures, catalog.byId.get('000007')!);
    expect(hits.map((h) => [h.structure.rule.id, h.element.name])).toEqual([['000020', 'Project']]);
    expect(elementsForRule(catalog.structures, catalog.byId.get('000005')!)).toEqual([]);
  });

  it('structureList: groups the structure specs by area and topic, sorted by number (spec 000095)', () => {
    expect(groupStructures(catalog.structures).map((g) => [g.label, g.structures.map((s) => s.rule.id)])).toEqual([
      ['model · specs', ['000020']],
    ]);
    expect(catalog.structures[0].elements).toEqual([
      { name: 'Project', path: 'src/a.ts', meaning: 'The project.' },
      { name: 'Spec', path: '-', meaning: 'One rule.' },
    ]);
  });

  it('kindOf: the drawing of each diagram kind of the kit (spec 000096)', () => {
    expect(['class', 'state', 'sequence', 'entity', 'component'].map(drawingKind)).toEqual([
      'classes',
      'state',
      'components',
      'classes',
      'components',
    ]);
  });

  it('mermaidGraph: the nodes and lines of the Mermaid data (spec 000096)', () => {
    const unified = {
      getData: () => ({
        nodes: [{ id: 'A', label: '<b>A</b>' }, { id: 'B' }, { id: 'G', isGroup: true }],
        edges: [{ start: 'A', end: 'B', label: 'uses' }, { start: 'A', end: 'G' }],
      }),
    };
    expect(graphOf('class', unified)).toEqual({
      nodes: [{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }],
      edges: [{ from: 'A', to: 'B', label: 'uses' }],
    });
    const sequence = {
      getActorKeys: () => ['a', 'b'],
      getActor: (id: string) => ({ description: id.toUpperCase() }),
      getMessages: () => [{ from: 'a', to: 'b', message: 'hello' }, { message: 'note' }],
    };
    expect(graphOf('sequence', sequence)).toEqual({
      nodes: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }],
      edges: [{ from: 'a', to: 'b', label: 'hello' }],
    });
  });

  it('umlRows: the list holds each element with its lines (spec 000097)', () => {
    const data = umlData('T', { nodes: [{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }], edges: [{ from: 'A', to: 'B', label: 'uses' }] }, new Map([['A', 'src/a.ts']]));
    expect(data.elements.map((e) => e.path)).toEqual(['src/a.ts', '-']);
    const rows = umlRows('classes', data);
    expect(rows[0].outgoing.map((e) => edgeLabel('classes', e))).toEqual(['uses']);
    expect(rows[1].incoming).toHaveLength(1);
  });

  it('statePoints: a point [*] of a state diagram is a dot without its Mermaid ID (spec 000096)', () => {
    const graph = {
      nodes: [{ id: 'root_start', name: 'root_start' }, { id: 'draft', name: 'draft' }, { id: 'root_end', name: 'root_end' }],
      edges: [{ from: 'root_start', to: 'draft', label: '' }, { from: 'draft', to: 'root_end', label: '' }],
    };
    expect(umlData('T', graph, new Map(), true).elements.map((e) => [e.name, !!e.point])).toEqual([
      ['', true],
      ['draft', false],
      ['', true],
    ]);
    expect(umlData('T', graph, new Map()).elements.every((e) => !e.point)).toBe(true);
  });
});
