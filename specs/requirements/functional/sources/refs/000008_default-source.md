---
id: "000008"
title: A URL without a source opens the start page
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/routes.spec.ts:routes.defaultSource"
  - "backend/tests/test_main.py:test_default_source"
implementation:
  - frontend/src/app/routes.ts
  - backend/app/main.py
scope:
  - frontend
---

# A URL without a source opens the start page

A URL without a source must open the start page. The start page must show a field for a repository and the repository picker. The field must take `<owner>/<repo>` for `github.com`, the path of the URL form (spec 000009) without the first `/`, or the URL of the repository on its forge. Without a login, the app must not send a request to a forge before the user selects a repository.

Reason: The explorer opens any repository, so no repository is the right default.

Test: Unit test of the routes.
