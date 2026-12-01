---
id: "000123"
title: The token exchange limits requests and checks the origin
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_guards.py:test_rate_limit"
  - "backend/tests/test_guards.py:test_origin"
  - "backend/tests/test_guards.py:test_headers_on_refusals"
implementation:
  - backend/app/guards.py
  - backend/app/main.py
scope:
  - backend
---

# The token exchange limits requests and checks the origin

The server must accept at most 10 requests to `POST /api/token` from one client address in 60 seconds. It must refuse a request over the limit with the status 429 and the header `Retry-After`. The server must refuse a request to `POST /api/token` with the status 403 when it has no header `Origin`. It must also refuse it with 403 when the host and port of `Origin` are not the same as the header `Host`.

Reason: Each request calls GitHub with the secret of the app. Without a limit, a client can use the app to send many requests to GitHub. Only the page of the app itself sends a token request.

Test: Unit test with a fake clock, and unit test without `Origin` and with a different `Origin`.
