---
id: "000027"
title: The server only reads, except the token exchange
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_main.py:test_read_only"
implementation:
  - backend/app/main.py
scope:
  - backend
---

# The server only reads, except the token exchange

The server must accept only `GET` and `HEAD` requests, and `POST` on `/api/token`. Every other method and path must get status 405.

Reason: The token exchange is the only function of the server besides the files of the app.

Test: Unit test of the routes.
