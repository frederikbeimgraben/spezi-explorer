/** The forge client for a repository (spec 000108). */
import { CodebergClient } from './codeberg';
import type { Fetch, ForgeClient, RepoId } from './forge';
import { GitHubClient, type TokenSource } from './github';
import { GitLabClient } from './gitlab';

/**
 * The client for the forge of a repository. Only the GitHub client gets the token
 * (spec 000002, 000108).
 */
export function clientFor(id: RepoId, fetchFn: Fetch, token: TokenSource): ForgeClient {
  switch (id.host) {
    case 'github.com':
      return new GitHubClient(id, fetchFn, token);
    case 'gitlab.com':
      return new GitLabClient(id, fetchFn);
    case 'codeberg.org':
      return new CodebergClient(id, fetchFn);
  }
}
