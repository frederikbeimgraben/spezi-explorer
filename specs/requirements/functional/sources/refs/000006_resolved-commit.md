---
id: "000006"
title: The page shows the commit of the source
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/loader.spec.ts:loader.resolvedCommit"
  - "frontend/src/app/pages.spec.ts:pages.fullSha"
implementation:
  - frontend/src/app/source/loader.ts
  - frontend/src/app/source.component.ts
  - frontend/src/app/data.service.ts
scope:
  - frontend
---

# The page shows the commit of the source

The app must resolve a branch or a tag to one commit SHA when it loads the source. The page must show the first 7 characters of that SHA.

Reason: A branch moves. The SHA tells the reader which state of the repository the page shows.

Test: Unit test of the ref resolver.
