---
id: "000121"
title: A view uses the shared parts of the ui-kit as the kit intends
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend/src
---



# A view uses the shared parts of the ui-kit as the kit intends

A view must build a part from the ui-kit component for that part. This applies to buttons, empty states, notes, skeletons, section headings, lists of facts, row lists, sheets and dialogs. A view must use the component as the ui-kit intends it for that purpose. The variant, the place of the icon and the form of the text must follow the ui-kit.

Reason: All apps on the ui-kit look the same, and one change of the kit reaches every copy.

Test: Review of each UI change against the showcase of the ui-kit.
