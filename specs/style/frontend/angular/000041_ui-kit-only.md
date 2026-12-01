---
id: "000041"
title: Pages are built from ui-kit components
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation:
  - frontend/src/app
scope:
  - frontend
---

# Pages are built from ui-kit components

The frontend must build every page from ui-kit components and the ui-kit shell. It must not add
a component that the ui-kit already has.

Reason: All apps on the ui-kit look the same, and a change of the kit reaches every page.

Test: Review.
