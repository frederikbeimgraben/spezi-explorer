---
id: "000101"
title: A protocol spec shows its format errors
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.protocolFormatErrors"
implementation:
  - frontend/src/app/catalog.ts
scope:
  - frontend
---

# A protocol spec shows its format errors

The index must report each error of a protocol spec that `spezi check` reports (spec github.com/frederikbeimgraben/spezi:000027, github.com/frederikbeimgraben/spezi:000028, github.com/frederikbeimgraben/spezi:000032).

Reason: The explorer and `spezi check` must report the same errors.

Test: The comparison with spezi (spec 000118).
