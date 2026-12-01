---
id: "000026"
title: The detail lists the specs that name each other
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.specMentions"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/spec-detail.component.ts
scope:
  - backend
  - frontend
---

# The detail lists the specs that name each other

The detail must list the rules that its body names. It must also list the specs whose body names its number. Each entry must link to the spec.

Reason: A spec refers to a different spec by its number (spec github.com/frederikbeimgraben/spezi:000047).

Test: Unit test of the index builder.
