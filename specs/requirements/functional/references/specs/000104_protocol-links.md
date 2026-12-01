---
id: "000104"
title: The detail lists the protocols of a rule and the rules of a protocol
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-11-15
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.protocolLinks"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/spec-detail.component.ts
scope:
  - backend
  - frontend
---

# The detail lists the protocols of a rule and the rules of a protocol

The detail of a spec must list each protocol spec of its `protocols` key. The detail of a protocol spec must list each spec that names it in `protocols`. Each entry must link to the spec.

Test: Unit test of the index builder.
