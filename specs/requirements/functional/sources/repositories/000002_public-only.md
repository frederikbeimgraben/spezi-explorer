---
id: "000002"
title: Private repositories need the login of the user
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_github.py:test_public_only"
implementation:
  - backend/app/github.py
scope:
  - backend
---

# Private repositories need the login of the user

The app must read a private repository only with the token of the signed-in user. Without a token, the app must read only public repositories.

Reason: GitHub decides who can read a repository. The app must not give more access than the user has.

Test: Unit test of the source loader with and without a token.
