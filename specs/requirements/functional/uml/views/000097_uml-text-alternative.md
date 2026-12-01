---
id: "000097"
title: Each structure has a list with the same content
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/uml.spec.ts:uml.umlRows"
  - "frontend/src/app/pages.spec.ts:pages.uml"
implementation:
  - frontend/src/app/uml.ts
  - frontend/src/app/uml.component.ts
scope:
  - frontend
---

# Each structure has a list with the same content

Each structure must have the segments `Diagram` and `List`. The list must show the table of the section `## Elements` with element, path and meaning. A screen reader and the keyboard must reach every element in the list. The SVG diagram must have a text name. It must point to the list.

Reason: A diagram alone is not a text alternative (WCAG 2.2 1.1.1), and a large diagram is hard to read on a phone.

Test: axe test of both segments, unit test that the list holds each row of the table.
