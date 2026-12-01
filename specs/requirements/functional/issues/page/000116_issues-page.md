---
id: "000116"
title: The page Issues lists the errors and warnings of the check
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend
---

# The page Issues lists the errors and warnings of the check

The navigation must have the entry `Issues`. The page must list each error and each warning that `spezi check` gives at the source, with file, line, message and the rule of the check. Errors must come first. Each entry must link to its line on the forge at the commit SHA.

Reason: The reader sees the problems of a repository without a local `spezi check`.

Test: Unit test of the page, and the comparison with spezi (spec 000118).
