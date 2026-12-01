---
id: "000032"
title: One commit is loaded once
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_cache.py:test_index_cache"
  - "backend/tests/test_github.py:test_tarball_index"
implementation:
  - backend/app/cache.py
  - backend/app/github.py
scope:
  - backend
---

# One commit is loaded once

The app must load the tree of a commit with one request to the API of the forge. It must load each needed file at the commit SHA, from `raw.githubusercontent.com` on GitHub and from the API on GitLab and Codeberg. It must build the index once and keep it by commit SHA.

Reason: The files at a commit never change, so one download serves every later view.

Test: Unit test of the index cache.
