import { TestBed } from '@angular/core/testing';
import { Router, UrlSerializer, provideRouter } from '@angular/router';
import { explorerConfig } from './config';
import { PlaceUrlSerializer, routes } from './routes';
import { CURRENT, LOGIN, PERSON } from './shell-state';

describe('config', () => {
  afterEach(() => {
    CURRENT.set(null);
    LOGIN.set(false);
    PERSON.set(null);
  });

  it('railPaths: each entry leads to its page and the rail marks only the open page (spec 000106)', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), { provide: UrlSerializer, useClass: PlaceUrlSerializer }],
    });
    const router = TestBed.inject(Router);
    const nav = explorerConfig().nav;
    const paths = () => Object.fromEntries(nav().map((n) => [n.key, n.path]));
    expect(nav().map((n) => n.key)).toEqual(['specs', 'references', 'issues', 'structures']);
    expect(Object.values(paths()).every((p) => p !== '/')).toBe(true);
    CURRENT.set({ host: 'github.com', owner: 'o', repo: 'r', ref: 'abc', page: 'specs', id: '000001', item: null });
    expect(router.serializeUrl(router.createUrlTree([paths()['issues']]))).toBe('/github.com/o/r@abc/issues');
    expect(router.serializeUrl(router.createUrlTree([paths()['specs']]))).toBe('/github.com/o/r@abc');
    const open = router.parseUrl('/github.com/o/r@abc:000001');
    const marked = nav().filter((n) => open.toString().startsWith(router.createUrlTree([n.path]).toString()));
    expect(marked.map((n) => n.key)).toEqual(['specs']);
  });

  it('logIn: without a login the foot of the rail shows Log in (spec 000106)', () => {
    const nav = explorerConfig().nav;
    LOGIN.set(true);
    expect(nav().find((n) => n.key === 'login')).toMatchObject({ place: 'end', label: 'Log in' });
    PERSON.set({ name: 'u', principalId: null });
    expect(nav().find((n) => n.key === 'login')).toBeUndefined();
  });
});
