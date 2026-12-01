---
id: "000028"
title: The server keeps no session
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_main.py:test_no_cookie"
implementation:
  - backend/app/main.py
scope:
  - backend
  - frontend
---

# The server keeps no session

The server must not have a session, a cookie or a store of users. The login is the GitHub App (spec 000111), and the token stays in the browser (spec 000113).

Reason: A server without state has nothing to steal except the client secret.

Test: Review, unit test of the response headers.
