---
id: "000033"
title: The cache keeps private data only in memory
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/cache.spec.ts:SnapshotCache.privateInMemory"
  - "frontend/src/app/source/cache.spec.ts:SnapshotCache.cacheLimit"
  - "frontend/src/app/source/loader.spec.ts:loader.privateInMemory"
implementation:
  - frontend/src/app/source/cache.ts
scope:
  - frontend
---

# The cache keeps private data only in memory

The app must keep the index of a public repository in IndexedDB, for at most 20 commits. When the cache is full, it must drop the commit with the oldest use. The index of a private repository must stay only in memory.

Reason: The cache saves requests of the small limit without a login. Private content must not stay in the browser after the tab closes.

Test: Unit test of the index cache.
