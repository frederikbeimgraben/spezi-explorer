---
id: "000117"
title: A reference in the spec text shows as a link badge
kind: functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend
---

# A reference in the spec text shows as a link badge

The rendered body of a spec must show each reference to a rule as a link badge with the number or the long rule ID. The badge must link to the rule in the explorer (spec 000009), also when the rule is in a different repository (spec 000105).

Reason: The reader follows a reference with one click.

Test: Unit test of the Markdown renderer.
