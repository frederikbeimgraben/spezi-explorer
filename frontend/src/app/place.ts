/**
 * The place of the explorer in the URL: the source, the page and the open object
 * (spec 000009), and the field of the start page (spec 000008).
 */
import { knownHost, type Host, type RepoId } from './source/forge';

/** A page of the explorer. */
export type Page = 'specs' | 'references' | 'issues' | 'structures';

/** The pages, in the order of the rail (spec 000106). */
export const PAGES: readonly Page[] = ['specs', 'references', 'issues', 'structures'];

/** One place of the explorer: a repository, a ref, a page and an open object. */
export interface Place extends RepoId {
  /** A branch, a tag or a commit SHA, or null for the default branch. */
  readonly ref: string | null;
  readonly page: Page;
  /** A spec number of the source, or the long ID of an upstream rule. */
  readonly id: string | null;
  /** A structure element, or `<file>/<line>` of a reference. */
  readonly item: string | null;
}

const ID = /^((?:[^:/][^:]*:)?[0-9]{6})(?:\/(.+))?$/;

function isPage(text: string): text is Page {
  return (PAGES as readonly string[]).includes(text);
}

function decode(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

function plainPath(url: string): string {
  const cut = url.search(/[?#]/);
  return (cut < 0 ? url : url.slice(0, cut)).replace(/^\/+/, '').replace(/\/+$/, '');
}

interface Head {
  readonly host: Host;
  readonly owner: string;
  readonly repo: string;
  readonly ref: string | null;
  readonly page: Page;
}

function head(text: string): Head | null {
  const parts = text.split('/');
  const host = knownHost(parts[0] ?? '');
  const at = parts.findIndex((p) => p.includes('@'));
  const last = at < 0 ? parts.length - 1 : at;
  const rest = at < 0 ? [] : parts.slice(at + 1);
  const [repoPart = '', refPart = null] =
    at < 0 ? [parts[last]] : [parts[at].slice(0, parts[at].indexOf('@')), parts[at].slice(parts[at].indexOf('@') + 1)];
  const owner = parts.slice(1, last);
  const ref = refPart === null ? null : decode(refPart);
  const page = rest.length === 0 ? 'specs' : rest.length === 1 && isPage(rest[0]) ? rest[0] : null;
  const valid =
    host !== null &&
    owner.length > 0 &&
    owner.every((p) => p !== '') &&
    repoPart !== '' &&
    (refPart === null || (ref !== null && ref !== '')) &&
    page !== null;
  return valid ? { host, owner: owner.join('/'), repo: repoPart, ref, page: page as Page } : null;
}

/** The place of a URL path, or null when the path is not a place (spec 000009). */
export function parsePlace(url: string): Place | null {
  const text = plainPath(url);
  const colon = text.indexOf(':');
  const top = head(colon < 0 ? text : text.slice(0, colon));
  if (top === null) return null;
  if (colon < 0) return { ...top, id: null, item: null };
  const tail = ID.exec(text.slice(colon + 1));
  const item = tail?.[2] === undefined ? null : decode(tail[2]);
  return tail === null || (tail[2] !== undefined && item === null)
    ? null
    : { ...top, id: tail[1], item };
}

function itemPart(page: Page, item: string): string {
  return page === 'references'
    ? item.split('/').map(encodeURIComponent).join('/')
    : encodeURIComponent(item);
}

/** The URL path of a place (spec 000009). The page `specs` is the default, so the path leaves it out. */
export function placeUrl(place: Place): string {
  const ref = place.ref === null ? '' : `@${encodeURIComponent(place.ref)}`;
  const page = place.ref !== null && place.page !== 'specs' ? `/${place.page}` : '';
  const id = place.id === null ? '' : `:${place.id}`;
  const item = place.id !== null && place.item !== null ? `/${itemPart(place.page, place.item)}` : '';
  return `/${place.host}/${place.owner}/${place.repo}${ref}${page}${id}${item}`;
}

const FORGE_PAGES = new Set(['-', 'tree', 'blob', 'src', 'commit', 'commits']);

/** The parts of a forge URL up to the repository: GitHub `/tree/`, GitLab `/-/`, Codeberg `/src/`. */
function repoParts(parts: readonly string[]): readonly string[] {
  const cut = parts.findIndex((p, i) => i >= 3 && FORGE_PAGES.has(p));
  return cut < 0 ? parts : parts.slice(0, cut);
}

/**
 * The repository of the field of the start page: `<owner>/<repo>` for `github.com`, the path of
 * the URL form without the first `/`, or the URL of the repository on its forge (spec 000008).
 */
export function placeFromInput(input: string): Place | null {
  const trimmed = input.trim();
  const isUrl = /^https?:\/\//i.test(trimmed);
  const parts = plainPath(trimmed.replace(/^https?:\/\//i, '')).split('/');
  const full = isUrl ? repoParts(parts).join('/').replace(/\.git$/, '') : parts.join('/');
  const short = !isUrl && parts.length === 2 && !parts.some((p) => /[@:]/.test(p));
  return parsePlace(short ? `github.com/${full}` : full);
}

/** The first segment of the inner route of a place. */
export const PLACE = 'x';
/** The ref segment of the inner route without `@<ref>`: git does not allow `~` in a ref. */
export const NO_REF = '~';

/**
 * The inner route of a place: `x/<host>/<owner>/<repo>/<ref>/<page>[/<id>[/<item>]]`, one
 * segment each. The owner, the ID and the item keep their `/` inside one segment.
 */
export function placeSegments(place: Place): string[] {
  const head = [PLACE, place.host, place.owner, place.repo, place.ref ?? NO_REF, place.page];
  const id = place.id === null ? [] : [place.id];
  const item = place.id !== null && place.item !== null ? [place.item] : [];
  return [...head, ...id, ...item];
}

/** The place of the segments of an inner route, or null. */
export function segmentsPlace(paths: readonly string[]): Place | null {
  const [first, host, owner, repo, ref, page, id, item] = paths;
  const valid =
    first === PLACE && paths.length >= 6 && paths.length <= 8 && (PAGES as readonly string[]).includes(page ?? '');
  return valid
    ? (parsePlace(
        placeUrl({
          host: host as Place['host'],
          owner: owner as string,
          repo: repo as string,
          ref: ref === NO_REF ? null : (ref as string),
          page: page as Page,
          id: id ?? null,
          item: item ?? null,
        }),
      ) ?? null)
    : null;
}

/** The router commands of a place. */
export function placeLink(place: Place): string[] {
  return ['/', ...placeSegments(place)];
}
