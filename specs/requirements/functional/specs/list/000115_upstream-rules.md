---
id: "000115"
title: The list shows the upstream rules with their origin
kind: functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend
---

# The list shows the upstream rules with their origin

The list must show the rules below `specs/.upstream/` with the long rule ID, for example `github.com/frederikbeimgraben/spezi:000017`. A filter `Herkunft` with the options `Alle`, `Eigene` and `Upstream` must limit the list.

Reason: Many references point to the rules of the kit. Without the upstream rules, they lead nowhere.

Test: Unit test of the index builder and of the list filter.
