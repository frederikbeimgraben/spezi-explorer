---
id: "000009"
title: The URL holds the source, the page and the open object
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/routes.spec.ts:routes.urlForm"
  - "frontend/src/app/place.spec.ts:place"
  - "frontend/src/app/pages.spec.ts:pages.fullSha"
implementation:
  - frontend/src/app/routes.ts
  - frontend/src/app/place.ts
scope:
  - frontend
---


# The URL holds the source, the page and the open object

The URL must have the form `/<host>/<path>/<repo>[@<ref>][/<page>][:<id>][/<item>]`. `<path>` is the owner, or the group path with each subgroup on GitLab. `<ref>` is a branch, a tag or a commit SHA. `<page>` is `specs`, `references`, `issues` or `structures`, and the app must read a page only after `@<ref>`. `<id>` is the number of a spec of the source, or the long ID of an upstream rule. `<item>` is the name of a structure element, or the file path and then the line number of a reference.

Without `@<ref>`, the URL must open the default branch. Without `<page>`, the URL must open the page `specs`. Without `:<id>`, the URL must open the list of the page. After the source loads, the app must write its full commit SHA as `@<ref>` into the URL. While an object is open, the URL must hold its page, its ID and its item. A `/` in the ref or in an element name must be encoded as `%2F`.

Examples:

- `/github.com/frederikbeimgraben/spezi@v0.1.0:000017`
- `/github.com/frederikbeimgraben/spezi-explorer@<sha>/specs:github.com/frederikbeimgraben/spezi:000017`
- `/github.com/frederikbeimgraben/spezi-explorer@<sha>/structures:000098/Spec.status`
- `/github.com/frederikbeimgraben/spezi-explorer@<sha>/references:000005/backend/app/github.py/42`
- `/gitlab.com/group/subgroup/repo@<sha>/issues`

Reason: The path without `@<ref>` is the long rule ID of spezi (spec github.com/frederikbeimgraben/spezi:000047), so a rule ID becomes a link. A copied link must open the same view at the same commit, also when the branch moves.

Test: Unit test of the routes.
