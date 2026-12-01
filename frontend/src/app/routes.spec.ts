import { TestBed } from '@angular/core/testing';
import { Router, UrlSerializer, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideUiKit } from '@stupa-makers/ui-kit';
import { parsePlace, placeLink } from './place';
import { PlaceUrlSerializer, routes } from './routes';
import { StartComponent } from './start.component';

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
      '/github.com/frederikbeimgraben/spezi-explorer@abc/references:000005/backend/app/github.py/42',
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

  it('railLink: a text path of the URL form opens its page, and any other path the start page (spec 000009, 000008)', async () => {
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

  it('defaultSource: a URL without a source opens the start page without a request (spec 000008)', async () => {
    const fetch = jest.fn();
    Object.defineProperty(window, 'fetch', { configurable: true, value: fetch });
    const harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl('/', StartComponent);
    expect(page).toBeInstanceOf(StartComponent);
    expect(harness.routeNativeElement?.querySelector('input')).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });
});
