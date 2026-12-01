---
id: "000110"
title: A repository without spezi.toml shows a hint
kind: functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend
---

# A repository without spezi.toml shows a hint

When the source has no `spezi.toml` in its root, the app must show the state `Kein spezi-Projekt` with a link to the repository on the forge.

Reason: The picker lists every repository, so the user can select one without specs.

Test: Unit test of the source loader.
