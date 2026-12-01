---
id: "000113"
title: The user token stays in sessionStorage
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation: null
scope:
  - frontend
---

# The user token stays in sessionStorage

The app must keep the user token only in `sessionStorage`. It must not write the token to `localStorage`, IndexedDB, a cookie or a URL. `Log out` must delete the token.

Reason: The token goes away with the tab, and a reload keeps the login.

Test: Unit test of the token store.
