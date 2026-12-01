import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { TOKEN_KEY, TokenStore } from './login';
import { SourceService } from './source.service';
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

  it('offers no repositories in the picker without a login', async () => {
    expect(await TestBed.inject(SourceService).pickerRepos()).toEqual([]);
  });
});
