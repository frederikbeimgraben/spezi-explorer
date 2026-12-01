---
id: "000021"
title: The page References lists every reference and filters by spec
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_specindex.py:test_broken_references"
  - "frontend/src/app/model.spec.ts:references.refRows"
  - "frontend/src/app/model.spec.ts:references.specFilter"
implementation:
  - backend/app/specindex.py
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
