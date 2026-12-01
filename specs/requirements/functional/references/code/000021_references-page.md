---
id: "000021"
title: The page References lists every reference and filters by spec
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.sectionReferences"
  - "frontend/src/app/model.spec.ts:references.specFilter"
  - "frontend/src/app/pages.spec.ts:pages.references"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/refs.component.ts
scope:
  - backend
  - frontend
---

# The page References lists every reference and filters by spec

The page `References` must list every code reference at the source, with number, path and line. It must show the references in two groups:

- `Without spec`: the reference names no rule in force at the source. This group comes first.
- `With spec`: the reference names a rule in force at the source.

A filter `Spec` with the options `All`, `With spec` and `Without spec` must limit the list to one group. The detail of a reference with a spec must link to that spec.

Reason: A reference to a rule that does not exist is an error that no spec detail shows. The references with a spec show where the code implements a rule.

Test: Unit test of the index builder and of the list filter.
