---
id: "000008"
title: A URL without a source opens the last repository
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/routes.spec.ts:routes.defaultSource"
  - "frontend/src/app/routes.spec.ts:routes.lastRepository"
  - "frontend/src/app/place.spec.ts:place"
implementation:
  - frontend/src/app/routes.ts
  - frontend/src/app/place.ts
  - frontend/src/app/last-repo.ts
  - frontend/src/app/explorer.component.ts
scope:
  - frontend
---

# A URL without a source opens the last repository

The app must not have a start page. A URL without a source must open the page `Specs` of the repository that the user opened last, at the newest commit of its default branch. The browser must keep the last repository. Without a kept repository, the empty list of the page `Specs` must show the hint `Choose a repository with the search`. Without a login, the app must not send a request to a forge before the user selects a repository for the first time.

Reason: A user who comes back works on the same repository most often. The search of the rail opens any repository (spec 000003).

Test: Unit test of the routes.
