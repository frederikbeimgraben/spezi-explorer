---
id: "000095"
title: The page Structures shows the structure specs
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_umlindex.py:test_views_in_order"
  - "backend/tests/test_umlindex.py:test_no_uml_folder"
  - "backend/tests/test_umlindex.py:test_format_error_keeps_the_file"
  - "frontend/src/app/pages.spec.ts:pages.umlBroken"
  - "frontend/src/app/pages.spec.ts:pages.umlNone"
  - "frontend/src/app/pages.spec.ts:pages.umlFirstView"
  - "frontend/src/app/uml.spec.ts:uml.kindOf"
implementation:
  - backend/app/umlindex.py
  - frontend/src/app/routes.ts
  - frontend/src/app/app.ts
  - frontend/src/app/uml.component.ts
scope:
  - backend
  - frontend
---

# The page Structures shows the structure specs

The navigation must have the entry `Structures` next to `Specs` and `References`. The page must list the specs below `specs/structures/` at the selected ref, grouped by area and topic and sorted by number. When the ref has no structure spec, the page must show the empty state `No structures`.

Reason: The model of the app belongs to the same ref as its rules, so the reader picks both with one repository and ref picker.

Test: Unit test of the routes and the page.
