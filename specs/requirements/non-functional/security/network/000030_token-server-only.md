---
id: "000030"
title: The client secret stays on the server
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_github.py:test_token_server_only"
  - "backend/tests/test_api.py:test_token_not_in_responses"
implementation:
  - backend/app/github.py
  - backend/app/main.py
scope:
  - backend
---

# The client secret stays on the server

The server must read the client ID and the client secret of the GitHub App only from the environment. The client secret must not reach the browser.

Reason: With the secret, anybody can act as the app.

Test: Unit test of the API responses.
