---
id: "000125"
title: A repository without access names the GitHub App
kind: functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/source/loader.spec.ts:loader.noAccess"
  - "frontend/src/app/current.component.spec.ts:current.installLink"
  - "backend/tests/test_main.py:test_frontend_routes"
implementation:
  - frontend/src/app/source/loader.ts
  - frontend/src/app/states.ts
  - frontend/src/app/current.component.ts
  - backend/app/settings.py
  - backend/app/main.py
scope:
  - frontend
  - backend
---

# A repository without access names the GitHub App

For a source on `github.com`, the app must show `The repository does not exist, or the GitHub App has no access to it` when the user has a token and GitHub answers 404 for the repository. It must not show that the version does not exist. When the server has the variable `GITHUB_APP_SLUG`, the page must give its value to the app in the same way as the client ID. The message must then link to `https://github.com/apps/<slug>/installations/new` with the text `Install the GitHub App`. Without the variable, the message must have no link.

Reason: A token of a GitHub App sees only the repositories of the installations of the app. The message must name the real cause, and the link fixes it in one step.

Test: Unit test of the loader and of the link, unit test of the page of the server.
