---
id: "000025"
title: The detail lists the scope paths
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.scopePaths"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/spec-detail.component.ts
scope:
  - backend
  - frontend
---

# The detail lists the scope paths

The detail must list each path of `scope` with a link to the forge at the commit SHA. A path that does not exist at the commit must show as `fehlt`.

Test: Unit test of the index builder.
