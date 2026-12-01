---
id: "000005"
title: A commit SHA has 7 to 40 hex characters
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/github.spec.ts:GitHubClient.refKinds"
  - "frontend/src/app/source/github.spec.ts:GitHubClient.shortSha"
implementation:
  - frontend/src/app/source/forge.ts
  - frontend/src/app/source/github.ts
scope:
  - frontend
---

# A commit SHA has 7 to 40 hex characters

A commit SHA must have 7 to 40 hexadecimal characters. A short SHA that matches more than one commit must show the state `Not found`.

Reason: An ambiguous SHA does not name one state of the repository.

Test: Unit test of the ref resolver.
