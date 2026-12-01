---
id: "000095"
title: The page Structures shows the structure specs
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/pages.spec.ts:pages.uml"
  - "frontend/src/app/pages.spec.ts:pages.umlNone"
  - "frontend/src/app/uml.spec.ts:uml.structureList"
  - "frontend/src/app/uml.spec.ts:uml.kindOf"
implementation:
  - frontend/src/app/structures.ts
  - frontend/src/app/routes.ts
  - frontend/src/app/uml.component.ts
scope:
  - frontend
---

# The page Structures shows the structure specs

The navigation must have the entry `Structures` next to `Specs` and `Issues`. The page must list the specs below `specs/structures/` at the selected ref, grouped by area and topic and sorted by number. When the ref has no structure spec, the page must show the empty state `No structures`. A click on a structure must open its detail in the right column with its title, the segments `Diagram` and `List` (spec 000097) and the diagram (spec 000096). The diagram must use the full width of the detail.

Reason: The model of the app belongs to the same ref as its rules, so the reader picks both with one repository and ref picker.

Test: Unit test of the routes and the page.
