/** The text of the index `specs/README.md` (kit rule 000007). A port of `index.py`. */
import { IN_FORCE, KINDS, Project, Spec, byKey, type Status } from './project';
import { sorted } from './py';
import { forProject } from './refs';

function childDirs(project: Project, folder: string): string[] {
  const prefix = `${folder}/`;
  return sorted(
    new Set(
      [...project.files.dirs]
        .filter((d) => d.startsWith(prefix) && !d.slice(prefix.length).includes('/'))
        .map((d) => d.slice(prefix.length)),
    ),
  );
}

function treeLines(project: Project, base: string, folder: string, indent: string): string[] {
  const areas = childDirs(project, base);
  const width = Math.max(...areas.map((a) => a.length)) + 2;
  return [
    `${indent.slice(0, -2)}${folder.split('/').pop()}/`,
    ...areas.map((a) =>
      `${indent}${`${a}/`.padEnd(width)} ${childDirs(project, `${base}/${a}`).join(', ')}`.replace(/\s+$/, ''),
    ),
  ];
}

/** The tree block of the index from the folders. */
export function tree(project: Project): string {
  const groups = KINDS.map(([folder]) => folder)
    .filter((folder) => childDirs(project, `${project.specsDir}/${folder}`).length > 0)
    .map((folder) => [folder, `${project.specsDir}/${folder}`, folder.includes('/') ? '      ' : '    '] as const);
  const firstRequirement = groups.find(([f]) => f.startsWith('requirements/'))?.[0];
  const copies = sorted(project.copies());
  const kinds = groups.flatMap(([folder, base, indent]) => [
    ...(folder === firstRequirement ? ['  requirements/'] : []),
    ...treeLines(project, base, folder, indent),
  ]);
  const upstream = copies.length ? ['  .upstream/', ...copies.map((r) => `    ${r}/`)] : [];
  return `${['specs/', ...kinds, ...upstream].join('\n')}\n`;
}

/** The index row of one spec, with a relative link to its file. */
export function row(spec: Spec, insideSpecs: boolean): string {
  const folder = spec.repo ? `.upstream/${spec.repo}/` : '';
  const link = `${insideSpecs ? '' : 'specs/'}${folder}${spec.rel}`;
  const title = spec.title.replace(/\|/g, '\\|');
  return `| [${spec.short}](${link}) | ${title} | ${spec.status ?? 'None'} |`;
}

/** The start of a reference, split so that the check of this file does not read it. */
const SPEC = '(spec';

const INTRO = [
  '# Specs',
  '',
  'The binding rules of this project. The kind folders of `specs/` hold the rules' +
    ' of the project, `specs/.upstream/` the rules of different repositories and' +
    ' `specs/.templates/` the templates. The command `spezi install` writes this' +
    ` file. Do not change it by hand ${SPEC} 000007).`,
  '',
  'A new spec starts with' +
    ` \`spezi new <kind> <area>/<topic> <name> "<title>" --scope <path>\` ${SPEC} 000008).`,
  '',
];
const UPSTREAM_INTRO = [
  '## Upstream',
  '',
  `The rules of different repositories that apply to this project ${SPEC} 000049).`,
  '',
];

/** The whole text of the index `specs/README.md`. */
export function index(
  project: Project,
  specs: readonly Spec[],
  foreign: ReadonlyMap<string, Status | null>,
  copied: readonly Spec[],
): string {
  const upstream = copied.filter((s) => IN_FORCE.has(foreign.get(s.short) ?? null) && foreign.has(s.short));
  const head = ['| ID | Title | Status |', '| --- | --- | --- |'];
  const ownRows = byKey(specs, (s) => s.fullId).map((s) => row(s, true));
  const upstreamRows = byKey(upstream, (s) => s.order).map((s) => row(s, true));
  const treePart = ['## Tree', '', '```', tree(project).replace(/\n+$/, ''), '```', ''];
  const indexPart = ['## Index', '', ...head, ...ownRows, ''];
  const upstreamPart = upstream.length ? [...head, ...upstreamRows] : ['No rules.'];
  const all = [...INTRO, ...treePart, ...indexPart, ...UPSTREAM_INTRO, ...upstreamPart];
  return forProject(project.config.upstream, `${all.join('\n')}\n`);
}
