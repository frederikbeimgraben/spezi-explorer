---
id: "000018"
title: A replaced spec links to its successor
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-11-24
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.replacedBy"
  - "frontend/src/app/pages.spec.ts:pages.replacedNote"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/spec-detail.component.ts
scope:
  - backend
  - frontend
---

# A replaced spec links to its successor

A spec with `replaced_by` must link to the new spec. The new spec must list every spec that it replaces.

Test: Unit test of the index builder.
