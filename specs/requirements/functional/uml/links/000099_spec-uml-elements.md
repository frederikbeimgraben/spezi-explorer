---
id: "000099"
title: The detail of a spec lists its structure elements
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/uml.spec.ts:uml.elementsForSpec"
  - "frontend/src/app/spec-detail.component.spec.ts:SpecDetailComponent.structures"
implementation:
  - frontend/src/app/structures.ts
  - frontend/src/app/spec-detail.component.ts
scope:
  - frontend
---

# The detail of a spec lists its structure elements

The detail of a spec must show the section `Structures` in the right column after `Other specs`. The section must list each structure element whose path is below a path of the `implementation` of the spec, with the structure. Each entry must open the element. A spec without such an element must not show the section.

Reason: A reader of a rule sees at once which parts of the code it controls.

Test: Unit test of the spec detail.
