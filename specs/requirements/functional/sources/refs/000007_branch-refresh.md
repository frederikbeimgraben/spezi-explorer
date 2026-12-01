---
id: "000007"
title: A branch resolves again after 60 seconds
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_github.py:test_branch_refresh"
implementation:
  - backend/app/github.py
scope:
  - backend
---

# A branch resolves again after 60 seconds

The app must resolve a branch or a tag again when the last resolution is older than 60 seconds.

Reason: A push to a branch must show without a reload of the page.

Test: Unit test of the ref cache.
