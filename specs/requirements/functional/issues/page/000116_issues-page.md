---
id: "000116"
title: The page Issues lists the errors and warnings of the check
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/pages.spec.ts:pages.issues"
  - "frontend/src/app/pages.spec.ts:pages.baseUnchecked"
  - "frontend/src/app/catalog.spec.ts:catalog.issues"
  - "frontend/src/app/source/gitview.spec.ts:GitView.baseUnknown"
implementation:
  - frontend/src/app/issues.component.ts
  - frontend/src/app/source/gitview.ts
scope:
  - frontend
---

# The page Issues lists the errors and warnings of the check

The navigation must have the entry `Issues`. The page must list each error and each warning that `spezi check` gives at the source, with file, line, message and the rule of the check. Errors must come first. A click on an entry must open its detail in the right column with the level, the message, the file, the line and the rule of the check. The detail must have the action `Open the line on the forge`, which opens the line at the commit SHA.

Some forges have no API for the merge base, for example Codeberg. On such a forge, the app cannot check the numbers that the base branch gave to a different spec (spec github.com/frederikbeimgraben/spezi:000123). Then the page must show a note above the list that this check did not run.

Reason: The reader sees the problems of a repository without a local `spezi check`. The note tells the reader that the list can be shorter than the list of a local `spezi check`.

Test: Unit test of the page, and the comparison with spezi (spec 000118).
