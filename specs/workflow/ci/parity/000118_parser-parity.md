---
id: "000118"
title: The CI compares the parser with spezi
kind: workflow
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - .github
---

# The CI compares the parser with spezi

The CI must run the parser of the app and `spezi` on the same files. It must compare the output with `spezi list --json` and with the errors and warnings of `spezi check --json`. A difference must fail the CI. The files are:

- the test repositories in `frontend/src/testing/fixtures/`, and
- `frederikbeimgraben/spezi`, `frederikbeimgraben/spezi-python`, `frederikbeimgraben/spezi-functional` and `frederikbeimgraben/spezi-explorer`, each at a fixed commit.

`spezi` must run at the commit of `spezi.lock`.

Reason: The parser of the app is a second implementation of the rules of spezi.

Test: The CI job.
