---
id: "000007"
title: A branch resolves again after 60 seconds
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/refcache.spec.ts:RefCache.branchRefresh"
  - "frontend/src/app/source/services.spec.ts:SourceService.headRefresh"
implementation:
  - frontend/src/app/source/refcache.ts
  - frontend/src/app/source/source.service.ts
  - frontend/src/app/app.ts
scope:
  - frontend
---

# A branch resolves again after 60 seconds

The app must resolve a branch or a tag again when the last resolution is older than 60 seconds. While the page is visible, the app must resolve the default branch of the source again every 60 seconds. When the default branch has a new commit, the page must show the button `Current version` (spec 000120). The shown commit must not change.

Reason: A push to a branch must show without a reload of the page.

Test: Unit test of the ref cache and of the timer.
