---
id: "000032"
title: One commit is loaded once
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/loader.spec.ts:loader.oneLoad"
  - "frontend/src/app/source/github.spec.ts:GitHubClient.oneTreeRequest"
  - "frontend/src/app/source/github.spec.ts:GitHubClient.tokenHosts"
  - "frontend/src/app/source/gitlab.spec.ts:GitLabClient.treePages"
  - "frontend/src/app/source/codeberg.spec.ts:CodebergClient.treePages"
implementation:
  - frontend/src/app/source/loader.ts
  - frontend/src/app/source/cache.ts
  - frontend/src/app/source/github.ts
  - frontend/src/app/source/gitlab.ts
  - frontend/src/app/source/codeberg.ts
scope:
  - frontend
---

# One commit is loaded once

The app must load the tree of a commit with one request to the API of GitHub. On GitLab and Codeberg, the API gives the tree only in pages, so the app must use one request for each page. It must load each needed file at the commit SHA. On GitHub without a login, it must load the file from `raw.githubusercontent.com`. On GitHub with a login, it must load the file from the contents API, because `raw.githubusercontent.com` refuses a cross-origin request with a token. On GitLab and Codeberg, it must load the file from the API. It must build the index once and keep it by commit SHA.

Reason: The files at a commit never change, so one download serves every later view.

Test: Unit test of the index cache.
