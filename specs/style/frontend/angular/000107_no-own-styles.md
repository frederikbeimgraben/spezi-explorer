---
id: "000107"
title: The frontend has styles of its own only for the rule text and the graph
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "scripts/check_styles.py:main"
implementation:
  - frontend/src/styles.scss
scope:
  - frontend/src
---

# The frontend has styles of its own only for the rule text and the graph

The frontend must not have a style of its own. It must not have a `.scss` or `.css` line other than the `@use` lines of `src/styles.scss`, and it must not use `class=`, `[class`, `[ngClass]`, `style=`, `[style`, `styles:` or `styleUrl`. A look that the kit does not have must go into the kit first. There are two exceptions: the frame of the rule text (spec 000126) and the page `Graph` (spec 000127). Only the components `app-rule-text` and `app-graph` can have a style file, `frontend/src/app/rule-text.component.scss` and `frontend/src/app/graph.component.scss`, with their `styleUrl`, and these two components can use `class=`, `[class` and `[style`. These files must use only the tokens and the mixins of the ui-kit.

Reason: The ui-kit bans own styles in an app (ui-kit 002205), and the ratchet is at zero in the explorer, so every look comes from the kit.

Test: `scripts/check_styles.py` counts the hooks of the ui-kit ratchet (ui-kit 002213) and fails on any count above zero, outside the two exceptions.
