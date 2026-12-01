/**
 * The login with the GitHub App: the authorize URL with `state` and PKCE, the token exchange
 * through `POST /api/token`, and the token store in `sessionStorage`
 * (spec 000109, 000111, 000112, 000113, 000114).
 */
import { GITHUB_API } from './github';
import type { Fetch } from './forge';

export const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
export const TOKEN_ENDPOINT = '/api/token';

/** The keys in `sessionStorage`. */
export const TOKEN_KEY = 'spezi-explorer.token';
export const PENDING_KEY = 'spezi-explorer.login';

/** The life of a token when the answer has no `expires_in`, in seconds (spec 000112). */
export const DEFAULT_LIFE_SECONDS = 8 * 60 * 60;

/** A failed login. */
export class LoginError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LoginError';
  }
}

/** The data that the app keeps during the round trip to GitHub. */
interface Pending {
  readonly state: string;
  readonly verifier: string;
  readonly target: string;
}

/** The stored token. */
interface Stored {
  readonly token: string;
  /** The end of its life, in milliseconds since 1970. */
  readonly expires: number;
}

/** The logged-in user, for the foot of the rail. */
export interface User {
  readonly login: string;
  readonly avatarUrl: string;
}

/** What the login needs from the browser, so that tests can give fakes. */
export interface LoginDeps {
  /** `sessionStorage`. The app never writes the token to a different store (spec 000113). */
  readonly storage: Storage;
  readonly crypto: Crypto;
  readonly fetchFn: Fetch;
  /** The time in milliseconds since 1970. */
  readonly now: () => number;
  /** The origin of the app, for example `https://explorer.example`. */
  readonly origin: string;
}

/** The client ID of the GitHub App from the meta tag, or null without a login. */
export function clientId(doc: Document): string | null {
  const content = doc.querySelector('meta[name="github-client-id"]')?.getAttribute('content');
  return content ? content : null;
}

/**
 * The slug of the GitHub App from the page, or null without it (spec 000125). The server
 * writes only a slug of letters, digits and `-`.
 */
export function appSlug(doc: Document): string | null {
  const content = doc.querySelector('meta[name="github-app-slug"]')?.getAttribute('content') ?? '';
  return /^[a-z0-9][a-z0-9-]*$/.test(content) ? content : null;
}

/** Bytes as base64url without padding. */
export function base64Url(data: Uint8Array): string {
  let text = '';
  for (const b of data) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A random text of 43 characters (32 bytes). */
export function randomText(crypto: Crypto): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** The PKCE challenge of a verifier with the method S256 (spec 000114). */
export async function challenge(crypto: Crypto, verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/** The redirect URI: the root of the app. */
export function redirectUri(origin: string): string {
  return `${origin}/`;
}

/** The token store. It uses only `sessionStorage` (spec 000113). */
export class TokenStore {
  constructor(
    private readonly storage: Storage,
    private readonly now: () => number,
  ) {}

  /** The token, or null without a login. An expired token is deleted (spec 000112). */
  get(): string | null {
    const stored = this.read();
    if (stored === null) return null;
    if (this.now() >= stored.expires) {
      this.clear();
      return null;
    }
    return stored.token;
  }

  /** True when a token was there and its life ended. */
  expired(): boolean {
    const stored = this.read();
    return stored !== null && this.now() >= stored.expires;
  }

  /**
   * Keep a token.
   *
   * @param expiresIn The life of the token in seconds, from the token answer.
   */
  set(token: string, expiresIn: number | undefined): void {
    const life = expiresIn !== undefined && expiresIn > 0 ? expiresIn : DEFAULT_LIFE_SECONDS;
    const stored: Stored = { token, expires: this.now() + life * 1000 };
    this.storage.setItem(TOKEN_KEY, JSON.stringify(stored));
  }

  /** Delete the token: `Log out` (spec 000113). */
  clear(): void {
    this.storage.removeItem(TOKEN_KEY);
  }

  private read(): Stored | null {
    const raw = this.storage.getItem(TOKEN_KEY);
    if (raw === null) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<Stored>;
      if (typeof parsed.token === 'string' && typeof parsed.expires === 'number') {
        return { token: parsed.token, expires: parsed.expires };
      }
    } catch {
      // A broken entry counts as no login.
    }
    this.clear();
    return null;
  }
}

/**
 * Start the login: keep `state`, the verifier and the target URL in `sessionStorage` and give
 * the authorize URL of GitHub with `state` and PKCE S256 (spec 000109, 000114).
 *
 * @param target The URL that the app opens after the login.
 * @returns The URL that the browser must open.
 */
export async function startLogin(id: string, target: string, deps: LoginDeps): Promise<string> {
  const state = randomText(deps.crypto);
  const verifier = randomText(deps.crypto);
  const pending: Pending = { state, verifier, target };
  deps.storage.setItem(PENDING_KEY, JSON.stringify(pending));
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(deps.origin),
    state,
    code_challenge: await challenge(deps.crypto, verifier),
    code_challenge_method: 'S256',
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

/** True when the URL is the redirect of GitHub after the login. */
export function isRedirect(query: URLSearchParams): boolean {
  return query.has('state') && (query.has('code') || query.has('error'));
}

/**
 * Finish the login after the redirect: check `state`, send the code and the verifier to
 * `POST /api/token`, and keep the token (spec 000112, 000113, 000114).
 *
 * @param query The query of the redirect URL.
 * @returns The target URL that the user asked for (spec 000109).
 * @throws LoginError When the state does not agree, GitHub refused, or the exchange failed.
 */
export async function finishLogin(query: URLSearchParams, deps: LoginDeps): Promise<string> {
  const raw = deps.storage.getItem(PENDING_KEY);
  deps.storage.removeItem(PENDING_KEY);
  if (raw === null) throw new LoginError('no login is in progress');
  const pending = JSON.parse(raw) as Pending;
  if (query.get('state') !== pending.state) throw new LoginError('the state does not agree');
  const code = query.get('code');
  if (!code) throw new LoginError(query.get('error') ?? 'GitHub sent no code');
  let response: Response;
  try {
    response = await deps.fetchFn(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        code,
        verifier: pending.verifier,
        redirect_uri: redirectUri(deps.origin),
      }),
    });
  } catch {
    throw new LoginError('the server cannot be reached');
  }
  if (!response.ok) throw new LoginError(`the token exchange failed (${response.status})`);
  const answer = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof answer.access_token !== 'string' || !answer.access_token) {
    throw new LoginError('the answer has no token');
  }
  const expiresIn = typeof answer.expires_in === 'number' ? answer.expires_in : undefined;
  new TokenStore(deps.storage, deps.now).set(answer.access_token, expiresIn);
  return pending.target;
}

/** The logged-in user: login name and avatar. */
export async function fetchUser(fetchFn: Fetch, token: string): Promise<User> {
  const response = await fetchFn(`${GITHUB_API}/user`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    credentials: 'omit',
  });
  if (!response.ok) throw new LoginError(`GitHub answered ${response.status}`);
  const user = (await response.json()) as { login: string; avatar_url: string };
  return { login: user.login, avatarUrl: user.avatar_url };
}
