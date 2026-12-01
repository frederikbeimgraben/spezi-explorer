---
id: "000105"
title: A reference to a different repository opens that repository
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/catalog.spec.ts:catalog.externalReferences"
implementation:
  - frontend/src/app/catalog.ts
  - frontend/src/app/data.service.ts
scope:
  - backend
  - frontend
---

# A reference to a different repository opens that repository

A reference of the form `<host>/<path>/<repo>:<number>` or `<host>/<path>/<repo>@<ref>:<number>` must link to the URL of that rule in the explorer (spec 000009). When the reference has a `<ref>`, the link must use that ref. Else the link must use the commit of the upstream in `spezi.lock` when the repository is an upstream of the source, else the default branch. A reference of the form `@<ref>:<number>` must link to that rule of the same repository at that ref. A `<ref>` can be a tag, a branch or a commit hash. Such references must not count as broken.

Reason: The rules of a project refer to the rules of the kit and of other upstreams.

Test: Unit test of the index builder.
