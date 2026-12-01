---
id: "000005"
title: A commit SHA has 7 to 40 hex characters
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_github.py:test_commit_sha"
implementation:
  - backend/app/github.py
  - frontend/src/app/model.ts
scope:
  - backend
---

# A commit SHA has 7 to 40 hex characters

A commit SHA must have 7 to 40 hexadecimal characters. A short SHA that matches more than one commit must show the state `Nicht gefunden`.

Reason: An ambiguous SHA does not name one state of the repository.

Test: Unit test of the ref resolver.
