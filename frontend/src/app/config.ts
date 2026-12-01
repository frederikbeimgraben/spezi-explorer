import { computed, signal } from '@angular/core';
import { from } from 'rxjs';
import type { FrameworkConfig, ShellNavItem } from '@stupa-makers/ui-kit/shell';
import { LANG, translate as t } from './i18n';
import { PAGES, PLACE, placeSegments, placeUrl, type Page } from './place';
import { repoHits } from './search';
import { CURRENT, FRAME_ACTIONS, LOGIN, LOG_IN, PERSON, SEARCH } from './shell-state';

/** The repository of the explorer: the page About links to it. */
export const HOME = 'https://github.com/frederikbeimgraben/spezi-explorer';

const ICONS: Record<Page, ShellNavItem['icon']> = {
  specs: 'document',
  issues: 'alert',
  structures: 'shapes',
  graph: 'network',
};

const LABELS: Record<Page, string> = {
  specs: 'specs',
  issues: 'issues',
  structures: 'uml',
  graph: 'graph',
};

/**
 * The rail path of a page. The rail marks the entry whose path the current inner route starts
 * with, so the path is the inner route (spec 000009): `Specs` stays marked on a spec. An owner
 * with a `/` does not fit into one text segment, so it gets the URL form, which the last route
 * reads (spec 000106). Without a source, the path matches no route and leads to `/`, so no
 * entry is marked there (spec 000008).
 */
export function pagePath(page: Page): string {
  const p = CURRENT();
  if (p === null) return `/${PLACE}`;
  const place = { ...p, page, id: null, item: null };
  return p.owner.includes('/') || p.ref?.includes('/') ? placeUrl(place) : '/' + placeSegments(place).join('/');
}

/**
 * The one config of the explorer for the frame of the ui-kit: the brand, the four pages, the
 * view settings, the login at the foot of the rail and the ports. The frame is always `rail`,
 * also without a login (spec 000106).
 */
export function explorerConfig(): FrameworkConfig {
  const nav = computed<readonly ShellNavItem[]>(() => [
    ...PAGES.map((page) => ({
      key: page,
      path: pagePath(page),
      label: t(LABELS[page]),
      icon: ICONS[page],
      place: 'main' as const,
    })),
    ...(PERSON() === null && LOGIN()
      ? [{ key: LOG_IN, path: `/${LOG_IN}`, label: t('logIn'), icon: 'key' as const, place: 'end' as const }]
      : []),
  ]);
  return {
    brand: { name: 'Spezi Explorer', home: '/', mark: '/logos/spezi-mark.svg' },
    nav,
    bar: signal([...PAGES]),
    a11yStatement: HOME,
    languages: [
      { value: 'de', label: 'Deutsch' },
      { value: 'en', label: 'English' },
    ],
    language: {
      current: LANG,
      set: (value) => LANG.set(value === 'de' ? 'de' : 'en'),
    },
    theme: { storageKey: 'spezi-explorer.theme' },
    ports: {
      search: (q) =>
        from(
          SEARCH.repos()
            .catch(() => [])
            .then((repos) => repoHits(q, repos, { open: t('openSection'), yours: t('yourRepos') })),
        ),
      session: { frame: signal('rail'), person: PERSON, logout: () => FRAME_ACTIONS.logout() },
    },
  };
}
