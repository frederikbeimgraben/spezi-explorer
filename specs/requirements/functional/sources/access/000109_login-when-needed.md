---
id: "000109"
title: The login comes only when the source needs it
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend
---

# The login comes only when the source needs it

The app must open a public repository without a login. For a source on `github.com`, the app must start the login when the user has no token and GitHub answers 404. It must also start the login when the rate limit has no requests left. After the login, the app must open the URL that the user asked for.

Reason: A link to a private repository must work in one step. A public repository must stay open without an account.

Test: Unit test of the routes and of the login flow.
