---
id: "000098"
title: An element opens a detail with its path and its specs
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/uml.spec.ts:uml.specsForPath"
  - "frontend/src/app/pages.spec.ts:pages.uml"
implementation:
  - frontend/src/app/uml.ts
  - frontend/src/app/uml-element.component.ts
scope:
  - frontend
---

# An element opens a detail with its path and its specs

A click on an element in the diagram or in the list must open its detail in the right column, with a back button to the structure. The detail must show the name, the text of the column `Meaning` and the path as a link to the forge at the resolved commit. The section `Specs` must list every spec whose `implementation` holds the path of the element or a folder above it. An element with the path `-` must not show the section.

Reason: The view tells which rules control a part of the code. The references of a spec tell the same in the other direction.

Test: Unit test of the spec match by path, unit test of the detail.
