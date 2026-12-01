---
id: "000114"
title: The server only adds the secret to the token exchange
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_main.py:test_token_exchange"
  - "backend/tests/test_guards.py:test_no_code_in_log"
  - "frontend/src/app/source/login.spec.ts:login.stateMismatch"
  - "frontend/src/app/source/login.spec.ts:login.tokenRequest"
implementation:
  - backend/app/token.py
  - backend/app/main.py
  - backend/app/guards.py
  - frontend/src/app/source/login.ts
scope:
  - backend
  - frontend
---

# The server only adds the secret to the token exchange

The app must build the request to `github.com/login/oauth/authorize` with `state` and PKCE (`S256`). After the redirect, the app must check `state`. Then it must send the code and the verifier to `POST /api/token`. The server must add the client ID and the client secret, send the request to GitHub and return the token as JSON. The server must not log the code or the token.

Reason: The secret is the only part that must not be in the browser. The verifier never leaves the browser before the exchange.

Test: Unit test of the endpoint and of the login flow.
