---
id: "000034"
title: Large trees and files are refused
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/github.spec.ts:GitHubClient.treeTooLarge"
  - "frontend/src/app/source/gitlab.spec.ts:GitLabClient.treeTooLarge"
  - "frontend/src/app/source/codeberg.spec.ts:CodebergClient.treeTooLarge"
  - "frontend/src/app/source/loader.spec.ts:loader.fileTooLarge"
  - "frontend/src/app/source/loader.spec.ts:loader.treeTooLarge"
implementation:
  - frontend/src/app/source/loader.ts
  - frontend/src/app/source/github.ts
  - frontend/src/app/source/gitlab.ts
  - frontend/src/app/source/codeberg.ts
scope:
  - frontend
---

# Large trees and files are refused

The app must show the state `Too large` when the forge cuts the tree of a commit. It must not search a file larger than 1 MB for references.

Reason: A large repository must not block the browser.

Test: Unit test of the index builder.
