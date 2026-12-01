/** The transitive upstreams (kit rule 000092). A port of `transitive.py` of the kit. */
import { readLock, type Locked } from './lock';
import { KIT_REPO, Project } from './project';
import { compare, sorted } from './py';

/** The copy of one transitive upstream that the direct upstreams ask for. */
export interface Wanted {
  readonly commit: string;
  readonly include: readonly string[];
  readonly via: readonly string[];
}

type Claim = readonly [string, string, Locked | null];

function claims(project: Project): Claim[] {
  const config = project.config;
  return [...config.transitive.entries()]
    .sort((a, b) => compare(a[0], b[0]))
    .filter(([direct]) => config.upstream.has(direct))
    .flatMap(([direct, names]) => {
      const lock = readLock(project.files, `${project.upstreamDir}/${direct}`);
      return sorted(new Set(names))
        .filter((name) => name !== config.repo && !config.upstream.has(name))
        .map((name): Claim => [name, direct, lock.get(name) ?? null]);
    });
}

/** Each transitive upstream that two direct upstreams name with different commits. */
export function conflicts(project: Project): Map<string, string[]> {
  const found = claims(project);
  const out = new Map<string, string[]>();
  for (const name of sorted(new Set(found.map(([n]) => n)))) {
    const entries = found.filter(([n, , e]) => n === name && e !== null);
    if (new Set(entries.map(([, , e]) => e?.commit)).size > 1) {
      out.set(name, sorted(entries.map(([, d]) => d)));
    }
  }
  return out;
}

/** Each repository of a list `transitive` that the copied `spezi.lock` does not name. */
export function missing(project: Project): [string, string][] {
  return claims(project)
    .filter(([, , e]) => e === null)
    .map(([n, d]) => [n, d]);
}

/** The union of folder lists. An empty list is all rules. */
export function union(includes: readonly (readonly string[])[]): string[] {
  const folders = new Set(includes.flat());
  return includes.some((i) => !i.length)
    ? []
    : sorted([...folders].filter((f) => ![...folders].some((g) => f.startsWith(`${g}/`))));
}

/** The copy that each transitive upstream must be, without a conflict. */
export function wanted(project: Project): Map<string, Wanted> {
  const found = claims(project);
  const bad = new Set([...conflicts(project).keys(), ...missing(project).map(([n]) => n)]);
  const out = new Map<string, Wanted>();
  for (const name of sorted(new Set(found.map(([n]) => n)))) {
    if (bad.has(name)) continue;
    const pairs = found
      .filter(([n, , e]) => n === name && e !== null)
      .map(([, d, e]) => [d, e as Locked] as const);
    if (!pairs.length) continue;
    out.set(name, {
      commit: pairs[0][1].commit,
      include: union(pairs.map(([, e]) => e.include)),
      via: sorted(pairs.map(([d]) => d)),
    });
  }
  return out;
}

/** Every repository whose copy and entry in `spezi.lock` stay. */
export function kept(project: Project): Set<string> {
  return new Set([...project.config.upstream.keys(), ...wanted(project).keys(), ...conflicts(project).keys()]);
}

export { KIT_REPO };
