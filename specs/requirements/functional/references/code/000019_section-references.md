---
id: "000019"
title: The detail lists the code references
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.sectionReferences"
implementation:
  - frontend/src/app/catalog.ts
scope:
  - backend
  - frontend
---

# The detail lists the code references

The app must find every reference to a rule in the files of `code_dirs` of `spezi.toml`. A reference has the form `(spec <number>)` or `(spec <host>/<path>/<repo>:<number>)` (spec github.com/frederikbeimgraben/spezi:000017, github.com/frederikbeimgraben/spezi:000047). The detail must list each reference to the spec with path and line.

Reason: The app must find the same references as `spezi check`.

Test: Unit test of the index builder, and the comparison with spezi (spec 000118).
