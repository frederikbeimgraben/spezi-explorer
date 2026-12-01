---
id: "000096"
title: A structure spec is drawn from its Mermaid block
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/uml-layout.spec.ts:umlLayout.layoutComponents"
  - "frontend/src/app/uml-layout.spec.ts:umlLayout.umlGraph"
  - "frontend/src/app/uml-layout.elk.spec.ts:elkLayout.layoutUml"
  - "frontend/src/app/pages.spec.ts:pages.uml"
  - "frontend/src/app/uml.spec.ts:uml.mermaidGraph"
  - "frontend/src/app/uml.spec.ts:uml.statePoints"
  - "frontend/src/app/spec-detail.component.spec.ts:SpecDetailComponent.specDiagram"
implementation:
  - frontend/src/app/uml-layout.ts
  - frontend/src/app/uml.ts
  - frontend/src/app/structures.ts
  - frontend/src/app/structure-diagram.component.ts
  - frontend/src/app/spec-detail.component.ts
  - frontend/src/styles.scss
scope:
  - frontend
---

# A structure spec is drawn from its Mermaid block

The page must draw the Mermaid block of the section `## Diagram` as an SVG diagram. The app must bundle Mermaid. It must not load Mermaid from a different host. Mermaid must run with `securityLevel: 'strict'`. The diagram must use the colour tokens of ui-kit, so it follows light, dark and very high contrast.

The diagram must zoom with the buttons `+`, `−` and `Fit`, with the keyboard and with the mouse wheel. It must move by drag.

Reason: The kit writes structures in Mermaid (spec github.com/frederikbeimgraben/spezi:000187). The strict level stops a diagram of a foreign repository from running a script.

Test: Unit test of the diagram input, screenshot test in light, dark and very high contrast.
