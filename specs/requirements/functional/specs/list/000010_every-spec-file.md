---
id: "000010"
title: The list shows every spec file
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_specindex.py:test_every_spec_file"
implementation:
  - backend/app/specindex.py
scope:
  - backend
  - frontend
---

# The list shows every spec file

The list must show every `.md` file below the kind folders of `specs/` at the source (spec github.com/frederikbeimgraben/spezi:000004). Each row must show the number, the title and the status.

Test: Unit test of the index builder.
