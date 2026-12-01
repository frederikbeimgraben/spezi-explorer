---
id: "000029"
title: The server calls only the token endpoint of GitHub
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests:
  - "backend/tests/test_github.py:test_github_hosts"
implementation:
  - backend/app/github.py
scope:
  - backend
---

# The server calls only the token endpoint of GitHub

The server must send requests only to `https://github.com/login/oauth/access_token`.

Reason: A fixed target stops a request from reaching internal hosts.

Test: Unit test of the HTTP client.
