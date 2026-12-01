import type { SearchHit } from '@stupa-makers/ui-kit/shell';
import { placeFromInput, placeLink, type Place } from './place';
import { filterRepos, type PickerRepo } from './source/repos';

/** The texts of the hits of the repository search. */
export interface SearchTexts {
  /** The group of the hit of the typed repository. */
  readonly open: string;
  /** The group of the repositories of the user. */
  readonly yours: string;
}

/** The link of the page `Specs` of a repository at its default branch. */
function specsLink(place: Place): SearchHit['link'] {
  return { commands: placeLink({ ...place, ref: null, page: 'specs', id: null, item: null }) };
}

/**
 * The hits of the repository search (spec 000003): first the typed repository (`owner/repo`,
 * a path of the URL form or a forge URL), then the repositories of the user whose `owner/repo`
 * holds the text. A repository shows once.
 */
export function repoHits(query: string, repos: readonly PickerRepo[], texts: SearchTexts): SearchHit[] {
  const typed = placeFromInput(query);
  const first: SearchHit[] = typed
    ? [
        {
          kind: texts.open,
          title: `${typed.owner}/${typed.repo}`,
          sub: typed.host,
          icon: 'package',
          link: specsLink(typed),
        },
      ]
    : [];
  const shown = typed?.host === 'github.com' ? `${typed.owner}/${typed.repo}`.toLowerCase() : null;
  const own = filterRepos(repos, query)
    .filter((r) => r.fullName.toLowerCase() !== shown)
    .map<SearchHit>((r) => {
      const [owner = '', repo = ''] = r.fullName.split('/');
      return {
        kind: texts.yours,
        title: r.fullName,
        sub: r.private ? 'private' : 'github.com',
        icon: r.private ? 'lock' : 'package',
        link: specsLink({ host: 'github.com', owner, repo, ref: null, page: 'specs', id: null, item: null }),
      };
    });
  return [...first, ...own];
}
