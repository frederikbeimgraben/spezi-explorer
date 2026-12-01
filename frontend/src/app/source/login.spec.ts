import {
  AUTHORIZE_URL,
  DEFAULT_LIFE_SECONDS,
  LoginError,
  PENDING_KEY,
  TOKEN_ENDPOINT,
  TOKEN_KEY,
  TokenStore,
  base64Url,
  challenge,
  clientId,
  fetchUser,
  finishLogin,
  isRedirect,
  startLogin,
  type LoginDeps,
} from './login';
import { fakeFetch, headersOf, nodeCrypto, reply, type Call } from './testing';

const ORIGIN = 'https://explorer.test';
const TARGET = `${ORIGIN}/github.com/o/private/main/specs`;

function deps(fetchFn = fakeFetch({}).fetch, now = () => 1_000_000): LoginDeps {
  return { storage: sessionStorage, crypto: nodeCrypto, fetchFn, now, origin: ORIGIN };
}

/** The query of the redirect of GitHub for the state of the started login. */
function redirectFor(authorize: string, code = 'the-code'): URLSearchParams {
  const state = new URL(authorize).searchParams.get('state') ?? '';
  return new URLSearchParams({ code, state });
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe('login', () => {
  it('authorizeUrl: builds the authorize URL with client_id, redirect_uri, state and PKCE S256', async () => {
    const url = new URL(await startLogin('cid', TARGET, deps()));
    expect(`${url.origin}${url.pathname}`).toBe(AUTHORIZE_URL);
    const q = url.searchParams;
    expect(q.get('client_id')).toBe('cid');
    expect(q.get('redirect_uri')).toBe(`${ORIGIN}/`);
    expect(q.get('code_challenge_method')).toBe('S256');
    expect(q.get('state')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? '{}') as { verifier: string; target: string };
    expect(q.get('code_challenge')).toBe(await challenge(nodeCrypto, pending.verifier));
    expect(q.get('code_challenge')).not.toBe(pending.verifier);
    expect(pending.target).toBe(TARGET);
    expect(url.toString()).not.toContain(pending.verifier);
  });

  it('computes the S256 challenge of RFC 7636', async () => {
    expect(await challenge(nodeCrypto, 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
    expect(base64Url(new Uint8Array([251, 255]))).toBe('-_8');
  });

  it('stateMismatch: refuses a redirect whose state does not agree and sends no request', async () => {
    const { fetch, calls } = fakeFetch({});
    await startLogin('cid', TARGET, deps(fetch));
    const query = new URLSearchParams({ code: 'c', state: 'forged' });
    await expect(finishLogin(query, deps(fetch))).rejects.toThrow(LoginError);
    expect(calls).toHaveLength(0);
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('refuses a redirect without a login in progress', async () => {
    await expect(finishLogin(new URLSearchParams({ code: 'c', state: 's' }), deps())).rejects.toThrow(
      'no login is in progress',
    );
  });

  it('tokenRequest: sends the code and the verifier to POST /api/token', async () => {
    const { fetch, calls } = fakeFetch({ [TOKEN_ENDPOINT]: reply({ access_token: 'tok', expires_in: 28800 }) });
    const authorize = await startLogin('cid', TARGET, deps(fetch));
    const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? '{}') as { verifier: string };
    await finishLogin(redirectFor(authorize), deps(fetch));
    const call: Call = calls[0];
    expect(call.url).toBe(TOKEN_ENDPOINT);
    expect(call.init?.method).toBe('POST');
    expect(headersOf(call)['Content-Type']).toBe('application/json');
    expect(JSON.parse(String(call.init?.body))).toEqual({
      code: 'the-code',
      verifier: pending.verifier,
      redirect_uri: `${ORIGIN}/`,
    });
  });

  it('opens the target URL after the login', async () => {
    const { fetch } = fakeFetch({ [TOKEN_ENDPOINT]: reply({ access_token: 'tok', expires_in: 60 }) });
    const authorize = await startLogin('cid', TARGET, deps(fetch));
    expect(await finishLogin(redirectFor(authorize), deps(fetch))).toBe(TARGET);
    expect(sessionStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('sessionOnly: keeps the token only in sessionStorage', async () => {
    const { fetch } = fakeFetch({ [TOKEN_ENDPOINT]: reply({ access_token: 'secret-token', expires_in: 60 }) });
    const authorize = await startLogin('cid', TARGET, deps(fetch));
    const target = await finishLogin(redirectFor(authorize), deps(fetch));
    expect(new TokenStore(sessionStorage, () => 1_000_000).get()).toBe('secret-token');
    expect(localStorage.length).toBe(0);
    expect(document.cookie).toBe('');
    expect(target).not.toContain('secret-token');
  });

  it('refuses a failed token exchange', async () => {
    const failed = fakeFetch({ [TOKEN_ENDPOINT]: reply({ detail: 'no' }, 502) });
    const first = await startLogin('cid', TARGET, deps(failed.fetch));
    await expect(finishLogin(redirectFor(first), deps(failed.fetch))).rejects.toThrow('(502)');
    const empty = fakeFetch({ [TOKEN_ENDPOINT]: reply({}) });
    const second = await startLogin('cid', TARGET, deps(empty.fetch));
    await expect(finishLogin(redirectFor(second), deps(empty.fetch))).rejects.toThrow('no token');
    const down = fakeFetch({ [TOKEN_ENDPOINT]: new TypeError('offline') });
    const third = await startLogin('cid', TARGET, deps(down.fetch));
    await expect(finishLogin(redirectFor(third), deps(down.fetch))).rejects.toThrow('cannot be reached');
  });

  it('refuses a redirect with an error of GitHub', async () => {
    const authorize = await startLogin('cid', TARGET, deps());
    const state = new URL(authorize).searchParams.get('state') ?? '';
    const query = new URLSearchParams({ error: 'access_denied', state });
    expect(isRedirect(query)).toBe(true);
    await expect(finishLogin(query, deps())).rejects.toThrow('access_denied');
  });

  it('knows the redirect of GitHub', () => {
    expect(isRedirect(new URLSearchParams('code=c&state=s'))).toBe(true);
    expect(isRedirect(new URLSearchParams('code=c'))).toBe(false);
  });

  it('reads the client ID from the meta tag', () => {
    const doc = document.implementation.createHTMLDocument('x');
    expect(clientId(doc)).toBeNull();
    const meta = doc.createElement('meta');
    meta.setAttribute('name', 'github-client-id');
    meta.setAttribute('content', '');
    doc.head.appendChild(meta);
    expect(clientId(doc)).toBeNull();
    meta.setAttribute('content', 'Iv1.abc');
    expect(clientId(doc)).toBe('Iv1.abc');
  });

  it('fetches the login name and the avatar of the user', async () => {
    const { fetch, calls } = fakeFetch({
      'https://api.github.com/user': reply({ login: 'octo', avatar_url: 'https://avatars.githubusercontent.com/u/1' }),
    });
    expect(await fetchUser(fetch, 'tok')).toEqual({ login: 'octo', avatarUrl: 'https://avatars.githubusercontent.com/u/1' });
    expect(headersOf(calls[0])['Authorization']).toBe('Bearer tok');
    await expect(fetchUser(fakeFetch({}).fetch, 'tok')).rejects.toThrow(LoginError);
  });
});

describe('TokenStore', () => {
  it('tokenExpiry: deletes an expired token so that the login starts again', () => {
    let now = 0;
    const store = new TokenStore(sessionStorage, () => now);
    store.set('tok', 3600);
    now = 3_599_999;
    expect(store.get()).toBe('tok');
    now = 3_600_000;
    expect(store.expired()).toBe(true);
    expect(store.get()).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('gives a token without expires_in a life of 8 hours', () => {
    let now = 0;
    const store = new TokenStore(sessionStorage, () => now);
    store.set('tok', undefined);
    now = DEFAULT_LIFE_SECONDS * 1000 - 1;
    expect(store.get()).toBe('tok');
    now = DEFAULT_LIFE_SECONDS * 1000;
    expect(store.get()).toBeNull();
  });

  it('logOut: deletes the token on Log out', () => {
    const store = new TokenStore(sessionStorage, () => 0);
    store.set('tok', 60);
    store.clear();
    expect(store.get()).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });

  it('treats a broken entry as no login', () => {
    sessionStorage.setItem(TOKEN_KEY, '{bad');
    expect(new TokenStore(sessionStorage, () => 0).get()).toBeNull();
    sessionStorage.setItem(TOKEN_KEY, '{"token":1}');
    expect(new TokenStore(sessionStorage, () => 0).get()).toBeNull();
    expect(new TokenStore(sessionStorage, () => 0).expired()).toBe(false);
  });
});
