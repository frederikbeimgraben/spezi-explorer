/**
 * Fakes for the unit tests of the forge layer: a `fetch` with fixed answers and an in-memory
 * forge. The test environment (jsdom) has no `Response`, so the fake answer has only the parts
 * that the forge layer reads.
 */
import { webcrypto } from 'node:crypto';
import { ForgeError, type Fetch, type ForgeClient, type RepoId, type RepoInfo, type TreeFile } from './forge';

/** The Web Crypto of Node, as the type of the browser. */
export const nodeCrypto = webcrypto as unknown as Crypto;

/**
 * The UTF-8 bytes of a text. The copy makes the array of the test realm, so that
 * `instanceof Uint8Array` holds in jsdom.
 */
export function utf8(text: string): Uint8Array {
  return new Uint8Array(new TextEncoder().encode(text));
}

/** A fake answer of a server. */
export function reply(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  const data =
    body instanceof Uint8Array
      ? body
      : utf8(typeof body === 'string' ? body : JSON.stringify(body));
  const lower = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  const fake = {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => lower.get(name.toLowerCase()) ?? null },
    json: () => Promise.resolve(JSON.parse(new TextDecoder().decode(data)) as unknown),
    text: () => Promise.resolve(new TextDecoder().decode(data)),
    arrayBuffer: () =>
      Promise.resolve(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)),
  };
  return fake as unknown as Response;
}

/** One request that the fake `fetch` got. */
export interface Call {
  readonly url: string;
  readonly init: RequestInit | undefined;
}

/** The headers of a request as a plain record. */
export function headersOf(call: Call): Record<string, string> {
  return (call.init?.headers ?? {}) as Record<string, string>;
}

/**
 * A fake `fetch`. A route is a URL or a URL prefix that ends with `*`; a URL without a route
 * gives 404. An `Error` as the answer is a network error.
 */
export function fakeFetch(
  routes: Record<string, Response | Error | (() => Response | Error)>,
): { fetch: Fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetchFn: Fetch = (url, init) => {
    calls.push({ url, init });
    const key =
      url in routes
        ? url
        : Object.keys(routes).find((k) => k.endsWith('*') && url.startsWith(k.slice(0, -1)));
    const route = key === undefined ? reply({ message: 'Not Found' }, 404) : routes[key];
    const answer = typeof route === 'function' ? route() : route;
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  };
  return { fetch: fetchFn, calls };
}

/** An in-memory forge with call counters. */
export class FakeClient implements ForgeClient {
  readonly calls = { info: 0, resolve: [] as string[], tree: [] as string[], file: [] as string[] };
  /** The trees by commit. A missing tree gives `not-found`; `too-large` gives that error. */
  readonly trees = new Map<string, TreeFile[] | 'too-large'>();
  /** The file contents by `commit:path`. */
  readonly contents = new Map<string, string | Uint8Array>();

  constructor(
    readonly id: RepoId,
    readonly refs: Map<string, string>,
    private readonly repoInfo: RepoInfo = { defaultBranch: 'main', private: false },
  ) {}

  /** Add a commit with its files. The size of each tree entry is the real size. */
  addCommit(commit: string, files: Record<string, string | Uint8Array>, sizes = true): void {
    this.trees.set(
      commit,
      Object.entries(files).map(([path, content]) => ({
        path,
        size: sizes ? (typeof content === 'string' ? utf8(content).length : content.length) : null,
      })),
    );
    for (const [path, content] of Object.entries(files)) this.contents.set(`${commit}:${path}`, content);
  }

  info(): Promise<RepoInfo> {
    this.calls.info += 1;
    return Promise.resolve(this.repoInfo);
  }

  resolve(ref: string): Promise<string> {
    this.calls.resolve.push(ref);
    const sha = this.refs.get(ref);
    return sha ? Promise.resolve(sha) : Promise.reject(new ForgeError('not-found', 404));
  }

  /** The merge bases by `a...b`. A missing pair gives null; with `noMergeBase`, undefined. */
  readonly bases = new Map<string, string>();
  noMergeBase = false;

  mergeBase(a: string, b: string): Promise<string | null | undefined> {
    return Promise.resolve(this.noMergeBase ? undefined : (this.bases.get(`${a}...${b}`) ?? null));
  }

  branches(): Promise<string[]> {
    return Promise.resolve([...this.refs.keys()]);
  }

  tags(): Promise<string[]> {
    return Promise.resolve([]);
  }

  tree(commit: string): Promise<TreeFile[]> {
    this.calls.tree.push(commit);
    const tree = this.trees.get(commit);
    if (tree === 'too-large') return Promise.reject(new ForgeError('too-large'));
    return tree ? Promise.resolve(tree) : Promise.reject(new ForgeError('not-found', 404));
  }

  file(commit: string, path: string): Promise<Uint8Array> {
    this.calls.file.push(path);
    const content = this.contents.get(`${commit}:${path}`);
    if (content === undefined) return Promise.reject(new ForgeError('not-found', 404));
    return Promise.resolve(typeof content === 'string' ? utf8(content) : content);
  }
}
