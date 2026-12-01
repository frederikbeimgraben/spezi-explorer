---
id: "000122"
title: The token exchange refuses a large body
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_guards.py:test_body_limit"
  - "backend/tests/test_guards.py:test_headers_on_refusals"
implementation:
  - backend/app/guards.py
  - backend/app/main.py
scope:
  - backend
---

# The token exchange refuses a large body

The server must refuse a request body that is larger than 4096 bytes with the status 413. It must refuse the body before the app reads all of it. When the request has no `Content-Length`, the server must stop to read at 4096 bytes. The answer 413 must not call GitHub.

Reason: A token request is less than 1 KB. A large body only uses memory of the server.

Test: Unit test with a large body, with and without `Content-Length`.
