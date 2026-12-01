/** The file `spezi.lock` (kit rule 000082). A port of `lock.py` of the kit. */
import { Files } from './files';
import { loadToml } from './project';
import { compare, strip } from './py';
import { base64, sha256 } from './sha256';

export const LOCK_NAME = 'spezi.lock';
const OLD_LOCK_NAME = 'specs.lock';

/** The entry of one repository in `spezi.lock`. */
export interface Locked {
  readonly ref: string;
  readonly commit: string;
  readonly include: readonly string[];
  readonly hash: string;
  readonly via: readonly string[];
}

const ENCODER = new TextEncoder();

/**
 * The SHA-256 hash of the paths and the contents of the files below a folder: each file adds
 * its path, a zero byte, the length, a zero byte and its content, in the order of the paths.
 *
 * @returns `sha256-<base64>`, or null when a file of the folder is not loaded.
 */
export function treeHash(files: Files, folder: string): string | null {
  const below = files.below(folder).map((p) => [p.slice(folder.length + 1), p] as const);
  below.sort((a, b) => compare(a[0], b[0]));
  const chunks: Uint8Array[] = [];
  for (const [rel, path] of below) {
    const content = files.bytes(path);
    if (content === undefined) return null;
    chunks.push(ENCODER.encode(`${rel}\0${content.length}\0`), content);
  }
  const size = chunks.reduce((n, c) => n + c.length, 0);
  const data = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    data.set(c, at);
    at += c.length;
  }
  return `sha256-${base64(sha256(data))}`;
}

function textsOf(value: unknown): string[] | null {
  const list = Array.isArray(value) ? value : [null];
  return list.every((i) => typeof i === 'string') ? (list as string[]) : null;
}

function entry(table: Record<string, unknown>): Locked | null {
  const ref = 'ref' in table ? table['ref'] : '';
  const commit = table['commit'];
  const include = textsOf('include' in table ? table['include'] : []);
  const hash = table['hash'];
  const via = textsOf('via' in table ? table['via'] : []);
  if (
    typeof ref === 'string' &&
    typeof commit === 'string' &&
    include !== null &&
    typeof hash === 'string' &&
    via !== null &&
    Boolean(ref) !== Boolean(via.length)
  ) {
    return {
      ref,
      commit,
      include: include.map((f) => strip(f, '/')),
      hash,
      via: [...via].sort(compare),
    };
  }
  return null;
}

function lockPath(files: Files, root: string): string {
  const at = (n: string) => (root ? `${root}/${n}` : n);
  return [LOCK_NAME, OLD_LOCK_NAME].map(at).find((p) => files.isFile(p)) ?? at(LOCK_NAME);
}

/** The TOML error of `spezi.lock`, or null for a valid or a missing file. */
export function lockError(files: Files, root = ''): string | null {
  const path = lockPath(files, root);
  if (!files.isFile(path)) return null;
  try {
    loadToml(files.text(path) ?? '');
    return null;
  } catch (error) {
    return (error as Error).message.split('\n')[0];
  }
}

/** Read `spezi.lock` below a folder. A missing or broken file or entry gives no entry. */
export function readLock(files: Files, root = ''): Map<string, Locked> {
  const path = lockPath(files, root);
  let data: Record<string, unknown>;
  try {
    data = files.isFile(path) ? loadToml(files.text(path) ?? '') : {};
  } catch {
    return new Map();
  }
  const tables = 'upstream' in data ? data['upstream'] : {};
  const found = new Map<string, Locked>();
  if (typeof tables === 'object' && tables !== null && !Array.isArray(tables)) {
    for (const [repo, table] of Object.entries(tables)) {
      if (typeof table === 'object' && table !== null && !Array.isArray(table)) {
        const e = entry(table as Record<string, unknown>);
        if (e) found.set(repo, e);
      }
    }
  }
  return found;
}
