---
id: "000042"
title: The ui-kit is a git submodule
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation:
  - .gitmodules
  - frontend/package.json
scope:
  - frontend
---

# The ui-kit is a git submodule

The frontend must use Angular 22 and must include `frederikbeimgraben/ui-kit` as the git submodule `frontend/vendor/ui-kit`.

Reason: The explorer is a project of the owner. The fork of the owner holds the ui-kit commits that the explorer uses.

Test: Review.
