---
id: "000004"
title: A source is a repository and a ref
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-11-06
tests:
  - "frontend/src/app/source/github.spec.ts:GitHubClient.refKinds"
  - "frontend/src/app/source/gitlab.spec.ts:GitLabClient.refKinds"
  - "frontend/src/app/source/codeberg.spec.ts:CodebergClient.refKinds"
  - "frontend/src/app/pages.spec.ts:pages.source"
implementation:
  - frontend/src/app/source/loader.ts
  - frontend/src/app/source.component.ts
scope:
  - frontend
---

# A source is a repository and a ref

A source must be one repository and one ref. The ref must be a branch, a tag or a commit SHA.
The ref picker must list the branches and the tags of the repository and must accept a commit SHA.

Test: Unit test of the ref resolver.
