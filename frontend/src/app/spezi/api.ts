/**
 * The interface of the port of `spezi check` and `spezi list` (spec 000118). The forge layer
 * builds a `Files` and a `GitView`; the check reads only these.
 */
import type { Files } from './files';

/** What the check needs from git besides the files of the commit (kit rule 000407). */
export interface GitView {
  /** The full commit of a ref (tag, branch or commit), or null when the forge does not know it. */
  commit(ref: string): string | null;
  /**
   * The status of a rule of the project at a commit: the status text, an empty text for a file
   * without a valid status, or null when the commit has no spec file with this number.
   */
  statusAt(commit: string, number: string): string | null;
  /**
   * The merge base of the commit of the snapshot and a ref, as `git merge-base HEAD <ref>`, or
   * null when git cannot find it (spec 000013).
   */
  mergeBase(ref: string): string | null;
  /**
   * The spec path of each number of the project at a ref or a commit, as `git ls-tree` gives
   * the files below `specs/`, or null when git cannot read it (spec 000013).
   */
  numbersAt(ref: string): ReadonlyMap<string, string> | null;
}

/** One error or warning, as `spezi check --json` writes it. */
export interface Finding {
  readonly file: string | null;
  readonly line: number | null;
  readonly message: string;
  readonly rule: string | null;
}

/** The result of `spezi check --json`, without `changed`. */
export interface Report {
  readonly specs: number;
  readonly upstream: number;
  readonly errors: readonly Finding[];
  readonly warnings: readonly Finding[];
}

/** One rule, as `spezi list --json` writes it. */
export interface Listed {
  readonly kind: string;
  readonly id: string;
  readonly status: string | null;
  readonly title: string;
  readonly path: string;
}

/**
 * The files of a commit that the check reads, so that the forge layer loads them before the
 * check: each Markdown file, `spezi.toml`, `spezi.lock`, `.gitattributes`, `AGENTS.md`, every
 * file below `specs/.upstream/`, the JSON files below `specs/protocols/`, the code files of
 * `code_dirs`, and the test files of the `tests` entries. The function takes the paths of the
 * tree and a reader for the files that it needs to decide (the settings and the specs).
 */
export type NeededFiles = (tree: readonly string[], read: (path: string) => string | undefined) => string[];

/** The refs of `@<ref>:<number>` references, which the forge layer resolves for the GitView. */
export type NeededRefs = (files: Files) => string[];
