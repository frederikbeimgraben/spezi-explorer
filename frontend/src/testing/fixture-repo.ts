/**
 * The test repositories of the parity check (spec 000118): each folder of
 * `frontend/src/testing/fixtures/` becomes a git repository with the history of its
 * `parity.json`. The unit tests and `scripts/parity/compare.ts` use the same repositories.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

/** Each file of a fixture has this suffix, so that no tool of this repository reads it. */
export const SUFFIX = '.in';
/** The fixture file with the history of the test repository. */
export const META = 'parity.json';
/** The fixture file with the result of `spezi check --json` and `spezi list --json`. */
export const EXPECTED = 'expected.json.in';

/** One commit before the last commit of a fixture: the files to change, a tag or a branch. */
interface Step {
  readonly write?: Record<string, string>;
  readonly delete?: string[];
  readonly tag?: string;
  readonly branch?: string;
}

interface Meta {
  readonly history?: Step[];
  /** The step (from 1) whose commit is the parent of the last commit; default the last step. */
  readonly head?: number;
}

export const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'parity',
  GIT_AUTHOR_EMAIL: 'parity@example.invalid',
  GIT_COMMITTER_NAME: 'parity',
  GIT_COMMITTER_EMAIL: 'parity@example.invalid',
  GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z',
  GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
};

export function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args], {
    cwd,
    env: GIT_ENV,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** The files of a fixture, by their path in the test repository, without the suffix. */
export function fixtureFiles(folder: string): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const rel = relative(folder, path).split('\\').join('/');
      if (entry.isDirectory()) walk(path);
      else if (rel === META || rel === EXPECTED) continue;
      else if (!rel.endsWith(SUFFIX)) throw new Error(`${path}: a fixture file must end with ${SUFFIX}`);
      else files.set(rel.slice(0, -SUFFIX.length), readFileSync(path));
    }
  };
  walk(folder);
  return files;
}

function writeTree(target: string, files: ReadonlyMap<string, Buffer | string>): void {
  for (const entry of readdirSync(target)) if (entry !== '.git') rmSync(join(target, entry), { recursive: true, force: true });
  for (const [rel, content] of files) {
    mkdirSync(dirname(join(target, rel)), { recursive: true });
    writeFileSync(join(target, rel), content);
  }
}

/**
 * Make a git repository from a fixture: one commit for each step of `parity.json` (with its tag
 * or branch), then the last commit with the files of the fixture on the branch `work`. Each step
 * starts from the files of the fixture, deletes and writes files, and has the step before it as
 * parent. With `head`, the last commit has the commit of that step as parent.
 */
export function materialize(folder: string, target: string): void {
  const files = fixtureFiles(folder);
  const metaPath = join(folder, META);
  const meta: Meta = existsSync(metaPath) ? (JSON.parse(readFileSync(metaPath, 'utf8')) as Meta) : {};
  git(target, 'init', '-q', '-b', 'work');
  const commits: string[] = [];
  for (const [n, step] of (meta.history ?? []).entries()) {
    const tree = new Map<string, Buffer | string>(files);
    for (const rel of step.delete ?? []) tree.delete(rel);
    for (const [rel, text] of Object.entries(step.write ?? {})) tree.set(rel, text);
    writeTree(target, tree);
    git(target, 'add', '-A');
    git(target, 'commit', '-q', '--allow-empty', '-m', `step ${n + 1}`);
    if (step.tag) git(target, 'tag', step.tag);
    if (step.branch) git(target, 'branch', step.branch);
    commits.push(git(target, 'rev-parse', 'HEAD').trim());
  }
  if (meta.head !== undefined) git(target, 'reset', '-q', '--soft', commits[meta.head - 1]);
  writeTree(target, files);
  git(target, 'add', '-A');
  git(target, 'commit', '-q', '--allow-empty', '-m', 'fixture');
}
