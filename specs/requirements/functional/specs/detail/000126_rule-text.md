---
id: "000126"
title: The text of the rule stands larger in a frame
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/spec-detail.component.spec.ts:SpecDetailComponent.ruleText"
implementation:
  - frontend/src/app/rule-text.component.ts
  - frontend/src/app/rule-text.component.scss
scope:
  - frontend
---

# The text of the rule stands larger in a frame

The detail of a spec must show the text of the rule in a frame. The frame must be a line of `--color-border` of the ui-kit with the radius `--radius-lg` and the inner space `--space-5`. The text in the frame must have the font size `--fs-lg` of the ui-kit (17 px, the body text has 14 px). The diagram of a structure spec must stay in the frame.

Reason: The text of the rule is the main content of the detail. The frame and the larger font set it apart from the lists at its side.

Test: Unit test that the detail shows the text in the frame, review on screenshots.
