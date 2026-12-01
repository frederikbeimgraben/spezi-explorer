---
id: "000003"
title: The repository search finds the typed repository and the repositories of the user
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/repos.spec.ts:repos.userFirst"
  - "frontend/src/app/source/repos.spec.ts:repos.filter"
  - "frontend/src/app/search.spec.ts:search.repoHits"
implementation:
  - frontend/src/app/source/repos.ts
  - frontend/src/app/search.ts
  - frontend/src/app/config.ts
scope:
  - frontend
---

# The repository search finds the typed repository and the repositories of the user

The search of the rail must find repositories. Its first hit must be the typed repository. The text can be `<owner>/<repo>` for `github.com`, the path of the URL form (spec 000009) without the first `/`, or the URL of the repository on its forge. After the login, the next hits must be the repositories of the user whose `owner/repo` contains the text. The filter must ignore case. These hits must come in this order:

1. The repositories of the user, private and public.
2. The repositories of each installation of the GitHub App.
3. The public repositories of each organization of the user.

Each group must be sorted by name. A repository must show only once, in its first group. The search must find every repository, also without `spezi.toml`. A hit must open the page `Specs` of the repository at the newest commit of its default branch.

Reason: The search opens any repository in the same way as the global search of the ui-kit. A user opens the own repositories most often.

Test: Unit test of the repository list and of the hits.
