/**
 * The parity check (spec 000118): run `spezi` at the commit of `spezi.lock` and the parser of
 * the app on the same files, and compare `spezi list --json` and the errors and warnings of
 * `spezi check --json`. A difference gives the exit code 1.
 *
 * The files are the test repositories of `frontend/src/testing/fixtures/` and the repositories
 * of `scripts/parity/repos.json`, each at its fixed commit.
 *
 * Usage: node compare.cjs [--repos-dir <dir>] [--only <name>]... [--no-repos] [--no-fixtures]
 *   [--needed] [--keep] [--record]
 *
 * With --record, the result of spezi for each fixture goes to its `expected.json.in`, which the
 * unit tests compare with the port.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

import type { Finding, Listed } from '../../frontend/src/app/spezi/api';
import { EXPECTED, materialize } from '../../frontend/src/testing/fixture-repo';
import { type AppResult, runApp } from '../../frontend/src/testing/parity-runner';

/** The root of spezi-explorer: `PARITY_ROOT`, else the current folder. */
const ROOT = resolve(process.env['PARITY_ROOT'] ?? '.');
const FIXTURES = 'frontend/src/testing/fixtures';
const KIT = 'github.com/frederikbeimgraben/spezi';

interface Repo {
  readonly name: string;
  readonly url: string;
  readonly commit: string;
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
  record: boolean;
}

function options(argv: readonly string[]): Options {
  const o: Options = { reposDir: join(tmpdir(), 'spezi-parity-repos'), only: [], repos: true, fixtures: true, needed: false, keep: false, record: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repos-dir') o.reposDir = resolve(argv[(i += 1)]);
    else if (a === '--only') o.only.push(argv[(i += 1)]);
    else if (a === '--no-repos') o.repos = false;
    else if (a === '--no-fixtures') o.fixtures = false;
    else if (a === '--needed') o.needed = true;
    else if (a === '--keep') o.keep = true;
    else if (a === '--record') o.record = true;
    else throw new Error(`unknown argument ${a}`);
  }
  return o;
}

function main(): number {
  const o = options(process.argv.slice(2));
  const commit = lockedCommit(ROOT);
  const wanted = (name: string): boolean => o.only.length === 0 || o.only.includes(name);
  const targets: { name: string; dir: () => string; fixture?: string }[] = [];
  const temp = mkdtempSync(join(tmpdir(), 'spezi-parity-'));
  if (o.fixtures) {
    for (const name of fixtureNames(ROOT).filter(wanted)) {
      targets.push({
        name: `fixture ${name}`,
        fixture: join(ROOT, FIXTURES, name),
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
      const want = spezi(commit, dir);
      if (o.record && target.fixture && 'ok' in want) {
        writeFileSync(join(target.fixture, EXPECTED), `${JSON.stringify(want.ok, null, 2)}\n`);
      }
      lines = compare(want, app(dir, o.needed));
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
