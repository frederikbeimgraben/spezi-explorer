---
id: "000002"
title: Private repositories need the login of the user
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/loader.spec.ts:loader.privateLogin"
  - "frontend/src/app/source/loader.spec.ts:loader.privateToken"
  - "frontend/src/app/source/github.spec.ts:GitHubClient.tokenHosts"
implementation:
  - frontend/src/app/source/github.ts
  - frontend/src/app/source/login.ts
  - frontend/src/app/source/auth.service.ts
scope:
  - frontend
  - backend
---

# Private repositories need the login of the user

The app must read a private repository only with the token of the signed-in user. Without a token, the app must read only public repositories.

Reason: GitHub decides who can read a repository. The app must not give more access than the user has.

Test: Unit test of the source loader with and without a token.
