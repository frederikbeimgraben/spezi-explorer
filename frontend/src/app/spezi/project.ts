/**
 * The layout of a project with specs: settings, rule IDs and the parsed specs. A port of
 * `project.py` of the kit (spec 000118).
 */
import { parse as parseToml } from 'smol-toml';
import { isMap, isScalar, isSeq, parseDocument, type Node as YamlNode } from 'yaml';
import { Files } from './files';
import { basename, compare, parts, printable, repr, sorted } from './py';

export const KIT_REPO = 'github.com/frederikbeimgraben/spezi';
export const CONFIG_NAME = 'spezi.toml';
export const OLD_CONFIG_NAME = 'specs.toml';

export type Kind =
  | 'functional'
  | 'non-functional'
  | 'protocol'
  | 'structure'
  | 'style'
  | 'convention'
  | 'workflow'
  | 'agent'
  | 'decision';

export type Status = 'draft' | 'approved' | 'replaced' | 'removed';
export const STATUSES: readonly Status[] = ['draft', 'approved', 'replaced', 'removed'];
export const IN_FORCE: ReadonlySet<Status | null> = new Set<Status | null>(['draft', 'approved']);

export type Forge = 'github' | 'gitlab' | 'codeberg';
export const FORGES: readonly Forge[] = ['github', 'gitlab', 'codeberg'];

/** The kind folders below `specs/`, with the prefix and the kind, in the order of the kit. */
export const KINDS: readonly (readonly [string, string, Kind])[] = [
  ['requirements/functional', 'F', 'functional'],
  ['requirements/non-functional', 'NF', 'non-functional'],
  ['protocols', 'P', 'protocol'],
  ['structures', 'U', 'structure'],
  ['style', 'S', 'style'],
  ['conventions', 'C', 'convention'],
  ['workflow', 'W', 'workflow'],
  ['agents', 'A', 'agent'],
  ['decisions', 'D', 'decision'],
];
export const KINDS_BY_PREFIX: ReadonlyMap<string, Kind> = new Map(KINDS.map(([, p, k]) => [p, k]));
export const PREFIXES = KINDS.map(([, p]) => p).join('|');

const TOP_KEYS = new Set([
  'repo',
  'forge',
  'base_ref',
  'code_dirs',
  'code_suffixes',
  'max_elements',
  'ste',
  'features',
  'upstream',
  'own',
]);
const REPO_KEYS = new Set(['ref', 'include', 'transitive']);
export const ATTRIBUTES_NAME = '.gitattributes';
export const UPSTREAM_ATTRIBUTE = 'specs/.upstream/** -text';
export const FEATURES = ['mcp', 'agents', 'claude', 'ci', 'skills'] as const;
const OLD_FEATURES = ['flake', 'envrc'];
export const UPSTREAM = '.upstream';
export const TEMPLATES = '.templates';

export const FOLDER = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const FILE_NAME = /^[0-9]{6}_[a-z0-9]+(-[a-z0-9]+)*\.md$/;
export const REPO = String.raw`[a-z0-9.-]+\.[a-z]+(?:/[A-Za-z0-9_.-]+){2,}`;
export const SUFFIX_ERROR = 'code_suffixes must start with a dot, for example .rs';
const SELF_ERROR = (name: string) =>
  `${name} is this project (repo in spezi.toml); a project cannot add itself`;
const TOP_FOLDERS = new Set(KINDS.map(([folder]) => folder.split('/')[0]));
export const NUMBER = '[0-9]{6}';
const NUMBERED = new RegExp(`^${NUMBER}_`);
export const LONG_LOCAL = `(?:${PREFIXES})/[a-z0-9-]+/[a-z0-9-]+/${NUMBER}`;
export const SHORT = new RegExp(`^(?:(${REPO}):)?(${NUMBER})$`);
export const REF = '[A-Za-z0-9_.+/-]+';
export const AT_REF = `(?:${REPO}@${REF}:|@${REF}:)`;
const AT = new RegExp(`^(${REPO})?@(${REF}):(${NUMBER})$`);

/** Split a short form into the short form without a ref and the ref (kit rule 000047). */
export function withoutRef(ref: string): [string, string | null] {
  const found = AT.exec(ref);
  return found ? [found[1] ? `${found[1]}:${found[3]}` : found[3], found[2]] : [ref, null];
}

export type Value = string | readonly string[];
export type Meta = ReadonlyMap<string, Value>;

/** The settings of `spezi.toml`. */
export interface Config {
  readonly baseRef: string;
  readonly forge: Forge | null;
  readonly codeDirs: readonly string[];
  readonly codeSuffixes: ReadonlySet<string>;
  readonly maxElements: number;
  readonly ste: boolean;
  readonly upstream: ReadonlyMap<string, string | null>;
  readonly include: ReadonlyMap<string, readonly string[]>;
  readonly transitive: ReadonlyMap<string, readonly string[]>;
  readonly repo: string;
  readonly features: ReadonlyMap<string, boolean>;
  readonly own: readonly string[];
}

export const DEFAULT_CONFIG: Config = {
  baseRef: 'origin/main',
  forge: null,
  codeDirs: [],
  codeSuffixes: new Set(['.py', '.ts', '.js', '.go', '.rs', '.java', '.kt', '.nix', '.sh']),
  maxElements: 25,
  ste: true,
  upstream: new Map(),
  include: new Map(),
  transitive: new Map(),
  repo: '',
  features: new Map(FEATURES.map((f) => [f, true])),
  own: [],
};

/** True when a part of the kit is switched on. */
export function on(config: Config, feature: string): boolean {
  return config.features.get(feature) ?? true;
}

/** True for a path below a folder whose name starts with a dot. */
export function hidden(rel: string): boolean {
  return parts(rel)
    .slice(0, -1)
    .some((p) => p.startsWith('.'));
}

/** One parsed spec file. */
export class Spec {
  constructor(
    /** The path of the file from the root of the project. */
    readonly path: string,
    /** The folder that holds the kind folders, from the root. */
    readonly base: string,
    readonly fullId: string,
    readonly meta: Meta,
    readonly keys: readonly string[],
    readonly body: string,
    readonly repo: string = '',
  ) {}

  /** The path below the folder of the kind folders. */
  get rel(): string {
    return this.path.slice(this.base.length + 1);
  }

  get number(): string {
    return basename(this.path).slice(0, 6);
  }

  get prefix(): string {
    return this.fullId.split('/', 1)[0];
  }

  get short(): string {
    return this.repo ? `${this.repo}:${this.number}` : this.number;
  }

  get order(): string {
    return this.repo ? `${this.repo}:${this.fullId}` : this.fullId;
  }

  get status(): Status | null {
    const value = this.meta.get('status');
    return typeof value === 'string' && (STATUSES as readonly string[]).includes(value)
      ? (value as Status)
      : null;
  }

  get title(): string {
    const value = this.meta.get('title');
    return value === undefined ? '' : typeof value === 'string' ? value : pyTuple(value);
  }

  /** The entries of a list key, an empty list for a key with one value, or null without it. */
  entries(key: string): readonly string[] | null {
    const value = this.meta.get(key);
    return value === undefined
      ? null
      : typeof value === 'string'
        ? []
        : value.map((v) => withoutRef(v)[0]);
  }
}

/** `str(tuple)` of Python, for a title that is a list. */
function pyTuple(items: readonly string[]): string {
  return items.length === 1 ? `(${repr(items[0])},)` : `(${items.map(repr).join(', ')})`;
}

export class FrontMatterError extends Error {}

function value(node: unknown): Value {
  if (node === null || node === undefined) return [];
  if (isScalar(node)) {
    const text = node.value === null || node.value === undefined ? '' : String(node.value);
    return text === '' && node.type === 'PLAIN' ? [] : text;
  }
  if (isSeq(node) && node.items.every((i) => isScalar(i))) {
    return node.items.map((i) => (isScalar(i) ? String(i.value ?? '') : ''));
  }
  throw new FrontMatterError('a value must be a text or a list of texts');
}

function pairs(block: string): [string, Value][] {
  const doc = parseDocument(block, { schema: 'failsafe', uniqueKeys: false, prettyErrors: false });
  const error = doc.errors[0];
  if (error) {
    const line = error.linePos?.[0].line;
    const cause = error.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, '');
    throw new FrontMatterError(
      line === undefined ? `no valid YAML: ${cause}` : `${line + 1}: no valid YAML: ${cause}`,
    );
  }
  const root = doc.contents as YamlNode | null;
  if (root === null) return [];
  if (!isMap(root)) throw new FrontMatterError('the block must be a mapping');
  const found = root.items.map(
    (pair): [string, Value] => [
      String(isScalar(pair.key) ? (pair.key.value ?? '') : pair.key),
      value(pair.value),
    ],
  );
  if (new Set(found.map(([k]) => k)).size !== found.length) {
    throw new FrontMatterError('a key is there more than one time');
  }
  return found;
}

/** The keys, their order and the body of a spec text, or null without front matter. */
export function parseFrontMatter(text: string): [Meta, string[], string] | null {
  const end = text.startsWith('---\n') ? text.indexOf('\n---\n', 4) : -1;
  if (end < 0) return null;
  const found = pairs(text.slice(4, end));
  return [new Map(found), found.map(([k]) => k), text.slice(end + 5)];
}

export function kindOf(rel: string): [string, Kind, string[]] | null {
  const relParts = parts(rel);
  for (const [folder, prefix, kind] of KINDS) {
    const f = folder.split('/');
    if (f.every((p, i) => relParts[i] === p) && relParts.length >= f.length) {
      return [prefix, kind, relParts.slice(f.length)];
    }
  }
  return null;
}

function atLine(error: string): [string, string] {
  const found = /^([0-9]+: )([\s\S]*)$/.exec(error);
  return found ? [found[1], found[2]] : ['', error];
}

/** A path as it stands in an error. */
export function shownPath(path: string): string {
  const plain = !path.includes(': ') && !path.startsWith("'") && !path.startsWith('"') && printable(path);
  return plain ? path : repr(path);
}

export const SHOWN_PATH = String.raw`(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|[^\s:'"][^:\n]*?)`;

/** The path of a path as it stands in an error. */
export function plainPath(shown: string): string {
  const quoted = (shown[0] === "'" || shown[0] === '"') && shown.length > 1 && shown.endsWith(shown[0]);
  return quoted ? unrepr(shown) : shown;
}

function unrepr(shown: string): string {
  return shown
    .slice(1, -1)
    .replace(/\\(x[0-9a-f]{2}|u[0-9a-f]{4}|U[0-9a-f]{8}|[nrt\\'"])/g, (_, e: string) => {
      switch (e[0]) {
        case 'n':
          return '\n';
        case 'r':
          return '\r';
        case 't':
          return '\t';
        case 'x':
        case 'u':
        case 'U':
          return String.fromCodePoint(parseInt(e.slice(1), 16));
        default:
          return e;
      }
    });
}

/** Split an error into its path as it stands in the error and the rest after `: `. */
export function splitPath(error: string): [string, string] {
  const found = new RegExp(`^(${SHOWN_PATH}): `).exec(error);
  return found ? [found[1], error.slice(found[0].length)] : [error, ''];
}

function atPath(path: string, error: string): string {
  const shown = shownPath(path);
  return /^[0-9]+: /.test(error) ? `${shown}:${error}` : `${shown}: ${error}`;
}

/** The spec of one file below `base`, and the errors of its layout. */
export function parseSpec(
  files: Files,
  path: string,
  base: string,
  repo: string,
): [Spec | null, string[]] {
  const kind = kindOf(path.slice(base.length + 1));
  if (kind === null) return [null, ['not below a kind folder (000051)']];
  const [prefix, , below] = kind;
  if (below.length !== 3) {
    return [null, ['must be <area>/<topic>/<file> below the kind folder (000004)']];
  }
  const name = basename(path);
  const errors = [
    ...(FILE_NAME.test(name) ? [] : ['file name has the wrong form (000016)']),
    ...below
      .slice(0, 2)
      .filter((f) => !FOLDER.test(f))
      .map((f) => `folder ${repr(f)} has the wrong form (000005)`),
  ];
  const read = files.strict(path);
  if (read === undefined) return [null, [...errors, 'not loaded']];
  if ('badLine' in read) return [null, [...errors, `${read.badLine}: not UTF-8 (000009)`]];
  let parsed: [Meta, string[], string] | null;
  try {
    parsed = parseFrontMatter(read.text);
  } catch (error) {
    if (!(error instanceof FrontMatterError)) throw error;
    const [line, text] = atLine(error.message);
    return [null, [...errors, `${line}front matter: ${text} (000009)`]];
  }
  if (parsed === null) return [null, [...errors, 'no front matter (000009)']];
  const [meta, keys, body] = parsed;
  const fullId = `${prefix}/${below[0]}/${below[1]}/${name.slice(0, 6)}`;
  return [new Spec(path, base, fullId, meta, keys, body, repo), errors];
}

/** The file of the settings: `spezi.toml`, or `specs.toml` before the migration of the name. */
export function configFile(files: Files): string {
  return [CONFIG_NAME, OLD_CONFIG_NAME].find((n) => files.isFile(n)) ?? CONFIG_NAME;
}

export class ConfigError extends Error {}

type Table = Record<string, unknown>;

function isTable(value: unknown): value is Table {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Date);
}

function text(data: Table, key: string, fallback: string): string {
  const v = key in data ? data[key] : fallback;
  if (typeof v !== 'string') throw new ConfigError(`spezi.toml: ${key} must be a string`);
  return v;
}

function forge(data: Table): Forge | null {
  const v = data['forge'];
  if (v === undefined) return null;
  if (typeof v === 'string' && (FORGES as readonly string[]).includes(v)) return v as Forge;
  throw new ConfigError(`spezi.toml: forge must be ${FORGES.join(', ')}`);
}

function texts(data: Table, key: string, fallback: readonly string[]): string[] {
  const v = key in data ? data[key] : [...fallback];
  if (!Array.isArray(v) || !v.every((i) => typeof i === 'string')) {
    throw new ConfigError(`spezi.toml: ${key} must be a list of strings`);
  }
  return v as string[];
}

function suffixes(data: Table, fallback: ReadonlySet<string>): Set<string> {
  const found = texts(data, 'code_suffixes', sorted(fallback));
  if (!found.every((s) => s.startsWith('.'))) throw new ConfigError(`spezi.toml: ${SUFFIX_ERROR}`);
  return new Set(found);
}

function wholeNumber(data: Table, key: string, fallback: number): number {
  const v = key in data ? data[key] : fallback;
  const ok = (typeof v === 'number' && Number.isInteger(v)) || typeof v === 'bigint';
  if (!ok || Number(v) < 1) throw new ConfigError(`spezi.toml: ${key} must be a whole number from 1`);
  return Number(v);
}

function switchOf(data: Table, key: string, fallback: boolean): boolean {
  const v = key in data ? data[key] : fallback;
  if (typeof v !== 'boolean') throw new ConfigError(`spezi.toml: ${key} must be true or false`);
  return v;
}

function upstreamTables(data: Table): [string, Table][] {
  const v = 'upstream' in data ? data['upstream'] : {};
  if (!isTable(v) || !Object.values(v).every(isTable)) {
    throw new ConfigError('spezi.toml: upstream must hold one table [upstream."<repo>"] each');
  }
  const found = Object.entries(v) as [string, Table][];
  for (const [repo, table] of found) {
    for (const key of Object.keys(table)) {
      if (!REPO_KEYS.has(key)) {
        throw new ConfigError(`spezi.toml: unknown key ${key} in [upstream."${repo}"]`);
      }
    }
  }
  return found;
}

function features(data: Table): Map<string, boolean> {
  const v = 'features' in data ? data['features'] : {};
  if (!isTable(v)) throw new ConfigError('spezi.toml: features must be a table [features]');
  const unknown = sorted(
    Object.keys(v).filter((k) => !(FEATURES as readonly string[]).includes(k) && !OLD_FEATURES.includes(k)),
  );
  if (unknown.length) {
    throw new ConfigError(
      `spezi.toml: features has no switch ${unknown.join(', ')}; the switches are ${FEATURES.join(', ')}`,
    );
  }
  if (!Object.values(v).every((x) => typeof x === 'boolean')) {
    throw new ConfigError('spezi.toml: each switch of features must be true or false');
  }
  return new Map(FEATURES.map((name) => [name, (v[name] as boolean | undefined) ?? true]));
}

/** The content of a TOML text, or the text of the error of the parser. */
export function loadToml(source: string): Table {
  return parseToml(source) as Table;
}

/** Read `spezi.toml`. A missing file or key gets the default. */
export function readConfig(source: string | undefined): Config {
  let data: Table;
  try {
    data = source === undefined ? {} : loadToml(source);
  } catch (error) {
    throw new ConfigError(`spezi.toml: no valid TOML: ${(error as Error).message.split('\n')[0]}`);
  }
  const unknownKey = Object.keys(data).find((k) => !TOP_KEYS.has(k));
  if (unknownKey !== undefined) throw new ConfigError(`spezi.toml: unknown key ${unknownKey}`);
  const d = DEFAULT_CONFIG;
  const upstream = upstreamTables(data);
  return {
    baseRef: text(data, 'base_ref', d.baseRef),
    forge: forge(data),
    codeDirs: texts(data, 'code_dirs', d.codeDirs),
    codeSuffixes: suffixes(data, d.codeSuffixes),
    maxElements: wholeNumber(data, 'max_elements', d.maxElements),
    ste: switchOf(data, 'ste', d.ste),
    upstream: new Map(upstream.map(([repo, t]) => [repo, text(t, 'ref', '') || null])),
    include: new Map(upstream.map(([repo, t]) => [repo, texts(t, 'include', [])])),
    transitive: new Map(upstream.map(([repo, t]) => [repo, texts(t, 'transitive', [])])),
    repo: text(data, 'repo', d.repo),
    features: features(data),
    own: texts(data, 'own', d.own),
  };
}

/** Read `spezi.toml` of the project, and fail on a pair of settings that do not fit. */
export function projectConfig(source: string | undefined): Config {
  const config = readConfig(source);
  if (on(config, 'claude') && !on(config, 'agents')) {
    throw new ConfigError('spezi.toml: features.claude needs features.agents');
  }
  if (config.upstream.has(config.repo)) {
    throw new ConfigError(`spezi.toml: ${SELF_ERROR(config.repo)}`);
  }
  if (source !== undefined && on(config, 'ci') && config.forge === null) {
    throw new ConfigError('spezi.toml: features.ci needs a forge; set forge or features.ci = false');
  }
  return config;
}

const REPO_FULL = new RegExp(`^${REPO}$`);

/** A project with a `specs/` folder, read from the files of one commit. */
export class Project {
  private loaded?: [Spec[], string[]];
  private upstreamParsed?: [string, [Spec | null, string[]]][];
  private copiesCache?: Set<string>;

  constructor(
    readonly files: Files,
    readonly config: Config,
  ) {}

  /** Read the project from the files of a commit. */
  static open(files: Files): Project {
    const name = configFile(files);
    return new Project(files, projectConfig(files.isFile(name) ? files.text(name) : undefined));
  }

  readonly specsDir = 'specs';
  readonly upstreamDir = `specs/${UPSTREAM}`;
  readonly templatesDir = `specs/${TEMPLATES}`;
  readonly indexPath = 'specs/README.md';

  /** The repositories that have a copy below `specs/.upstream/`. */
  copies(): Set<string> {
    if (this.copiesCache) return this.copiesCache;
    const prefix = `${this.upstreamDir}/`;
    const dirs = sorted([...this.files.dirs].filter((d) => d.startsWith(prefix)));
    const roots = dirs
      .map((d) => d.slice(prefix.length))
      .filter(
        (rel) =>
          REPO_FULL.test(rel) &&
          this.files
            .below(`${prefix}${rel}`)
            .map((p) => p.slice(prefix.length + rel.length + 1).split('/')[0])
            .some((child) => TOP_FOLDERS.has(child) || child === 'README.md'),
      );
    this.copiesCache = new Set(roots.filter((r) => !roots.some((o) => r.startsWith(`${o}/`))));
    return this.copiesCache;
  }

  /** True when a copy exists and `.gitattributes` lacks the line of (kit rule 000048). */
  needsAttribute(): boolean {
    const source = this.files.isFile(ATTRIBUTES_NAME) ? (this.files.text(ATTRIBUTES_NAME) ?? '') : '';
    const lines = source.split('\n').map((s) => s.trim());
    return this.copies().size > 0 && !lines.includes(UPSTREAM_ATTRIBUTE);
  }

  /** Parse every rule of the project: the specs and the errors of the file layout. */
  load(): [Spec[], string[]] {
    if (this.loaded) return this.loaded;
    if (!this.files.isDir(this.specsDir)) {
      this.loaded = [[], ['specs/: the folder does not exist (000004)']];
      return this.loaded;
    }
    const all = this.files
      .below(this.specsDir)
      .filter((p) => !hidden(p.slice(this.specsDir.length + 1)));
    const parent = (p: string) => p.split('/').slice(0, -1).join('/');
    const top = all
      .filter((p) => parent(p) === this.specsDir && basename(p) !== 'README.md')
      .map((p) => `${shownPath(`specs/${basename(p)}`)}: specs/ holds only rules and README.md (000051)`);
    const deeper = all.filter((p) => parent(p) !== this.specsDir);
    const parsed = deeper
      .filter((p) => p.endsWith('.md') && basename(p).lastIndexOf('.') > 0)
      .map((p): [string, [Spec | null, string[]]] => [p, parseSpec(this.files, p, this.specsDir, '')]);
    const other = deeper
      .filter((p) => !(p.endsWith('.md') && basename(p).lastIndexOf('.') > 0))
      .map((p) => [p, p.slice(this.specsDir.length + 1)] as const);
    const loose = other.filter(([, rel]) => kindOf(rel) === null).map(([p]) => atPath(p, 'not below a kind folder (000051)'));
    const misnamed = other
      .filter(([, rel]) => kindOf(rel) !== null && NUMBERED.test(basename(rel)))
      .map(([p]) => atPath(p, 'file name has the wrong form (000016)'));
    const specErrors = parsed.flatMap(([p, [, errors]]) => errors.map((e) => atPath(p, e)));
    const specs = parsed.map(([, [spec]]) => spec).filter((s): s is Spec => s !== null);
    this.loaded = [specs, [...top, ...misnamed, ...loose, ...specErrors]];
    return this.loaded;
  }

  private parseUpstream(): [string, [Spec | null, string[]]][] {
    if (this.upstreamParsed) return this.upstreamParsed;
    this.upstreamParsed = sorted(this.copies()).flatMap((repo) => {
      const base = `${this.upstreamDir}/${repo}`;
      return this.files
        .below(base)
        .filter((p) => p.endsWith('.md') && p.slice(base.length + 1).includes('/'))
        .map((p): [string, [Spec | null, string[]]] => [p, parseSpec(this.files, p, base, repo)]);
    });
    return this.upstreamParsed;
  }

  /** Parse every rule of the copies below `specs/.upstream/`. Skip a file that is no rule. */
  loadUpstream(): Spec[] {
    return this.parseUpstream()
      .filter(([, [spec, errors]]) => spec !== null && errors.length === 0)
      .map(([, [spec]]) => spec as Spec);
  }

  /** The errors of each rule of the copies that the program cannot read (kit rule 000065). */
  copyErrors(): string[] {
    return this.parseUpstream().flatMap(([p, [, errors]]) => errors.map((e) => atPath(p, e)));
  }

  /** The rules of the project, then the rules of the copies. */
  allSpecs(): Spec[] {
    return [...this.load()[0], ...this.loadUpstream()];
  }

  /** The spec of a short form (kit rule 000047), or null. */
  find(ref: string): Spec | null {
    const match = SHORT.exec(withoutRef(ref)[0]);
    if (match === null) return null;
    const repo = match[1] ?? '';
    const pool = repo ? this.loadUpstream() : this.load()[0];
    return pool.find((s) => s.repo === repo && s.number === match[2]) ?? null;
  }
}

/** Sort specs by a text key with the order of Python. */
export function byKey(specs: readonly Spec[], key: (s: Spec) => string): Spec[] {
  return [...specs].sort((a, b) => compare(key(a), key(b)));
}
