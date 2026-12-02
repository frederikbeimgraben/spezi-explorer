import { TestBed } from '@angular/core/testing';
import { AUTO_LOGIN_KEY, AuthService } from './auth.service';
import { TOKEN_KEY, TokenStore } from './login';
import { SourceService } from './source.service';
import { demoSnapshot } from '../../testing/demo';
import { reply } from './testing';

beforeEach(() => {
  sessionStorage.clear();
  TestBed.resetTestingModule();
});

describe('AuthService', () => {
  it('has no login without the client ID in the page', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.clientId).toBeNull();
    expect(auth.token()).toBeNull();
  });

  it('reads the token from sessionStorage and deletes it on Log out', () => {
    new TokenStore(sessionStorage, Date.now).set('tok', 60);
    const auth = TestBed.inject(AuthService);
    expect(auth.currentToken()).toBe('tok');
    auth.logout();
    expect(auth.token()).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('gives no target when the URL is no redirect of GitHub', async () => {
    expect(await TestBed.inject(AuthService).completeRedirect()).toBeNull();
  });

  it('autoLogin: a source starts the login only one time in 5 minutes, so the login cannot loop (spec 000109)', async () => {
    const meta = document.createElement('meta');
    meta.name = 'github-client-id';
    meta.content = 'cid';
    document.head.append(meta);
    new TokenStore(sessionStorage, Date.now).set('bad', 60);
    const auth = TestBed.inject(AuthService);
    const login = jest.spyOn(auth, 'login').mockResolvedValue();
    await auth.autoLogin();
    await auth.autoLogin();
    expect(login).toHaveBeenCalledTimes(1);
    expect(auth.token()).toBeNull();
    sessionStorage.setItem(AUTO_LOGIN_KEY, String(Date.now() - 6 * 60 * 1000));
    await auth.autoLogin();
    expect(login).toHaveBeenCalledTimes(2);
    meta.remove();
  });

  it('has no user without a login', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.loadUser();
    expect(auth.user()).toBeNull();
  });
});

describe('SourceService', () => {
  it('shows Host not supported without a request', async () => {
    const source = TestBed.inject(SourceService);
    const result = await source.open({ host: 'example.org', owner: 'o', repo: 'r', ref: 'main' });
    expect(result).toEqual({ state: 'host-not-supported' });
    expect(source.result()).toEqual(result);
    source.forget();
  });

  it('tells whether a spec exists at a commit for the button Current version', async () => {
    const source = TestBed.inject(SourceService);
    const auth = TestBed.inject(AuthService);
    const sha = 'a'.repeat(40);
    const urls: string[] = [];
    const fetchSpy = jest.spyOn(auth, 'fetchFn').mockImplementation((url) => {
      urls.push(url);
      return Promise.resolve(
        reply({ truncated: false, tree: [{ path: 'specs/requirements/functional/a/b/000007_x.md', type: 'blob', size: 1 }] }),
      );
    });
    const id = { host: 'github.com', owner: 'o', repo: 'r' } as const;
    expect(await source.specExists(id, sha, '000007')).toBe(true);
    expect(await source.specExists(id, sha, '000008')).toBe(false);
    expect(urls).toEqual([`https://api.github.com/repos/o/r/git/trees/${sha}?recursive=1`]);
    fetchSpy.mockRestore();
  });

  it('headRefresh: a new commit of the default branch becomes the head, and the shown commit stays (spec 000007, 000120)', async () => {
    const source = TestBed.inject(SourceService);
    const auth = TestBed.inject(AuthService);
    const old = 'a'.repeat(40);
    const pushed = 'b'.repeat(40);
    const fetchSpy = jest.spyOn(auth, 'fetchFn').mockImplementation((url) =>
      Promise.resolve(
        url.endsWith('/commits/main') ? reply(pushed) : reply({ default_branch: 'main', private: false }),
      ),
    );
    const snapshot = { ...demoSnapshot(), head: { branch: 'main', commit: old } };
    source.result.set({ state: 'ok', snapshot });
    jest.useFakeTimers();
    const stop = source.startRefresh(1000);
    jest.advanceTimersByTime(1000);
    jest.useRealTimers();
    stop();
    await source.refreshHead();
    const after = source.result();
    expect(after?.state === 'ok' ? [after.snapshot.commit, after.snapshot.head.commit] : null).toEqual([
      snapshot.commit,
      pushed,
    ]);
    fetchSpy.mockRestore();
    source.forget();
  });

  it('offers no repositories in the picker without a login', async () => {
    expect(await TestBed.inject(SourceService).pickerRepos()).toEqual([]);
  });
});
