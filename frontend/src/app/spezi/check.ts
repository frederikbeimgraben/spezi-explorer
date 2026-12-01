/**
 * The check of the specs of one commit: the port of `check.py` and of the JSON form of
 * `data.py` of the kit (spec 000118). The check reads only the `Files` of the commit and a
 * `GitView`. It does not read the base branch, so it gives no error of rule 000123 of the kit.
 */
import { AGENTS, block, markerError, merge } from './agents';
import type { Finding, GitView, Listed, Report } from './api';
import { breaks } from './breaks';
import { type Context, where } from './context';
import { Files } from './files';
import { index } from './index-text';
import { LOCK_NAME, lockError, readLock, treeHash, type Locked } from './lock';
import {
  ATTRIBUTES_NAME,
  ConfigError,
  FILE_NAME,
  IN_FORCE,
  KINDS_BY_PREFIX,
  KIT_REPO,
  LONG_LOCAL,
  Project,
  REPO,
  SHORT,
  SHOWN_PATH,
  Spec,
  UPSTREAM_ATTRIBUTE,
  hidden,
  on,
  plainPath,
  shownPath,
  splitPath,
  withoutRef,
  type Status,
  type Value,
} from './project';
import {
  basename,
  countBefore,
  escape,
  findall,
  finditer,
  fullmatch,
  parts,
  pathCompare,
  repr,
  sorted,
  splitlines,
  strip,
  suffix,
  unique,
} from './py';
import { ITEM, badReferences, bareNumbers, items, oldReferences, prose, references } from './refs';
import { DIAGRAMS, SECTION_CHECKS, checkPlain, schemaPath } from './sections';
import { findings } from './ste';
import { conflicts, kept, missing, wanted, type Wanted } from './transitive';

type Errors = string[];

const KEYS = [
  'id',
  'title',
  'kind',
  'status',
  'owner',
  'updated',
  'replaced_by',
  'replaces',
  'version',
  'media_type',
  'diagram',
  'tests',
  'protocols',
  'structures',
  'implementation',
  'scope',
];
const REQUIRED = new Set(['id', 'title', 'kind', 'status', 'owner', 'updated', 'scope']);
const VERSION = /^[1-9][0-9]*$/;
const MEDIA_TYPE = /^[a-z]+\/[a-z0-9.+-]+$/;
const TEST_ENTRY = /^[^:\s]+:[A-Za-z_][A-Za-z0-9_.]*$/;
const SKILLS = '.claude/skills/spezi-';
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const LABEL = /^(Reason|Test):/gm;
const MUST = /\bmust\b/;
const W = String.raw`\p{L}\p{N}_`;
const FOREIGN_LONG_REF = new RegExp(`(?<![${W}/.-])(${REPO}):(${LONG_LOCAL})\\b`, 'gu');
const QUOTED = /'([^'\n]+)'/g;
const NO_RULE = /^(\S+) names (?:no rule|a rule with)/g;
const LIST = /: \[[^\]]*\]/g;
const NAMED_REF = new RegExp(`§[^\\s]+|\\(spec [^()\\n]*\\)|(?<![${W}/.-])(?:${REPO}):[A-Za-z0-9/-]+`, 'gu');
const ERROR = new RegExp(
  `^(?:(${SHOWN_PATH})(?::([0-9]+))?: )?([\\s\\S]*?)(?: \\(((?:${REPO}:)?[0-9]{6})\\))?$`,
);

/** `repr()` of Python for a value of the front matter, or `None`. */
function pyValue(value: Value | undefined): string {
  if (value === undefined) return 'None';
  if (typeof value === 'string') return repr(value);
  return value.length === 1 ? `(${repr(value[0])},)` : `(${value.map(repr).join(', ')})`;
}

function errorIf(bad: boolean, error: string): Errors {
  return bad ? [error] : [];
}

function inside(path: string): boolean {
  const p = parts(path);
  let depth = 0;
  for (const part of p) {
    depth += part === '..' ? -1 : part === '.' ? 0 : 1;
    if (depth < 0) return false;
  }
  return Boolean(path) && !path.startsWith('/');
}

function hasFunction(files: Files, path: string, fn: string): boolean {
  const name = escape(fn.split('.').pop() ?? fn);
  const pattern =
    suffix(path) === '.py'
      ? new RegExp(`^[ \\t]*(?:async[ \\t]+)?def[ \\t]+${name}\\(`, 'm')
      : new RegExp(`(?<![A-Za-z0-9_])${name}(?![A-Za-z0-9_])`);
  return pattern.test(files.text(path) ?? '');
}

function testFile(files: Files, entry: string): boolean {
  const path = entry.split(':')[0];
  return TEST_ENTRY.test(entry) && inside(path) && files.isFile(path);
}

function realDate(text: string): boolean {
  if (!DATE.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return y >= 1 && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function pathErrors(ctx: Context, spec: Spec, key: string): Errors {
  const rel = where(spec);
  return (spec.entries(key) ?? [])
    .filter((p) => !inside(p) || !ctx.project.files.exists(normal(p)))
    .map((p) =>
      !inside(p)
        ? `${rel}: ${key} path ${repr(p)} is not a path in the repository (000114)`
        : `${rel}: ${key} path ${repr(p)} does not exist (000009)`,
    );
}

/** A path of the front matter as a path of the tree: without `./` and a last `/`. */
function normal(path: string): string {
  const out: string[] = [];
  for (const part of parts(path)) {
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

function checkImplementation(ctx: Context, spec: Spec): Errors {
  const rel = where(spec);
  const value = spec.meta.get('implementation');
  const inForce = IN_FORCE.has(spec.status);
  if (inForce && value === 'null') return [];
  if (inForce && Array.isArray(value) && value.length) return pathErrors(ctx, spec, 'implementation');
  if (inForce) return [`${rel}: implementation must be a list of paths or null (000009)`];
  if (value === undefined) return [];
  return [`${rel}: implementation goes with status draft or approved only (000009)`];
}

function keyErrors(rel: string, keys: readonly string[]): Errors {
  const order = KEYS.filter((k) => keys.includes(k));
  const unknown = keys.filter((k) => !KEYS.includes(k));
  const missingKeys = KEYS.filter((k) => REQUIRED.has(k) && !keys.includes(k));
  const wrong = keys.slice(0, order.length).find((k, i) => k !== order[i]);
  return [
    ...missingKeys.map((k) => `${rel}: the front matter has no key ${k} (000009)`),
    ...unknown.map((k) => `${rel}: front matter key ${repr(k)} is no key of a spec (000113)`),
    ...errorIf(
      wrong !== undefined && !unknown.length,
      `${rel}: front matter key ${repr(wrong ?? '')} is not in its place; the order is ${order.join(', ')} (000009)`,
    ),
  ];
}

function checkKindKeys(spec: Spec): Errors {
  const rel = where(spec);
  const meta = spec.meta;
  const pairs: [string, string][] = [
    ['version', 'P'],
    ['media_type', 'P'],
    ['diagram', 'U'],
  ];
  const kindOf = (prefix: string) => KINDS_BY_PREFIX.get(prefix) ?? '';
  return [
    ...pairs
      .filter(([key, prefix]) => spec.prefix === prefix && !meta.has(key))
      .map(([key, prefix]) => `${rel}: a ${kindOf(prefix)} spec must have ${key} (000009)`),
    ...pairs
      .filter(([key, prefix]) => spec.prefix !== prefix && meta.has(key))
      .map(([key, prefix]) => `${rel}: ${key} goes with kind ${kindOf(prefix)} only (000009)`),
    ...errorIf(
      meta.has('version') && !VERSION.test(strValue(meta.get('version'))),
      `${rel}: version must be a whole number from 1 (000030)`,
    ),
    ...errorIf(
      meta.has('media_type') && !MEDIA_TYPE.test(strValue(meta.get('media_type'))),
      `${rel}: media_type ${pyValue(meta.get('media_type'))} is no media type (000009)`,
    ),
    ...errorIf(
      meta.has('diagram') && !(typeof meta.get('diagram') === 'string' && DIAGRAMS.has(meta.get('diagram') as string)),
      `${rel}: diagram must be one of ${[...DIAGRAMS.keys()].join(', ')} (000187)`,
    ),
  ];
}

/** `str()` of Python for a value of the front matter. */
function strValue(value: Value | undefined): string {
  return value === undefined ? 'None' : typeof value === 'string' ? value : pyValue(value);
}

function linkError(ctx: Context, rel: string, key: string, entry: string, prefix: string, rule: string): Errors {
  const target = ctx.local.get(entry);
  if (target === undefined) return [`${rel}: ${key} entry ${repr(entry)} names no spec; use the number (${rule})`];
  if (target.prefix !== prefix) {
    return [`${rel}: ${key} entry ${repr(entry)} names no ${KINDS_BY_PREFIX.get(prefix)} spec (${rule})`];
  }
  if (!IN_FORCE.has(target.status)) return [`${rel}: ${key} entry ${repr(entry)} is not in force (${rule})`];
  return [];
}

function checkLinks(ctx: Context, spec: Spec, key: string, prefix: string, rule: string): Errors {
  const rel = where(spec);
  const value = spec.entries(key);
  if (value === null) return [];
  const kindError = !['F', 'NF'].includes(spec.prefix) ? [`${rel}: ${key} goes with an F or NF spec only (${rule})`] : [];
  if (!value.length) return [...kindError, `${rel}: ${key} must be a list of spec numbers (${rule})`];
  const twice = errorIf(new Set(value).size !== value.length, `${rel}: ${key} lists a spec two times (${rule})`);
  return [...kindError, ...value.flatMap((e) => linkError(ctx, rel, key, e, prefix, rule)), ...twice];
}

function checkPaths(ctx: Context, spec: Spec): Errors {
  const rel = where(spec);
  const tests = (spec.entries('tests') ?? [])
    .filter((entry) => !testFile(ctx.project.files, entry))
    .map((entry) => `${rel}: tests entry ${repr(entry)} names no test file (000009)`);
  const scopeEntries = spec.entries('scope');
  const scope =
    (scopeEntries !== null && scopeEntries.length) || !spec.keys.includes('scope')
      ? pathErrors(ctx, spec, 'scope')
      : [`${rel}: scope must be a list of paths (000009)`];
  return [...tests, ...checkImplementation(ctx, spec), ...scope];
}

function checkMeta(ctx: Context, spec: Spec): Errors {
  const rel = where(spec);
  const rawId = (ctx.project.files.text(spec.path) ?? '').split('\n')[1] ?? '';
  const has = new Set(spec.keys);
  const meta = spec.meta;
  const kind = meta.get('kind');
  const values = [
    ...errorIf(rawId !== `id: "${spec.number}"` && has.has('id'), `${rel}: id must be the quoted number of the file name (000009)`),
    ...errorIf(
      kind !== KINDS_BY_PREFIX.get(spec.prefix) && has.has('kind'),
      `${rel}: kind ${pyValue(kind)} does not match the folder (000004)`,
    ),
    ...errorIf(
      spec.status === null && has.has('status'),
      `${rel}: status ${pyValue(meta.get('status'))} is not a valid status (000010)`,
    ),
    ...errorIf(!realDate(strValue(meta.get('updated'))) && has.has('updated'), `${rel}: updated must be YYYY-MM-DD (000009)`),
  ];
  const links = [
    ...checkKindKeys(spec),
    ...checkLinks(ctx, spec, 'protocols', 'P', '000032'),
    ...checkLinks(ctx, spec, 'structures', 'U', '000039'),
  ];
  return [...keyErrors(rel, spec.keys), ...values, ...links, ...checkPaths(ctx, spec)];
}

function checkBody(ctx: Context, spec: Spec): Errors {
  const rel = where(spec);
  const labels = findall(spec.body, LABEL) as string[];
  const ruleText = spec.body.split(/^(?:Reason|Test):/m)[0];
  const okLabels = [[], ['Reason'], ['Test'], ['Reason', 'Test']].some(
    (want) => want.length === labels.length && want.every((w, i) => w === labels[i]),
  );
  const sections = (SECTION_CHECKS.get(spec.prefix) ?? checkPlain)(ctx, spec);
  return [
    ...sections,
    ...errorIf(!okLabels, `${rel}: labels must be Reason, then Test, once each (000015)`),
    ...errorIf(IN_FORCE.has(spec.status) && !MUST.test(ruleText), `${rel}: the rule text has no must or must not (000021)`),
    ...textErrors(ctx, rel, prose(spec.body), true),
  ];
}

function textErrors(ctx: Context, rel: string, text: string, markdown: boolean): Errors {
  return [
    ...oldReferences(text).map((ref) => `${rel}: use (spec ${ref}) in place of §${ref} (000017)`),
    ...badReferences(text).map(
      (ref) => `${rel}: ${ref} must hold only short forms of rules, with ', ' between them (000017)`,
    ),
    ...(markdown ? finditer(text, FOREIGN_LONG_REF) : []).map(
      (m) => `${rel}: use the short form ${m[1]}:${m[2].slice(-6)} (000047)`,
    ),
    ...unique(references(text)).flatMap((ref) => refError(ctx, rel, ref)),
  ];
}

function refError(ctx: Context, rel: string, ref: string): Errors {
  const [short, at] = withoutRef(ref);
  const repo = short.includes(':') ? short.slice(0, short.lastIndexOf(':')) : '';
  if (at === null) return repo ? foreignError(rel, short, ctx.foreign) : localError(ctx, rel, short);
  if (repo) return ctx.project.config.upstream.get(repo) === at ? foreignError(rel, short, ctx.foreign) : [];
  return atRefError(ctx, rel, short, at);
}

function atRefError(ctx: Context, rel: string, number: string, at: string): Errors {
  const found = ctx.git.commit(at);
  const status = found ? ctx.git.statusAt(found, number) : 'draft';
  if (status === null) return [`${rel}: @${at}:${number} names no rule of the project at ${at} (000407)`];
  if (IN_FORCE.has(status as Status)) return [];
  if (status === '') return [`${rel}: @${at}:${number} names a rule without a valid status at ${at} (000407)`];
  return [`${rel}: @${at}:${number} names a rule with the status ${status} at ${at} (000407)`];
}

function localError(ctx: Context, rel: string, number: string): Errors {
  const spec = ctx.local.get(number);
  if (spec === undefined) return [`${rel}: ${number} names no rule of the project (000047)`];
  if (IN_FORCE.has(spec.status)) return [];
  if (spec.status === null) return [`${rel}: ${number} names a rule without a valid status (000047)`];
  return [`${rel}: ${number} names a rule with the status ${spec.status} (000047)`];
}

function foreignError(rel: string, ref: string, foreign: ReadonlyMap<string, Status | null>): Errors {
  if (!foreign.has(ref)) return [`${rel}: ${ref} names no rule in specs/.upstream/ (000047)`];
  const status = foreign.get(ref) ?? null;
  if (status === 'replaced' && rel.startsWith(SKILLS)) {
    return [`${rel}: ${ref} names a rule that a project spec replaces; run spezi install (000049)`];
  }
  if (status === 'replaced') return [`${rel}: ${ref} names a rule that a project spec replaces (000049)`];
  if (IN_FORCE.has(status)) return [];
  return [`${rel}: ${ref} names a rule that is not in force (000049)`];
}

function replacesEntry(ctx: Context, spec: Spec, entry: string, foreign: ReadonlyMap<string, Status | null>): Errors {
  const rel = where(spec);
  const target = ctx.local.get(entry);
  const m = SHORT.exec(entry);
  if (m === null) return [`${rel}: replaces entry ${repr(entry)} is not a short form (000047)`];
  if (entry === spec.number) return [`${rel}: replaces entry ${repr(entry)} names the spec itself (000009)`];
  if (m[1]) return foreign.has(entry) ? [] : [`${rel}: replaces entry ${repr(entry)} names no rule in specs/.upstream/ (000047)`];
  if (target === undefined) return [`${rel}: replaces entry ${repr(entry)} names no spec (000009)`];
  if (target.status !== 'replaced') {
    return [`${rel}: replaces entry ${repr(entry)} names a rule without status replaced (000010)`];
  }
  if (!(target.entries('replaced_by') ?? []).includes(spec.number)) {
    return [`${where(target)}: replaced_by must name ${spec.number} (000010)`];
  }
  return [];
}

function replacedByEntry(ctx: Context, spec: Spec, entry: string): Errors {
  const rel = where(spec);
  const target = ctx.local.get(entry);
  if (target === undefined) return [`${rel}: replaced_by entry ${repr(entry)} names no spec of this repository (000009)`];
  if (!(target.entries('replaces') ?? []).includes(spec.number) || !IN_FORCE.has(target.status)) {
    return [`${rel}: ${entry} is not in force or does not name it in replaces (000010)`];
  }
  return [];
}

function checkReplaces(ctx: Context, specs: readonly Spec[], foreign: ReadonlyMap<string, Status | null>): Errors {
  const replacing = specs.filter((s) => s.entries('replaces') !== null);
  const named = new Set(specs.filter((s) => IN_FORCE.has(s.status)).flatMap((s) => s.entries('replaces') ?? []));
  const replaced = specs.filter((s) => s.status === 'replaced');
  return [
    ...replacing.filter((s) => !(s.entries('replaces') ?? []).length).map((s) => `${where(s)}: replaces must be a list of rule IDs (000009)`),
    ...replacing
      .filter((s) => !IN_FORCE.has(s.status))
      .map((s) => `${where(s)}: replaces goes with status draft or approved only (000009)`),
    ...replacing
      .filter((s) => IN_FORCE.has(s.status))
      .flatMap((s) => (s.entries('replaces') ?? []).flatMap((e) => replacesEntry(ctx, s, e, foreign))),
    ...specs
      .filter((s) => s.status !== 'replaced' && s.entries('replaced_by') !== null)
      .map((s) => `${where(s)}: replaced_by goes with status replaced only (000009)`),
    ...replaced
      .filter((s) => !named.has(s.number))
      .map((s) => `${where(s)}: status replaced, but no spec in force names it in replaces (000010)`),
    ...replaced
      .filter((s) => s.entries('replaced_by')?.length === 0)
      .map((s) => `${where(s)}: replaced_by must be a list of rule numbers (000009)`),
    ...replaced.flatMap((s) => (s.entries('replaced_by') ?? []).flatMap((e) => replacedByEntry(ctx, s, e))),
  ];
}

const REPO_FULL = new RegExp(`^${REPO}$`);

function includeErrors(project: Project, repo: string, include: readonly string[]): Errors {
  const root = `${project.upstreamDir}/${repo}`;
  const folders = include.map((f) => strip(f, '/'));
  return [
    ...folders
      .filter((f) => !project.files.isDir(`${root}/${f}`))
      .map((f) => `spezi.toml: include ${repr(f)} of ${repr(repo)} is not in the copy; run spezi install (000048)`),
    ...project.files
      .below(root)
      .map((p) => p.slice(root.length + 1))
      .filter((rel) => rel !== LOCK_NAME && !folders.some((f) => rel.startsWith(`${f}/`)))
      .map((rel) => `specs/.upstream/${repo}/${rel}: not in include of spezi.toml; run spezi install (000048)`),
  ];
}

function transitiveErrors(project: Project, want: Map<string, Wanted>, copies: Set<string>): Errors {
  return [
    ...missing(project).map(
      ([name, direct]) =>
        `spezi.toml: transitive ${repr(name)} of ${repr(direct)} is not in specs/.upstream/${direct}/${LOCK_NAME} (000092)`,
    ),
    ...[...conflicts(project).entries()].map(
      ([name, directs]) =>
        `spezi.toml: ${repr(name)} has different commits in the ${LOCK_NAME} of ${directs.map(repr).join(' and ')}; add a table for it to spezi.toml (000181)`,
    ),
    ...sorted(want.keys())
      .filter((name) => !copies.has(name))
      .map((name) => `spezi.toml: transitive ${repr(name)} has no copy in specs/.upstream/; run spezi install (000092)`),
    ...sorted(want.keys())
      .filter((name) => project.files.isFile(`${project.upstreamDir}/${name}/${LOCK_NAME}`))
      .map(
        (name) =>
          `specs/.upstream/${name}/${LOCK_NAME}: the copy of a transitive upstream must not hold it; run spezi install (000092)`,
      ),
    ...sorted(want.keys())
      .filter((name) => (want.get(name)?.include.length ?? 0) > 0 && copies.has(name))
      .flatMap((name) => includeErrors(project, name, want.get(name)?.include ?? [])),
  ];
}

function upstreamErrors(project: Project): Errors {
  const upstream = project.config.upstream;
  const copies = project.copies();
  const keep = kept(project);
  return [
    ...sorted([...copies].filter((r) => !keep.has(r))).map(
      (repo) => `specs/.upstream/${repo}: no repository of this name in spezi.toml or in a list transitive (000048)`,
    ),
    ...sorted(upstream.keys())
      .filter((repo) => !REPO_FULL.test(repo))
      .map((repo) => `spezi.toml: upstream ${repr(repo)} is not <host>/<group>/.../<repo> (000047)`),
    ...sorted(upstream.keys())
      .filter((repo) => upstream.get(repo) === null)
      .map((repo) => `spezi.toml: upstream ${repr(repo)} must have ref (000048)`),
    ...sorted(upstream.keys())
      .filter((repo) => !copies.has(repo))
      .map((repo) => `spezi.toml: upstream ${repr(repo)} has no copy in specs/.upstream/; run spezi install (000048)`),
    ...sorted(project.config.include.keys())
      .filter((repo) => (project.config.include.get(repo) ?? []).length > 0 && copies.has(repo))
      .flatMap((repo) => includeErrors(project, repo, project.config.include.get(repo) ?? [])),
    ...transitiveErrors(project, wanted(project), copies),
    ...errorIf(
      project.needsAttribute(),
      `${ATTRIBUTES_NAME}: the line ${repr(UPSTREAM_ATTRIBUTE)} is missing; run spezi install (000048)`,
    ),
  ];
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

function lockAgrees(project: Project, repo: string, entry: Locked): boolean {
  const include = sorted(new Set((project.config.include.get(repo) ?? []).map((f) => strip(f, '/'))));
  return entry.ref === project.config.upstream.get(repo) && sameList(entry.include, include);
}

function lockErrors(project: Project): Errors {
  const broken = lockError(project.files);
  if (broken !== null) return [`${LOCK_NAME}: no valid TOML: ${broken}; run spezi install (000082)`];
  const lock = readLock(project.files);
  const upstream = project.config.upstream;
  const want = wanted(project);
  const keep = kept(project);
  const lockKeys = sorted(lock.keys());
  return [
    ...sorted(new Set([...upstream.keys(), ...want.keys()]))
      .filter((repo) => !lock.has(repo))
      .map((repo) => `${LOCK_NAME}: no entry for ${repr(repo)}; run spezi install (000082)`),
    ...lockKeys
      .filter((repo) => !keep.has(repo))
      .map((repo) => `${LOCK_NAME}: ${repr(repo)} is not in spezi.toml or in a list transitive; run spezi install (000082)`),
    ...sorted(want.keys())
      .filter((repo) => {
        const e = lock.get(repo);
        const w = want.get(repo) as Wanted;
        return e !== undefined && !(e.commit === w.commit && sameList(e.include, w.include) && sameList(e.via, w.via));
      })
      .map(
        (repo) =>
          `${LOCK_NAME}: ${repr(repo)} does not agree with the ${LOCK_NAME} of ${(want.get(repo) as Wanted).via.join(', ')}; run spezi install (000082)`,
      ),
    ...lockKeys
      .filter((repo) => upstream.has(repo) && !lockAgrees(project, repo, lock.get(repo) as Locked))
      .map((repo) => `${LOCK_NAME}: ${repr(repo)} does not agree with ref or include in spezi.toml; run spezi install (000082)`),
    ...lockKeys
      .filter((repo) => {
        if (!project.copies().has(repo)) return false;
        const hash = treeHash(project.files, `${project.upstreamDir}/${repo}`);
        return hash !== null && hash !== (lock.get(repo) as Locked).hash;
      })
      .map((repo) => `specs/.upstream/${repo}: the copy does not agree with its hash in ${LOCK_NAME}; run spezi install (000048)`),
  ];
}

function codeFiles(project: Project): string[] {
  return project.config.codeDirs.flatMap((folder) =>
    project.files
      .below(normal(folder))
      .filter((p) => project.config.codeSuffixes.has(suffix(p)) && !p.split('/').includes('node_modules')),
  );
}

function codeRefs(ctx: Context): Errors {
  return codeFiles(ctx.project).flatMap((p) => textErrors(ctx, p, ctx.project.files.textIgnore(p) ?? '', false));
}

/** Each Markdown file that git tracks, in the order of git. */
function markdownFiles(files: Files): string[] {
  return files.paths.filter((p) => basename(p).endsWith('.md'));
}

function otherMarkdown(project: Project, specs: readonly Spec[]): [string, string][] {
  const skip = new Set(specs.map((s) => s.path));
  return markdownFiles(project.files)
    .filter((rel) => !skip.has(rel) && !rel.startsWith(`${project.upstreamDir}/`))
    .map((rel) => [rel, prose(project.files.textIgnore(rel) ?? '', rel)]);
}

function markdownRefs(ctx: Context, specs: readonly Spec[]): Errors {
  return otherMarkdown(ctx.project, specs).flatMap(([rel, text]) => textErrors(ctx, rel, text, true));
}

function namesARule(ctx: Context, ref: string): boolean {
  const short = withoutRef(ref)[0];
  const cut = short.lastIndexOf(':');
  const repo = cut >= 0 ? short.slice(0, cut) : '';
  const number = cut >= 0 ? short.slice(cut + 1) : short;
  return repo
    ? ctx.foreign.has(short)
    : ctx.local.has(number) || [...ctx.foreign.keys()].some((k) => k.slice(k.lastIndexOf(':') + 1) === number);
}

function bareFindings(ctx: Context, specs: readonly Spec[]): Errors {
  const texts: [string, string][] = [...specs.map((s): [string, string] => [where(s), prose(s.body)]), ...otherMarkdown(ctx.project, specs)];
  return texts.flatMap(([rel, text]) =>
    unique(bareNumbers(text))
      .filter((ref) => namesARule(ctx, ref))
      .map((ref) =>
        withLine(ctx.project.files, `${rel}: a rule number must stand in (spec ...): '${ref}' (000130)`).replace(
          ': a rule number',
          ': warning: a rule number',
        ),
      ),
  );
}

function breakFindings(project: Project, specs: readonly Spec[]): Errors {
  const own = specs.map((s) => where(s));
  const tracked = markdownFiles(project.files).filter((rel) => !rel.startsWith(`${project.upstreamDir}/`));
  return unique([...own, ...tracked]).flatMap((rel) =>
    breaks(project.files.textIgnore(rel) ?? '', rel).map(
      (n) => `${rel}:${n}: warning: a line break must not stand inside a sentence (000405)`,
    ),
  );
}

function unknownRefs(ctx: Context, specs: readonly Spec[]): Errors {
  const files = ctx.project.files;
  const texts: [string, string][] = [
    ...specs.map((s): [string, string] => [where(s), prose(files.textIgnore(s.path) ?? '')]),
    ...otherMarkdown(ctx.project, specs),
    ...codeFiles(ctx.project).map((p): [string, string] => [p, files.textIgnore(p) ?? '']),
  ];
  return texts.flatMap(([rel, text]) =>
    items(text)
      .filter((item) => fullmatch(ITEM, item.text) !== null && item.text.startsWith('@'))
      .map((item) => [item, withoutRef(item.text)[1] ?? ''] as const)
      .filter(([, at]) => ctx.git.commit(at) === null)
      .map(
        ([item, at]) =>
          `${rel}:${countBefore(text, '\n', item.start) + 1}: warning: git does not know the ref ${repr(at)} of (spec ${item.text}) (000407)`,
      ),
  );
}

function projectFiles(project: Project): string[] {
  const skills = sorted(
    new Set(
      [...project.files.dirs].filter((d) => d.startsWith(`${'.claude/skills/'}spezi-`) && d.split('/').length === 3),
    ),
  ).sort(pathCompare);
  const folders = [...skills, project.templatesDir, 'src/spezi/data'];
  return folders.flatMap((f) => project.files.below(f));
}

function inOwn(ctx: Context, spec: Spec): boolean {
  const rel = spec.path.slice(ctx.project.specsDir.length + 1);
  return ctx.project.config.own.some((o) => rel.startsWith(`${strip(o, '/')}/`));
}

function ownRule(ctx: Context, ref: string): boolean {
  const short = withoutRef(ref)[0];
  const cut = short.lastIndexOf(':');
  const repo = cut >= 0 ? short.slice(0, cut) : '';
  const number = cut >= 0 ? short.slice(cut + 1) : short;
  const spec = repo === '' || repo === ctx.project.config.repo ? ctx.local.get(number) : undefined;
  return spec !== undefined && inOwn(ctx, spec);
}

function ownRefs(ctx: Context): Errors {
  const copied = [...ctx.local.values()].filter((s) => !inOwn(ctx, s)).map((s) => s.path).sort(pathCompare);
  return [...projectFiles(ctx.project), ...copied].flatMap((path) => {
    const raw = ctx.project.files.textIgnore(path) ?? '';
    const text = suffix(path) === '.md' ? prose(raw, path) : raw;
    return items(text)
      .filter((item) => fullmatch(ITEM, item.text) !== null && ownRule(ctx, item.text))
      .map((item) => `${path}:${countBefore(text, '\n', item.start) + 1}: (spec ${item.text}) names a rule of own`);
  });
}

/**
 * The number of each spec file of a tree below `specs/`, without the hidden folders and the
 * schema files, as `git_numbers` of the kit gives them. A later path of a number wins.
 */
export function gitNumbers(paths: readonly string[]): Map<string, string> {
  const found = new Map<string, string>();
  for (const path of paths) {
    const name = path.slice(path.lastIndexOf('/') + 1);
    if (path.startsWith('specs/') && FILE_NAME.test(name) && !hidden(path.slice('specs/'.length))) {
      found.set(name.slice(0, 6), path);
    }
  }
  return found;
}

/** The numbers that the base branch gave to a different spec after the branch left it (spec 000013). */
function baseErrors(project: Project, specs: readonly Spec[], git: GitView): Errors {
  const baseRef = project.config.baseRef;
  const forkRef = git.mergeBase(baseRef);
  const base = forkRef ? git.numbersAt(baseRef) : null;
  const fork = forkRef ? git.numbersAt(forkRef) : null;
  if (base === null || fork === null) return [];
  return [...specs]
    .sort((a, b) => (a.number < b.number ? -1 : a.number > b.number ? 1 : 0))
    .filter((s) => base.has(s.number) && !fork.has(s.number) && base.get(s.number) !== s.path)
    .map(
      (s) =>
        `${where(s)}: number ${s.number} is ${base.get(s.number) ?? ''} on ${baseRef}; give the spec a new number (000123)`,
    );
}

function numberErrors(specs: readonly Spec[]): Errors {
  const first = new Map<string, Spec>();
  for (const s of [...specs].reverse()) first.set(s.number, s);
  return specs.filter((s) => first.get(s.number) !== s).map((s) => `${where(s)}: number used by ${where(first.get(s.number) as Spec)} (000013)`);
}

function schemaErrors(project: Project, specs: readonly Spec[]): Errors {
  const owned = new Set(specs.filter((s) => s.prefix === 'P').map((s) => schemaPath(s.path)));
  return project.files
    .below(`${project.specsDir}/protocols`)
    .filter((p) => p.endsWith('.json') && !owned.has(p))
    .map((p) => `${p}: no protocol spec owns this schema file (000028)`);
}

function foreignStatus(specs: readonly Spec[], upstream: readonly Spec[]): Map<string, Status | null> {
  const replaced = new Set(
    specs.filter((s) => IN_FORCE.has(s.status)).flatMap((s) => (s.entries('replaces') ?? []).filter((e) => e.includes(':'))),
  );
  return new Map(upstream.map((s) => [s.short, replaced.has(s.short) ? 'replaced' : s.status]));
}

function startsWith(line: string, needle: string): boolean {
  return (
    line.startsWith(`${needle}:`) ||
    (line.startsWith('[') && line.replace(/\s+$/, '').endsWith(']') && line.includes(`"${needle}"`))
  );
}

function lineOf(text: string, message: string): number {
  const lines = splitlines(text).map((line, i) => [i + 1, line] as const);
  const key = message.split(' ', 1)[0];
  const start = KEYS.includes(key) ? lines.find(([, line]) => line.startsWith(`${key}:`))?.[0] : undefined;
  const named = message.replace(LIST, '');
  const needles = [
    ...(findall(named, QUOTED) as string[]),
    ...(findall(named, NAMED_REF) as string[]),
    ...(findall(named, NO_RULE) as string[]),
  ];
  const tries: [readonly (readonly [number, string])[], (l: string, n: string) => boolean][] = [
    [lines, startsWith],
    [start ? lines.slice(start - 1) : [], (l, n) => l.includes(n)],
    [lines, (l, n) => l.includes(n)],
  ];
  for (const needle of needles) {
    for (const [group, hit] of tries) {
      const found = group.find(([, line]) => hit(line, needle));
      if (found) return found[0];
    }
  }
  return start ?? 1;
}

function withLine(files: Files, error: string): string {
  const [rel, message] = splitPath(error);
  const path = plainPath(rel);
  return message && files.isFile(path) ? `${rel}:${lineOf(files.textIgnore(path) ?? '', message)}: ${message}` : error;
}

function bodyLine(files: Files, spec: Spec): number {
  const text = files.textIgnore(spec.path) ?? '';
  return countBefore(text, '\n', text.length - spec.body.length);
}

function steFindings(project: Project, specs: readonly Spec[]): Errors {
  return (project.config.ste ? specs : []).flatMap((s) =>
    findings(s.body).map((f) => `${where(s)}:${bodyLine(project.files, s) + f.line}: warning: ${f.message}`),
  );
}

function testFindings(project: Project, specs: readonly Spec[]): Errors {
  const files = project.files;
  return specs
    .flatMap((s) =>
      (s.entries('tests') ?? [])
        .filter((entry) => testFile(files, entry) && !hasFunction(files, entry.split(':')[0], entry.split(':')[1]))
        .map((entry) => `${where(s)}: tests entry ${repr(entry)} names no test function (000400)`),
    )
    .map((e) => withLine(files, e).replace(': tests entry', ': warning: tests entry'));
}

const CITED = / ?\(([0-9]{6})\)/g;

/** Write each rule in parentheses in the form that the project can read (kit rule 000403). */
function cite(text: string, repo: string, copied: ReadonlySet<string>): string {
  if (repo === KIT_REPO) return text;
  return text.replace(CITED, (whole: string, number: string) => {
    const space = whole.startsWith(' ') ? ' ' : '';
    const rule = number === '000093' ? '000025' : number;
    return copied.has(rule) ? `${space}(${KIT_REPO}:${rule})` : '';
  });
}

/** One error line as `spezi check --json` writes it. */
export function toFinding(line: string): Finding {
  const m = ERROR.exec(line);
  return {
    file: m?.[1] ? plainPath(m[1]) : null,
    line: m?.[2] ? Number(m[2]) : null,
    message: m ? m[3] : line,
    rule: m?.[4] ?? null,
  };
}

/** The error lines and the warning lines of the check, as `spezi check` prints them. */
export function runLines(files: Files, git: GitView): { specs: number; upstream: number; errors: string[]; warnings: string[] } {
  let project: Project;
  try {
    project = Project.open(files);
  } catch (error) {
    if (error instanceof ConfigError) return { specs: 0, upstream: 0, errors: [error.message], warnings: [] };
    throw error;
  }
  const [specs, layout] = project.load();
  const copied = project.loadUpstream();
  const foreign = foreignStatus(specs, copied);
  const ctx: Context = { project, local: new Map(specs.map((s) => [s.number, s])), foreign, git };
  const text = index(project, specs, foreign, copied);
  const upstream = copied.filter((s) => foreign.get(s.short) === 'approved');
  const agentsOn = on(project.config, 'agents');
  const agentsText = files.isFile(AGENTS) ? files.text(AGENTS) : undefined;
  const broken = agentsOn ? markerError(agentsText) : null;
  const agents = agentsOn && broken === null ? merge(agentsText, block(specs, upstream)) : null;
  const raw = new Map(copied.map((s) => [s.short, s.status]));
  const warnings = [
    ...testFindings(project, specs),
    ...bareFindings(ctx, specs),
    ...steFindings(project, specs),
    ...breakFindings(project, specs),
    ...unknownRefs(ctx, specs),
  ];
  const kit = new Set(copied.filter((s) => s.repo === KIT_REPO).map((s) => s.number));
  const readable = (e: string) => cite(e, project.config.repo, kit);
  const indexNow = files.isFile(project.indexPath) ? files.text(project.indexPath) : undefined;
  const errors = [
    ...layout,
    ...project.copyErrors(),
    ...upstreamErrors(project),
    ...lockErrors(project),
    ...(broken === null ? [] : [broken]),
    ...checkReplaces(ctx, specs, raw),
    ...numberErrors(specs),
    ...specs.flatMap((s) => [...checkMeta(ctx, s), ...checkBody(ctx, s)]),
    ...baseErrors(project, specs, git),
    ...schemaErrors(project, specs),
    ...errorIf(indexNow !== text, 'specs/README.md: the index is not current; run spezi install (000007)'),
    ...errorIf(
      agents !== null && agentsText !== agents,
      `${AGENTS}: the rules for agents are not current; run spezi install (000079)`,
    ),
    ...codeRefs(ctx),
    ...markdownRefs(ctx, specs),
    ...ownRefs(ctx),
  ];
  return {
    specs: specs.length,
    upstream: copied.length,
    errors: errors.map((e) => readable(withLine(files, e))),
    warnings: warnings.map(readable),
  };
}

/** The result of `spezi check --json` without `changed`. */
export function runCheck(files: Files, git: GitView): Report {
  const lines = runLines(files, git);
  return {
    specs: lines.specs,
    upstream: lines.upstream,
    errors: lines.errors.map(toFinding),
    warnings: lines.warnings.map((w) => toFinding(w.replace(': warning: ', ': '))),
  };
}

/** The rules as `spezi list --json` writes them: the rules of the project, then of the copies. */
export function listRules(files: Files): Listed[] {
  const project = Project.open(files);
  return project.allSpecs().map((s) => ({
    kind: s.prefix,
    id: s.short,
    status: s.status,
    title: s.title,
    path: s.path,
  }));
}

/** The refs of the `@<ref>:<number>` references of the project, for the GitView. */
export function neededRefs(files: Files): string[] {
  let project: Project;
  try {
    project = Project.open(files);
  } catch {
    return [];
  }
  const [specs] = project.load();
  const texts = [
    ...specs.map((s) => files.textIgnore(s.path) ?? ''),
    ...markdownFiles(files).map((p) => files.textIgnore(p) ?? ''),
    ...codeFiles(project).map((p) => files.textIgnore(p) ?? ''),
  ];
  return unique(
    texts.flatMap((t) =>
      items(t)
        .filter((i) => fullmatch(ITEM, i.text) !== null && i.text.includes('@'))
        .map((i) => withoutRef(i.text)[1] ?? '')
        .filter((r) => r !== ''),
    ),
  );
}

export { hidden, shownPath };
