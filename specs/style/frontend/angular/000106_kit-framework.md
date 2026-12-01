---
id: "000106"
title: The frontend frame is the app-shell of the ui-kit
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/config.spec.ts:config.railPaths"
  - "frontend/src/app/config.spec.ts:config.logIn"
  - "frontend/src/app/routes.spec.ts:routes.railLink"
implementation:
  - frontend/src/main.ts
  - frontend/src/app/config.ts
  - frontend/src/app/app.ts
  - frontend/src/app/routes.ts
scope:
  - frontend
---


# The frontend frame is the app-shell of the ui-kit

The frontend must show its pages in the `app-shell` of the ui-kit, with one frame component of the app. The frame must be `rail` also without a login. The rail must have the entries `Specs`, `References`, `Issues` and `Structures`. The rail must have the view settings menu of the ui-kit with `Dark`, `Contrast`, `Very high contrast`, `Less motion`, `Less transparency` and `Reset`. The browser must keep the choice. After a login, the foot of the rail must show the login name, the avatar of GitHub and `Log out`. Without a login, it must show `Log in`.

Reason: All apps on the ui-kit have the same frame, and a change of the kit reaches every app.

Test: Unit test of the frame component.
