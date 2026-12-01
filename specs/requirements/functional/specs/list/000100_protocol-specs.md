---
id: "000100"
title: The list shows the protocol specs
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_specindex.py:test_protocol_specs"
implementation:
  - backend/app/specindex.py
  - frontend/src/app/model.ts
  - frontend/src/app/i18n.ts
scope:
  - backend
  - frontend
---

# The list shows the protocol specs

The list must show every `.md` file below `specs/protocols/` as a spec of the kind `protocol`. The kind filter must offer the kind with the label `Protocol`.

Reason: The kit has a kind for data exchange formats (spec github.com/frederikbeimgraben/spezi:000004).

Test: Unit test of the index builder.
