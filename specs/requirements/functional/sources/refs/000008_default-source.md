---
id: "000008"
title: A URL without a source opens the start page
kind: functional
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/routes.spec.ts:routes.defaultSource"
  - "backend/tests/test_api.py:test_default_source"
implementation:
  - frontend/src/app/routes.ts
  - backend/app/main.py
scope:
  - frontend
---

# A URL without a source opens the start page

A URL without a source must open the start page. The start page must show the field `owner/repo` and the repository picker. The app must not send a request to a forge before the user selects a repository.

Reason: The explorer opens any repository, so no repository is the right default.

Test: Unit test of the routes.
