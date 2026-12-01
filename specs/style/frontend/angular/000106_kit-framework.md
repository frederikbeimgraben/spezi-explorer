---
id: "000106"
title: The frontend runs on the ui-kit framework
kind: style
status: draft
owner: frederikbeimgraben
updated: 2026-12-01
implementation:
  - frontend/src/main.ts
  - frontend/src/app/config.ts
  - frontend/src/app/app.ts
  - frontend/src/app/routes.ts
scope:
  - frontend
---

# The frontend runs on the ui-kit framework

The frontend must start the ui-kit framework with `provideFramework`. It must show the `app-framework-shell`. Every list page must be a `app-list-detail-screen`. Every detail must be a `app-detail-screen`. After the login, the shell must show the rail with the person: the login name, the avatar of GitHub and `Abmelden`. Without a login, the rail must show `Anmelden`.

Reason: STUPA-Workflow builds its pages on the same framework (ui-kit 002200), so both apps look and behave the same, and a kit change reaches both.

Test: Review.
