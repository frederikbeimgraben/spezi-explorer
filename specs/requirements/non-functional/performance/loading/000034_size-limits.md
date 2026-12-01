---
id: "000034"
title: Large trees and files are refused
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_github.py:test_size_limits"
  - "backend/tests/test_github.py:test_size_limit_streamed"
  - "backend/tests/test_specindex.py:test_size_limit"
implementation:
  - backend/app/github.py
  - backend/app/specindex.py
scope:
  - backend
---

# Large trees and files are refused

The app must show the state `Too large` when the forge cuts the tree of a commit. It must not search a file larger than 1 MB for references.

Reason: A large repository must not block the browser.

Test: Unit test of the index builder.
