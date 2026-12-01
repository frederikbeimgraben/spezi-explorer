---
id: "000003"
title: The repository picker puts the repositories of the user first
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/repos.spec.ts:repos.userFirst"
  - "frontend/src/app/source/repos.spec.ts:repos.filter"
implementation:
  - frontend/src/app/source/repos.ts
  - frontend/src/app/source.component.ts
  - frontend/src/app/start.component.ts
scope:
  - frontend
---

# The repository picker puts the repositories of the user first

After the login, the repository picker must list the repositories in this order:

1. The repositories of the user, private and public.
2. The repositories of each installation of the GitHub App.
3. The public repositories of each organization of the user.

Each group must be sorted by name. A repository must show only once, in its first group. The picker must list every repository, also without `spezi.toml`. While the user types into the field of the start page, the picker must show only the repositories whose `owner/repo` contains the text of the field. The filter must ignore case. Without a login, the start page must offer only the field for a repository (spec 000008).

Reason: A user opens the own repositories most often.

Test: Unit test of the repository list.
