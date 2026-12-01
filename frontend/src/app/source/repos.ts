/**
 * The list of the repository picker after the login (spec 000003). Only GitHub has a login
 * (spec 000108).
 */
import { GITHUB_API, GitHubClient, type TokenSource } from './github';
import type { Fetch } from './forge';

/** One repository in the picker. */
export interface PickerRepo {
  /** `owner/repo`. */
  readonly fullName: string;
  readonly private: boolean;
  /** 1: of the user, 2: of an installation of the GitHub App, 3: of an organization. */
  readonly group: 1 | 2 | 3;
}

interface ApiRepo {
  readonly full_name: string;
  readonly private: boolean;
}

/** Sort by `owner/repo`, without case, as the picker shows it. */
function byName(a: ApiRepo, b: ApiRepo): number {
  const x = a.full_name.toLowerCase();
  const y = b.full_name.toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

/**
 * The repositories whose `owner/repo` contains the text of the field, without regard to case
 * (spec 000003). An empty text keeps every repository.
 */
export function filterRepos(repos: readonly PickerRepo[], text: string): readonly PickerRepo[] {
  const needle = text.trim().toLowerCase();
  return needle ? repos.filter((r) => r.fullName.toLowerCase().includes(needle)) : repos;
}

/**
 * Put the groups in order, sort each group by name, and keep each repository only in its first
 * group (spec 000003).
 */
export function pickerOrder(groups: readonly (readonly ApiRepo[])[]): PickerRepo[] {
  const seen = new Set<string>();
  const result: PickerRepo[] = [];
  groups.forEach((group, i) => {
    for (const repo of [...group].sort(byName)) {
      const key = repo.full_name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ fullName: repo.full_name, private: repo.private, group: (i + 1) as 1 | 2 | 3 });
    }
  });
  return result;
}

/**
 * The repositories for the picker: first those of the user (private and public), then those of
 * each installation of the GitHub App, then the public repositories of each organization of the
 * user (spec 000003). The list holds every repository, also without `spezi.toml`.
 */
export async function pickerRepos(fetchFn: Fetch, token: TokenSource): Promise<PickerRepo[]> {
  const api = new GitHubClient({ host: 'github.com', owner: '', repo: '' }, fetchFn, token);
  const own = await api.pages<ApiRepo>(
    `${GITHUB_API}/user/repos?affiliation=owner&visibility=all&per_page=100`,
  );
  const installations = (
    await api.bodies<{ installations: { id: number }[] }>(`${GITHUB_API}/user/installations?per_page=100`)
  ).flatMap((page) => page.installations);
  const installed: ApiRepo[] = [];
  for (const installation of installations) {
    const pages = await api.bodies<{ repositories: ApiRepo[] }>(
      `${GITHUB_API}/user/installations/${installation.id}/repositories?per_page=100`,
    );
    installed.push(...pages.flatMap((page) => page.repositories));
  }
  const orgs = await api.pages<{ login: string }>(`${GITHUB_API}/user/orgs?per_page=100`);
  const public_: ApiRepo[] = [];
  for (const org of orgs) {
    public_.push(
      ...(await api.pages<ApiRepo>(
        `${GITHUB_API}/orgs/${encodeURIComponent(org.login)}/repos?type=public&per_page=100`,
      )),
    );
  }
  return pickerOrder([own, installed, public_]);
}
