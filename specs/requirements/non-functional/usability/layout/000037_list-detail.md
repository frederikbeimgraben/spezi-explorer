---
id: "000037"
title: The pages Specs, Issues and Structures use list and detail
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation:
  - frontend/src/app/explorer.component.ts
  - frontend/src/app/issues.component.ts
  - frontend/src/app/uml.component.ts
scope:
  - frontend
---

# The pages Specs, Issues and Structures use list and detail

The pages `Specs`, `Issues` and `Structures` must use the list/detail layout of the ui-kit with the standard width of the list. The list must not fill the width of the page. On a phone, the list and the detail must show one at a time.

Reason: All apps on the ui-kit use the same layout for a list and its detail.

Test: Review on screenshots.
