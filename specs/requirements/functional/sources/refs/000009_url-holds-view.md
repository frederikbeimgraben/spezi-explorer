---
id: "000009"
title: The URL holds the source and the rule
kind: functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/routes.spec.ts:routes.urlForm"
implementation:
  - frontend/src/app/routes.ts
scope:
  - frontend
---

# The URL holds the source and the rule

The URL must have the form `/<host>/<path>/<repo>[@<ref>][:<number>]`. `<path>` is the owner, or the group path with each subgroup on GitLab. `<ref>` is a branch, a tag or a commit SHA. Without `@<ref>`, the URL must open the default branch. Without `:<number>`, the URL must open the list of the repository. A `/` in the ref must be encoded as `%2F`.

Example: `/github.com/frederikbeimgraben/spezi@v0.1.0:000017`.

Reason: The path without `@<ref>` is the long rule ID of spezi (spec github.com/frederikbeimgraben/spezi:000047), so a rule ID becomes a link. A copied link must open the same view.

Test: Unit test of the routes.
