---
id: "000043"
title: The server is Python with FastAPI
kind: style
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
implementation:
  - backend/pyproject.toml
scope:
  - backend
---

# The server is Python with FastAPI

The server must use Python 3.13 and FastAPI. It must pass `ruff check` and `basedpyright` in
strict mode.

Reason: The backend is small, and FastAPI gives typed requests with little code. The strict checks find type errors before a run.

Test: CI.
