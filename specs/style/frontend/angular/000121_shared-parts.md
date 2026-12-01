---
id: "000121"
title: A view uses the shared parts of the ui-kit as STUPA-Workflow does
kind: style
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend/src
---


# A view uses the shared parts of the ui-kit as STUPA-Workflow does

A view must build a part from the ui-kit component for that part. This applies to buttons, empty states, notes, skeletons, section headings, lists of facts, row lists, sheets and dialogs. A view must use the component as STUPA-Workflow uses it for the same purpose. The variant, the place of the icon and the form of the text must be the same.

Reason: The two apps look the same, and one change of the kit reaches every copy.

Test: Review of each UI change, with a screenshot of the part beside the same part in STUPA-Workflow.
