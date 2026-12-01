import { compare, pathCompare } from './py';

/**
 * The files of one commit of a repository in memory: every path of the tree, and the content of
 * the files that the app loaded (spec 000032).
 */

const UTF8 = new TextDecoder('utf-8', { fatal: false, ignoreBOM: true });
const STRICT = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** The content of one file, or a reason why the app did not load it. */
export type Content = Uint8Array | 'too-large' | 'not-loaded';

/** The files of one commit. */
export class Files {
  private readonly texts = new Map<string, string>();
  readonly dirs: ReadonlySet<string>;
  readonly paths: readonly string[];

  /**
   * @param tree Every file path of the commit, below the root, with `/`.
   * @param contents The content of each loaded file.
   */
  constructor(
    tree: Iterable<string>,
    private readonly contents: ReadonlyMap<string, Content> = new Map(),
  ) {
    this.paths = [...new Set(tree)].sort(compare);
    const dirs = new Set<string>();
    for (const path of this.paths) {
      const parts = path.split('/');
      for (let i = 1; i < parts.length; i += 1) dirs.add(parts.slice(0, i).join('/'));
    }
    this.dirs = dirs;
  }

  /** True for a file of the commit. */
  isFile(path: string): boolean {
    return this.fileSet().has(path);
  }

  /** True for a folder of the commit. A folder exists only with a file in it. */
  isDir(path: string): boolean {
    return path === '' || path === '.' || this.dirs.has(path.replace(/\/+$/, ''));
  }

  /** True for a file or a folder. */
  exists(path: string): boolean {
    return this.isFile(path) || this.isDir(path);
  }

  /** The files below a folder, as paths from the root, in the order of Python for paths. */
  below(folder: string): string[] {
    const prefix = folder === '' || folder === '.' ? '' : `${folder.replace(/\/+$/, '')}/`;
    return this.paths.filter((p) => p.startsWith(prefix)).sort(pathCompare);
  }

  /** The bytes of a loaded file, or undefined. */
  bytes(path: string): Uint8Array | undefined {
    const content = this.contents.get(path);
    return content instanceof Uint8Array ? content : undefined;
  }

  /** The state of a file that the app did not load, or undefined for a loaded file. */
  missing(path: string): 'too-large' | 'not-loaded' | undefined {
    const content = this.contents.get(path);
    return content instanceof Uint8Array ? undefined : (content ?? 'not-loaded');
  }

  /** The text of a loaded file. Bytes that are no UTF-8 become U+FFFD. */
  text(path: string): string | undefined {
    const known = this.texts.get(path);
    if (known !== undefined) return known;
    const bytes = this.bytes(path);
    if (bytes === undefined) return undefined;
    const text = universal(UTF8.decode(bytes));
    this.texts.set(path, text);
    return text;
  }

  /**
   * The text of a loaded file, as `errors="ignore"` of Python reads it: bytes that are no UTF-8
   * drop out.
   */
  textIgnore(path: string): string | undefined {
    return this.text(path)?.replace(/\uFFFD/g, '');
  }

  /**
   * The text of a loaded file in strict UTF-8.
   *
   * @returns The text, or the line of the first byte that is no UTF-8.
   */
  strict(path: string): { text: string } | { badLine: number } | undefined {
    const bytes = this.bytes(path);
    if (bytes === undefined) return undefined;
    try {
      return { text: universal(STRICT.decode(bytes)) };
    } catch {
      return { badLine: badLine(bytes) };
    }
  }

  private fileSetCache?: Set<string>;

  private fileSet(): Set<string> {
    this.fileSetCache ??= new Set(this.paths);
    return this.fileSetCache;
  }
}

/** The line of the first byte that is no UTF-8, from 1. */
function badLine(bytes: Uint8Array): number {
  let line = 1;
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    const size = b < 0x80 ? 1 : b >= 0xc2 && b < 0xe0 ? 2 : b >= 0xe0 && b < 0xf0 ? 3 : b >= 0xf0 && b < 0xf5 ? 4 : 0;
    if (size === 0 || i + size > bytes.length) return line;
    try {
      STRICT.decode(bytes.subarray(i, i + size));
    } catch {
      return line;
    }
    if (b === 0x0a) line += 1;
    i += size;
  }
  return line;
}

/** The line ends of a text file as Python reads it: `\r\n` and `\r` become `\n`. */
export function universal(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}
