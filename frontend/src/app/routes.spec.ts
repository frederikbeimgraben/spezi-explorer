import { TestBed } from '@angular/core/testing';
import { Router, UrlSerializer, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideUiKit } from '@stupa-makers/ui-kit';
import { parsePlace, placeLink } from './place';
import { PlaceUrlSerializer, routes } from './routes';
import { ExplorerComponent } from './explorer.component';
import { LAST_KEY } from './last-repo';

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideUiKit(),
        { provide: UrlSerializer, useClass: PlaceUrlSerializer },
      ],
    });
  });

  it('urlForm: the URL holds source, page, ID and item, and encodes a slash in the ref (spec 000009)', () => {
    const router = TestBed.inject(Router);
    const urls = [
      '/github.com/frederikbeimgraben/spezi@v0.1.0:000017',
      '/github.com/frederikbeimgraben/spezi-explorer@abc:github.com/frederikbeimgraben/spezi:000017',
      '/github.com/frederikbeimgraben/spezi-explorer@abc/structures:000098/Spec.status',
      '/gitlab.com/group/subgroup/repo@abc/issues',
      '/github.com/o/r@claude%2Fx/structures:000098/a%2Fb',
      '/github.com/o/r',
    ];
    for (const url of urls) expect(router.serializeUrl(router.parseUrl(url))).toBe(url);
    const place = parsePlace('/github.com/o/r@claude%2Fx/structures:000098/a%2Fb')!;
    expect(router.serializeUrl(router.createUrlTree(placeLink(place)))).toBe(
      '/github.com/o/r@claude%2Fx/structures:000098/a%2Fb',
    );
    expect(router.serializeUrl(router.parseUrl('/'))).toBe('/');
  });

  it('railLink: a text path of the URL form opens its page, and any other path `/` (spec 000009, 000008)', async () => {
    const router = TestBed.inject(Router);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    await router.navigateByUrl(router.createUrlTree(['/github.com/o/r@abc/issues']));
    expect(router.url).toBe('/github.com/o/r@abc/issues');
    await router.navigateByUrl(router.createUrlTree(['/github.com/o/r@abc']));
    expect(router.url).toBe('/github.com/o/r@abc');
    await router.navigateByUrl(router.createUrlTree(['/no/place']));
    expect(router.url).toBe('/');
  });

  it('defaultSource: without a kept repository, `/` shows the empty page Specs with the hint and sends no request (spec 000008)', async () => {
    localStorage.removeItem(LAST_KEY);
    const fetch = jest.fn();
    Object.defineProperty(window, 'fetch', { configurable: true, value: fetch });
    const harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl('/', ExplorerComponent);
    expect(page).toBeInstanceOf(ExplorerComponent);
    expect(harness.routeNativeElement?.textContent).toContain('Choose a repository with the search');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('lastRepository: `/` opens the page Specs of the kept repository at its default branch (spec 000008)', async () => {
    localStorage.setItem(LAST_KEY, 'github.com/o/r');
    Object.defineProperty(window, 'fetch', { configurable: true, value: () => new Promise(() => undefined) });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/github.com/o/r');
    localStorage.removeItem(LAST_KEY);
  });
});
