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

A view must build a part from the ui-kit component that exists for it: a button, an empty state, a note, a skeleton, a section heading, a list of facts, a row list, a sheet and a dialog. It must use the component in the same way as STUPA-Workflow uses it for the same purpose, with the same variant, icon place and text form.

Reason: The two apps look the same, and one change of the kit reaches every copy.

Test: Review of each UI change, with a screenshot of the part beside the same part in STUPA-Workflow.
