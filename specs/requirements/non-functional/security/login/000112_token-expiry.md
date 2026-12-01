---
id: "000112"
title: A user token expires after 8 hours
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - backend
---

# A user token expires after 8 hours

The GitHub App must use user tokens that expire. The explorer must not use a refresh token. When the token expires, the app must start the login again.

Reason: A token that leaks is useless after 8 hours. Without a refresh token, the browser holds no token that lives for 6 months.

Test: Review of the settings of the GitHub App, unit test of the expiry.
