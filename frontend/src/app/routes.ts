import { Injectable, inject } from '@angular/core';
import {
  DefaultUrlSerializer,
  Router,
  UrlSegment,
  UrlSegmentGroup,
  UrlTree,
  type RedirectFunction,
  type Routes,
  type UrlSerializer,
} from '@angular/router';
import { FOCUS_H1, ListNoneComponent } from '@stupa-makers/ui-kit/shell';
import { ExplorerComponent } from './explorer.component';
import { translate } from './i18n';
import { GraphComponent } from './graph.component';
import { IssueDetailComponent } from './issue-detail.component';
import { IssuesComponent } from './issues.component';
import { PLACE, parsePlace, placeSegments, placeUrl, segmentsPlace } from './place';
import { lastUrl } from './last-repo';
import { LOG_IN } from './shell-state';
import { AuthService } from './source/auth.service';
import { SpecDetailComponent } from './spec-detail.component';
import { StructureDetailComponent } from './structure-detail.component';
import { UmlComponent } from './uml.component';
import { UmlElementComponent } from './uml-element.component';

/**
 * The URL form of spec 000009 for the router: the browser shows
 * `/<host>/<path>/<repo>[@<ref>][/<page>][:<id>][/<item>]`, and the routes read the inner form.
 * A URL that is no place, for example `/`, keeps the default form.
 */
@Injectable()
export class PlaceUrlSerializer implements UrlSerializer {
  private readonly plain = new DefaultUrlSerializer();

  parse(url: string): UrlTree {
    const place = parsePlace(url);
    if (place === null) return this.plain.parse(url);
    const query = this.plain.parse(url.slice(url.search(/[?#]|$/)) || '/');
    const segments = placeSegments(place).map((p) => new UrlSegment(p, {}));
    const root = new UrlSegmentGroup([], { primary: new UrlSegmentGroup(segments, {}) });
    return new UrlTree(root, query.queryParams, query.fragment);
  }

  serialize(tree: UrlTree): string {
    const paths = tree.root.children['primary']?.segments.map((s) => s.path) ?? [];
    const place = segmentsPlace(paths);
    if (place === null) return this.plain.serialize(tree);
    const rest = this.plain.serialize(new UrlTree(new UrlSegmentGroup([], {}), tree.queryParams, tree.fragment));
    return placeUrl(place) + rest.replace(/^\//, '');
  }
}

/** The route data of a list or a detail: the shell moves the focus to its `h1` (spec 000088). */
const FOCUS = { [FOCUS_H1]: true };
/** A list page takes the whole width (the route flag `wide` of the kit shell). */
const PAGE = { ...FOCUS, wide: true };

/** The title of a page in the UI language (spec 000087). */
const title = (key: string): string => `${translate(key)} · Spezi Explorer`;

const SOURCE = `${PLACE}/:host/:owner/:repo/:ref`;

/**
 * The last route. A link of the rail is a text path, and the router splits it at each `/`
 * without the URL serializer, so the routes do not match it. This route reads the path again
 * as a URL form of spec 000009. Any other path goes to `/` (spec 000008).
 */
export const outerForm: RedirectFunction = ({ url }) => {
  const path = '/' + url.map((s) => s.path).join('/');
  return parsePlace(path) === null ? '/' : inject(Router).parseUrl(path);
};

export const routes: Routes = [
  // (spec 000008): no start page. `/` opens the last repository, or the empty page `Specs`
  // with the hint to the search.
  {
    path: '',
    pathMatch: 'full',
    canActivate: [
      () => {
        const last = lastUrl();
        return last === null ? true : inject(Router).parseUrl(last);
      },
    ],
    title: title('specs'),
    component: ExplorerComponent,
    data: PAGE,
    children: [{ path: '', component: ListNoneComponent }],
  },
  {
    path: `${SOURCE}/specs`,
    title: title('specs'),
    component: ExplorerComponent,
    data: PAGE,
    children: [
      { path: '', component: ListNoneComponent },
      { path: ':id', component: SpecDetailComponent, data: FOCUS },
    ],
  },
  {
    path: `${SOURCE}/issues`,
    title: title('issues'),
    component: IssuesComponent,
    data: PAGE,
    children: [
      { path: '', component: ListNoneComponent },
      { path: ':id', component: IssueDetailComponent, data: FOCUS },
    ],
  },
  {
    path: `${SOURCE}/structures`,
    title: title('uml'),
    component: UmlComponent,
    data: PAGE,
    children: [
      { path: '', component: ListNoneComponent },
      { path: ':id', component: StructureDetailComponent, data: FOCUS },
      { path: ':id/:item', component: UmlElementComponent, data: FOCUS },
    ],
  },
  {
    path: `${SOURCE}/graph`,
    title: title('graph'),
    component: GraphComponent,
    data: PAGE,
  },
  {
    // `Log in` at the foot of the rail (spec 000106): the login starts from the current page and
    // comes back to it, so the route never opens.
    path: LOG_IN,
    canActivate: [
      () => {
        void inject(AuthService).login();
        return false;
      },
    ],
    children: [],
  },
  { path: '**', redirectTo: outerForm },
];
