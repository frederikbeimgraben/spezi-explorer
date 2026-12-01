---
id: "000022"
title: The detail lists the implementation paths
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.implementationPaths"
  - "frontend/src/app/spec-detail.component.spec.ts:SpecDetailComponent.missingPath"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/spec-detail.component.ts
scope:
  - backend
  - frontend
---

# The detail lists the implementation paths

The detail must list each path of `implementation` with a link to the forge at the commit SHA. A path that does not exist at the commit must show as `fehlt`.

Test: Unit test of the index builder.
