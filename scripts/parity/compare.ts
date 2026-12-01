/**
 * The parity check (spec 000118): run `spezi` at the commit of `spezi.lock` and the parser of
 * the app on the same files, and compare `spezi list --json` and the errors and warnings of
 * `spezi check --json`. A difference gives the exit code 1.
 *
 * The files are the test repositories of `frontend/src/testing/fixtures/` and the repositories
 * of `scripts/parity/repos.json`, each at its fixed commit.
 *
 * Usage: node compare.cjs [--repos-dir <dir>] [--only <name>]... [--no-repos] [--no-fixtures]
 *   [--needed] [--keep]
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

import type { Finding, Listed } from '../../frontend/src/app/spezi/api';
import { type AppResult, runApp } from './runner';

/** The root of spezi-explorer: `PARITY_ROOT`, else the current folder. */
const ROOT = resolve(process.env['PARITY_ROOT'] ?? '.');
const FIXTURES = 'frontend/src/testing/fixtures';
const KIT = 'github.com/frederikbeimgraben/spezi';
/** Each file of a fixture has this suffix, so that no tool of this repository reads it. */
const SUFFIX = '.in';
/** The fixture file with the history of the test repository. */
const META = 'parity.json';

interface Repo {
  readonly name: string;
  readonly url: string;
  readonly commit: string;
}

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

interface SpeziResult {
  readonly check: { specs: number; upstream: number; errors: Finding[]; warnings: Finding[] };
  readonly list: Listed[];
}

type Outcome<T> = { ok: T } | { failed: string };

// ---------------------------------------------------------------------------------------------
// The commit of spezi

/** The commit of the kit in `spezi.lock` (spec 000118): the one place that names it. */
function lockedCommit(root: string): string {
  const text = readFileSync(join(root, 'spezi.lock'), 'utf8');
  const table = text.split(/^\[/m).find((t) => t.startsWith(`upstream."${KIT}"]`));
  const found = table && /^commit\s*=\s*"([0-9a-f]{40})"/m.exec(table);
  if (!found) throw new Error(`spezi.lock: no commit for ${KIT}`);
  return found[1];
}

function runSpezi(commit: string, cwd: string, command: 'check' | 'list'): unknown {
  const done = spawnSync(
    'nix',
    ['run', `github:frederikbeimgraben/spezi/${commit}`, '--', command, '--json'],
    { cwd, encoding: 'utf8', maxBuffer: 1 << 30 },
  );
  if (done.error) throw done.error;
  try {
    return JSON.parse(done.stdout);
  } catch {
    throw new Error(`spezi ${command} gave no JSON (exit ${done.status}): ${done.stderr.trim().slice(-2000)}`);
  }
}

function spezi(commit: string, cwd: string): Outcome<SpeziResult> {
  try {
    const check = runSpezi(commit, cwd, 'check') as Record<string, unknown>;
    const list = runSpezi(commit, cwd, 'list') as unknown;
    if ('error' in check) return { failed: `spezi check: ${JSON.stringify(check['error'])}` };
    if (!Array.isArray(list)) return { failed: `spezi list: ${JSON.stringify(list)}` };
    return { ok: { check: check as unknown as SpeziResult['check'], list: list as Listed[] } };
  } catch (error) {
    return { failed: String(error) };
  }
}

function app(cwd: string, needed: boolean): Outcome<AppResult> {
  try {
    return { ok: runApp(cwd, needed) };
  } catch (error) {
    return { failed: error instanceof Error ? (error.stack ?? error.message) : String(error) };
  }
}

// ---------------------------------------------------------------------------------------------
// The test repositories

const GIT_ENV = {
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

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args], {
    cwd,
    env: GIT_ENV,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** The files of a fixture, by their path in the test repository, without the suffix. */
function fixtureFiles(folder: string): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const rel = relative(folder, path).split('\\').join('/');
      if (entry.isDirectory()) walk(path);
      else if (rel === META) continue;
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
function materialize(folder: string, target: string): void {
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

function fixtureNames(root: string): string[] {
  const dir = join(root, FIXTURES);
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((n) => statSync(join(dir, n)).isDirectory())
        .sort()
    : [];
}

// ---------------------------------------------------------------------------------------------
// The repositories at fixed commits

function checkout(repo: Repo, dir: string): string {
  const target = join(dir, repo.name);
  const fresh = !existsSync(join(target, '.git'));
  if (fresh) {
    mkdirSync(dir, { recursive: true });
    execFileSync('git', ['clone', '--quiet', '--no-checkout', repo.url, target], { stdio: 'inherit' });
  }
  const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: target, encoding: 'utf8' }).stdout.trim();
  if (fresh || head !== repo.commit) {
    const known = spawnSync('git', ['cat-file', '-e', `${repo.commit}^{commit}`], { cwd: target }).status === 0;
    if (!known) execFileSync('git', ['fetch', '--quiet', '--tags', 'origin'], { cwd: target, stdio: 'inherit' });
    execFileSync('git', ['checkout', '--quiet', '--detach', repo.commit], { cwd: target, stdio: 'inherit' });
  }
  const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: target, encoding: 'utf8' });
  if (dirty.trim()) throw new Error(`${target}: the checkout has changes; the check would not see the commit`);
  return target;
}

// ---------------------------------------------------------------------------------------------
// The comparison

function line(f: Finding): string {
  return `${f.file ?? '-'}:${f.line ?? '-'}: ${f.message} [${f.rule ?? '-'}]`;
}

function listed(l: Listed): string {
  return `${l.kind} ${l.id} ${l.status ?? 'null'} ${l.path} | ${l.title}`;
}

/** A diff of two lists in order (longest common subsequence): `-` only spezi, `+` only the app. */
function diff(want: readonly string[], got: readonly string[]): string[] {
  const n = want.length;
  const m = got.length;
  if (n * m > 25_000_000) {
    const a = new Set(got);
    const b = new Set(want);
    return [...want.filter((w) => !a.has(w)).map((w) => `- ${w}`), ...got.filter((g) => !b.has(g)).map((g) => `+ ${g}`)];
  }
  const table: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i][j] = want[i] === got[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && want[i] === got[j]) {
      i += 1;
      j += 1;
    } else if (j < m && (i === n || table[i][j + 1] >= table[i + 1][j])) {
      out.push(`+ ${got[j]}`);
      j += 1;
    } else {
      out.push(`- ${want[i]}`);
      i += 1;
    }
  }
  return out;
}

function section(title: string, want: readonly string[], got: readonly string[]): string[] {
  const lines = diff(want, got);
  if (lines.length === 0) return [];
  const sameItems = [...want].sort().join('\n') === [...got].sort().join('\n');
  const note = sameItems ? ' (the same entries in an other order)' : '';
  return [`  ${title}: ${want.length} from spezi, ${got.length} from the app${note}`, ...lines.map((l) => `    ${l}`)];
}

/** The differences of one target, as lines of text; empty when the results agree. */
function compare(want: Outcome<SpeziResult>, got: Outcome<AppResult>): string[] {
  if ('failed' in want && 'failed' in got) return [];
  if ('failed' in want) return [`  spezi failed, the app did not: ${want.failed}`];
  if ('failed' in got) return [`  the app failed: ${got.failed}`];
  const s = want.ok;
  const a = got.ok;
  const out: string[] = [];
  if (s.check.specs !== a.check.specs) out.push(`  specs: spezi ${s.check.specs}, app ${a.check.specs}`);
  if (s.check.upstream !== a.check.upstream) out.push(`  upstream: spezi ${s.check.upstream}, app ${a.check.upstream}`);
  out.push(...section('errors', s.check.errors.map(line), a.check.errors.map(line)));
  out.push(...section('warnings', s.check.warnings.map(line), a.check.warnings.map(line)));
  out.push(...section('list', s.list.map(listed), a.list.map(listed)));
  // The forge layer of the app resolves only the refs of neededRefs (spec 000118).
  const unknown = a.askedRefs.filter((r) => !a.neededRefs.includes(r));
  if (unknown.length) out.push(`  the check asked the GitView for refs that neededRefs does not give: ${unknown.join(', ')}`);
  return out;
}

interface Options {
  reposDir: string;
  only: string[];
  repos: boolean;
  fixtures: boolean;
  needed: boolean;
  keep: boolean;
}

function options(argv: readonly string[]): Options {
  const o: Options = { reposDir: join(tmpdir(), 'spezi-parity-repos'), only: [], repos: true, fixtures: true, needed: false, keep: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repos-dir') o.reposDir = resolve(argv[(i += 1)]);
    else if (a === '--only') o.only.push(argv[(i += 1)]);
    else if (a === '--no-repos') o.repos = false;
    else if (a === '--no-fixtures') o.fixtures = false;
    else if (a === '--needed') o.needed = true;
    else if (a === '--keep') o.keep = true;
    else throw new Error(`unknown argument ${a}`);
  }
  return o;
}

function main(): number {
  const o = options(process.argv.slice(2));
  const commit = lockedCommit(ROOT);
  const wanted = (name: string): boolean => o.only.length === 0 || o.only.includes(name);
  const targets: { name: string; dir: () => string }[] = [];
  const temp = mkdtempSync(join(tmpdir(), 'spezi-parity-'));
  if (o.fixtures) {
    for (const name of fixtureNames(ROOT).filter(wanted)) {
      targets.push({
        name: `fixture ${name}`,
        dir: () => {
          const target = join(temp, name);
          mkdirSync(target);
          materialize(join(ROOT, FIXTURES, name), target);
          return target;
        },
      });
    }
  }
  if (o.repos) {
    const repos = (JSON.parse(readFileSync(join(ROOT, 'scripts/parity/repos.json'), 'utf8')) as { repos: Repo[] }).repos;
    for (const repo of repos.filter((r) => wanted(r.name))) {
      targets.push({ name: `${repo.name} at ${repo.commit.slice(0, 12)}`, dir: () => checkout(repo, o.reposDir) });
    }
  }
  process.stdout.write(`spezi ${commit}, ${targets.length} repositories\n`);
  let failed = 0;
  for (const target of targets) {
    let lines: string[];
    try {
      const dir = target.dir();
      lines = compare(spezi(commit, dir), app(dir, o.needed));
    } catch (error) {
      lines = [`  the setup failed: ${String(error)}`];
    }
    process.stdout.write(`${lines.length ? 'DIFF' : 'ok  '} ${target.name}\n`);
    for (const l of lines) process.stdout.write(`${l}\n`);
    if (lines.length) failed += 1;
  }
  if (o.keep) process.stdout.write(`the test repositories stay in ${temp}\n`);
  else rmSync(temp, { recursive: true, force: true });
  process.stdout.write(`${failed} of ${targets.length} repositories differ\n`);
  return failed ? 1 : 0;
}

process.exit(main());
