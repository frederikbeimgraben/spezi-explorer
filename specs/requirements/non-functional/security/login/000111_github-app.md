---
id: "000111"
title: The login is a GitHub App that only reads
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - backend
---

# The login is a GitHub App that only reads

The login must use a GitHub App with only the permissions `Contents: read` and `Metadata: read`. The app must not ask for other permissions.

Reason: A token that leaks through the browser must not change code. An OAuth app has no read-only scope for private code.

Test: Review of the settings of the GitHub App.
