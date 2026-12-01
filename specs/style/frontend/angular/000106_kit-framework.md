---
id: "000106"
title: The frontend frame is the app-shell of the ui-kit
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


# The frontend frame is the app-shell of the ui-kit

The frontend must show its pages in the `app-shell` of the ui-kit, with one frame component of the app, as STUPA-Workflow does. The frame must be `rail` also without a login. The rail must have the entries `Specs`, `References`, `Issues` and `Structures`. The rail must have the display menu of the ui-kit with `Dark`, `Contrast`, `Very high contrast`, `Less motion`, `Less transparency` and `Reset`, and the browser must keep the choice. At the foot of the rail, the account part must show the login name, the avatar of GitHub and `Log out` after a login, and `Log in` without a login.

Reason: The explorer looks and behaves like STUPA-Workflow, and a change of the kit reaches both apps.

Test: Unit test of the frame component.
