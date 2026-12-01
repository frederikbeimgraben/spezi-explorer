---
id: "000023"
title: A spec without implementation shows it
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.notImplemented"
  - "frontend/src/app/spec-detail.component.spec.ts:SpecDetailComponent.notImplemented"
implementation:
  - frontend/src/app/spec-detail.component.ts
scope:
  - frontend
---

# A spec without implementation shows it

A spec with `implementation: null` must show `Not implemented` in place of the paths.

Test: Unit test of the detail page.
