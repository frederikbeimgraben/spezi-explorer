import { GITHUB_API } from './github';
import { filterRepos, pickerOrder, pickerRepos } from './repos';
import { fakeFetch, headersOf, reply } from './testing';

const repo = (full_name: string, isPrivate = false) => ({ full_name, private: isPrivate });

describe('repository picker', () => {
  it('userFirst: lists the repositories of the user, then of the installations, then of the organizations', async () => {
    const { fetch, calls } = fakeFetch({
      [`${GITHUB_API}/user/repos?affiliation=owner&visibility=all&per_page=100`]: reply([
        repo('me/zeta', true),
        repo('me/Alpha'),
      ]),
      [`${GITHUB_API}/user/installations?per_page=100`]: reply({ installations: [{ id: 7 }] }),
      [`${GITHUB_API}/user/installations/7/repositories?per_page=100`]: reply({
        repositories: [repo('org/tool', true), repo('me/zeta', true)],
      }),
      [`${GITHUB_API}/user/orgs?per_page=100`]: reply([{ login: 'org' }]),
      [`${GITHUB_API}/orgs/org/repos?type=public&per_page=100`]: reply([repo('org/tool'), repo('org/docs')]),
    });
    expect(await pickerRepos(fetch, () => 'tok')).toEqual([
      { fullName: 'me/Alpha', private: false, group: 1 },
      { fullName: 'me/zeta', private: true, group: 1 },
      { fullName: 'org/tool', private: true, group: 2 },
      { fullName: 'org/docs', private: false, group: 3 },
    ]);
    expect(calls.every((c) => headersOf(c)['Authorization'] === 'Bearer tok')).toBe(true);
  });

  it('shows a repository only once, in its first group, sorted by name', () => {
    expect(pickerOrder([[repo('b/b'), repo('a/a')], [repo('A/A')], [repo('c/c')]]).map((r) => r.fullName)).toEqual([
      'a/a',
      'b/b',
      'c/c',
    ]);
  });

  it('filter: typing keeps the repositories whose owner/repo holds the text, without case', () => {
    const list = [
      { fullName: 'me/Alpha', private: false, group: 1 as const },
      { fullName: 'org/tool', private: true, group: 2 as const },
    ];
    expect(filterRepos(list, 'ALP').map((r) => r.fullName)).toEqual(['me/Alpha']);
    expect(filterRepos(list, 'org/').map((r) => r.fullName)).toEqual(['org/tool']);
    expect(filterRepos(list, '  ')).toBe(list);
    expect(filterRepos(list, 'none')).toEqual([]);
  });
});
