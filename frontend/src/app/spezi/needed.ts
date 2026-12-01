/**
 * The files of a commit that the check reads (spec 000032, 000118). The forge layer loads them
 * in two steps: first the files that the tree alone names, then the code and test files that
 * the settings and the specs name.
 */
import { Files } from './files';
import { Project } from './project';
import { suffix } from './py';

const FIXED = ['spezi.toml', 'specs.toml', 'spezi.lock', 'specs.lock', '.gitattributes', 'AGENTS.md'];

/** The files that the tree alone names: the settings, each Markdown file, the copies and more. */
export function firstFiles(tree: readonly string[]): string[] {
  return tree.filter(
    (p) =>
      FIXED.includes(p) ||
      p.endsWith('.md') ||
      p.startsWith('specs/.upstream/') ||
      p.startsWith('specs/.templates/') ||
      p.startsWith('.claude/skills/spezi-') ||
      p.startsWith('src/spezi/data/') ||
      (p.startsWith('specs/protocols/') && p.endsWith('.json')),
  );
}

/**
 * The code files of `code_dirs` and the test files of the `tests` entries.
 *
 * @param files The tree with the first files loaded.
 */
export function secondFiles(files: Files): string[] {
  let project: Project;
  try {
    project = Project.open(files);
  } catch {
    return [];
  }
  const config = project.config;
  const code = config.codeDirs.flatMap((folder) =>
    files
      .below(folder.replace(/\/+$/, ''))
      .filter((p) => config.codeSuffixes.has(suffix(p)) && !p.split('/').includes('node_modules')),
  );
  const tests = project
    .load()[0]
    .flatMap((s) => s.entries('tests') ?? [])
    .map((entry) => entry.split(':')[0])
    .filter((p) => files.isFile(p));
  return [...new Set([...code, ...tests])].filter((p) => files.missing(p) !== undefined);
}
