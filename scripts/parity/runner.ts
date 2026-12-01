/**
 * The runner of the parity check (spec 000118): it reads a git checkout from the disk, runs the
 * port of `spezi check` and `spezi list` of the app on its files, and prints the result as JSON.
 *
 * The tree is `git ls-files` (the tracked files only, as the Markdown scan of `spezi` uses it).
 * A submodule is no file. The GitView asks the local git, as `history.py` of the kit does.
 *
 * Usage: node runner.cjs [--needed] <checkout>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import type { GitView, Listed, Report } from '../../frontend/src/app/spezi/api';
import { gitNumbers, listRules, neededRefs, runCheck } from '../../frontend/src/app/spezi/check';
import { Files, universal } from '../../frontend/src/app/spezi/files';
import { firstFiles, secondFiles } from '../../frontend/src/app/spezi/needed';
import { parseFrontMatter } from '../../frontend/src/app/spezi/project';

/** The result of the app for one checkout. */
export interface AppResult {
  readonly check: Report;
  readonly list: Listed[];
  /** The refs that `neededRefs` gives, which the forge layer of the app resolves. */
  readonly neededRefs: string[];
  /** The refs that the check asked the GitView for. */
  readonly askedRefs: string[];
}

const SPECS = 'specs';
const UTF8 = new TextDecoder('utf-8', { fatal: false, ignoreBOM: true });

/** Run git in a folder; null when git fails, like `_git` of `history.py`. */
function git(root: string, args: readonly string[]): Buffer | null {
  try {
    return execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 30 });
  } catch {
    return null;
  }
}

/** The tracked files of a checkout, without the submodules (mode 160000). */
export function trackedFiles(root: string): string[] {
  const out = git(root, ['ls-files', '-s', '-z']);
  if (out === null) throw new Error(`${root}: git ls-files failed`);
  const paths = new Set<string>();
  for (const entry of out.toString('utf8').split('\0')) {
    if (!entry) continue;
    const tab = entry.indexOf('\t');
    const mode = entry.slice(0, entry.indexOf(' '));
    if (mode === '160000') continue;
    const path = entry.slice(tab + 1);
    try {
      if (statSync(join(root, path)).isFile()) paths.add(path);
    } catch {
      // A tracked file that the checkout does not have is no file.
    }
  }
  return [...paths].sort();
}

/** The GitView of a local checkout (spec 000118), as `history.py` of the kit reads git. */
export class LocalGit implements GitView {
  readonly asked = new Set<string>();
  private readonly commits = new Map<string, string | null>();
  private readonly trees = new Map<string, string[]>();

  constructor(private readonly root: string) {}

  commit(ref: string): string | null {
    this.asked.add(ref);
    if (!this.commits.has(ref)) {
      const out = git(this.root, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`]);
      this.commits.set(ref, out === null ? null : out.toString('utf8').trim() || null);
    }
    return this.commits.get(ref) ?? null;
  }

  statusAt(commit: string, number: string): string | null {
    const path = this.files(commit).find(
      (p) =>
        p.startsWith(`${SPECS}/`) &&
        !p.startsWith(`${SPECS}/.upstream/`) &&
        (p.split('/').pop() ?? '').startsWith(`${number}_`) &&
        p.endsWith('.md'),
    );
    if (path === undefined) return null;
    const out = git(this.root, ['show', `${commit}:${path}`]);
    let status: unknown = undefined;
    if (out !== null) {
      try {
        status = parseFrontMatter(universal(UTF8.decode(out)))?.[0].get('status');
      } catch {
        status = undefined;
      }
    }
    return typeof status === 'string' ? status : '';
  }

  /** `git merge-base HEAD <ref>`, as `_base_errors` of the kit runs it. */
  mergeBase(ref: string): string | null {
    const out = git(this.root, ['merge-base', 'HEAD', ref]);
    return out === null ? null : out.toString('utf8').trim() || null;
  }

  /** `git ls-tree -r --name-only <ref> -- specs`, as `git_numbers` of the kit runs it. */
  numbersAt(ref: string): ReadonlyMap<string, string> | null {
    const out = git(this.root, ['ls-tree', '-r', '--name-only', ref, '--', SPECS]);
    return out === null ? null : gitNumbers(out.toString('utf8').split('\n').filter((p) => p));
  }

  private files(commit: string): string[] {
    let known = this.trees.get(commit);
    if (known === undefined) {
      const out = git(this.root, ['ls-tree', '-r', '-z', '--name-only', commit]);
      known = (out?.toString('utf8') ?? '').split('\0').filter((p) => p);
      this.trees.set(commit, known);
    }
    return known;
  }
}

/**
 * Load the files of a checkout.
 *
 * @param root The checkout.
 * @param needed True to load only the files that the app loads (`firstFiles`, then
 *   `secondFiles`), false to load every tracked file.
 */
export function loadFiles(root: string, needed: boolean): Files {
  const tree = trackedFiles(root);
  const read = (paths: Iterable<string>, into: Map<string, Uint8Array>): void => {
    for (const path of paths) into.set(path, new Uint8Array(readFileSync(join(root, path))));
  };
  const contents = new Map<string, Uint8Array>();
  if (!needed) {
    read(tree, contents);
    return new Files(tree, contents);
  }
  read(firstFiles(tree), contents);
  read(secondFiles(new Files(tree, contents)), contents);
  return new Files(tree, contents);
}

/** Run the check and the list of the app on a checkout. */
export function runApp(root: string, needed = false): AppResult {
  const files = loadFiles(root, needed);
  const view = new LocalGit(root);
  const check = runCheck(files, view);
  return {
    check,
    list: listRules(files),
    neededRefs: [...neededRefs(files)].sort(),
    askedRefs: [...view.asked].sort(),
  };
}

function main(argv: readonly string[]): void {
  const needed = argv.includes('--needed');
  const roots = argv.filter((a) => a !== '--needed');
  if (roots.length !== 1) {
    process.stderr.write('usage: node runner.cjs [--needed] <checkout>\n');
    process.exit(2);
  }
  process.stdout.write(`${JSON.stringify(runApp(roots[0], needed), null, 2)}\n`);
}

if (/runner\.[cm]?[jt]s$/.test(process.argv[1] ?? '')) main(process.argv.slice(2));
