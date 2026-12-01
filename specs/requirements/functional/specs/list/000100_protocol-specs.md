---
id: "000100"
title: The list shows the protocol specs
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.protocolSpecs"
  - "frontend/src/app/model.spec.ts:filterSpecs.statusAndKind"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/model.ts
  - frontend/src/app/i18n.ts
scope:
  - frontend
---

# The list shows the protocol specs

The list must show every `.md` file below `specs/protocols/` as a spec of the kind `protocol`. The kind filter must offer the kind with the label `Protocol`.

Reason: The kit has a kind for data exchange formats (spec github.com/frederikbeimgraben/spezi:000004).

Test: Unit test of the index builder.
