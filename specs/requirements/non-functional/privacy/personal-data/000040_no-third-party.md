---
id: "000040"
title: The browser loads only from the forges
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "frontend/src/app/app.spec.ts:noThirdParty"
implementation:
  - frontend/src/index.html
scope:
  - frontend
---

# The browser loads only from the forges

The page must not load scripts or fonts from a different host. It must send requests only to its own host, `api.github.com`, `raw.githubusercontent.com`, `github.com/login/oauth/authorize`, `gitlab.com` and `codeberg.org`. It must load images only from its own host and from `avatars.githubusercontent.com`.

Reason: A request to a different host tells that host who reads the specs.

Test: Unit test of the Content-Security-Policy (spec 000119).
