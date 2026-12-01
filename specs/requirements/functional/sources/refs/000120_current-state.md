---
id: "000120"
title: The button Current version opens the newest commit
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend
---

# The button Current version opens the newest commit

When the open commit is not the newest commit of the default branch, the detail of an open object must show the action button `Current version` in its header. The page must not show a note for it. The button must open the same page and the same object at the newest commit of the default branch. When the spec ID of the open object does not exist at that commit, the button must be disabled.

Reason: A link holds a fixed commit (spec 000009). The reader must get from an old state to the current rule in one step.

Test: Unit test of the source component.
