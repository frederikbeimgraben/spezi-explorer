import type { RepoId } from './source/forge';
import { parsePlace, placeUrl } from './place';

/** The key of the last repository in the storage of the browser (spec 000008). */
export const LAST_KEY = 'spezi-explorer.last';

/** The storage of the browser, or null where the browser blocks it. */
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Keep the repository that the user opened last. */
export function keepLast(repo: RepoId): void {
  try {
    storage()?.setItem(LAST_KEY, `${repo.host}/${repo.owner}/${repo.repo}`);
  } catch {
    /* A blocked storage only loses the convenience. */
  }
}

/**
 * The URL of the page `Specs` of the last repository at the newest commit of its default
 * branch, or null without a kept repository (spec 000008).
 */
export function lastUrl(): string | null {
  let kept: string | null = null;
  try {
    kept = storage()?.getItem(LAST_KEY) ?? null;
  } catch {
    kept = null;
  }
  const place = kept ? parsePlace(`/${kept}`) : null;
  return place ? placeUrl({ ...place, ref: null, page: 'specs', id: null, item: null }) : null;
}
