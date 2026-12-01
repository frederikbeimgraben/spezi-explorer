---
id: "000111"
title: The login is a GitHub App that only reads
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/login.spec.ts:login.authorizeUrl"
implementation:
  - frontend/src/app/source/login.ts
  - deploy/README.md
scope:
  - backend
---

# The login is a GitHub App that only reads

The login must use a GitHub App with only the permissions `Contents: read` and `Metadata: read`. The app must not ask for other permissions.

Reason: A token that leaks through the browser must not change code. An OAuth app has no read-only scope for private code.

Test: Review of the settings of the GitHub App.
