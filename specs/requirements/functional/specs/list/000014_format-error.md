---
id: "000014"
title: A file with a format error stays in the list
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.formatError"
  - "frontend/src/app/model.spec.ts:filterSpecs.formatError"
  - "frontend/src/app/spec-detail.component.spec.ts:SpecDetailComponent.formatError"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/spec-detail.component.ts
scope:
  - frontend
---

# A file with a format error stays in the list

A file that breaks the spec format must stay in the list with the status `Error`. Its detail must show each violation.

Reason: A hidden file looks like a rule that is not there.

Test: Unit test of the index builder with broken files.
