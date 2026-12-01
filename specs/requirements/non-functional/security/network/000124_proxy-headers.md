---
id: "000124"
title: The server trusts proxy headers only from the proxy
kind: non-functional
status: approved
owner: frederikbeimgraben
updated: 2026-12-01
tests: []
implementation:
  - deploy/Dockerfile
  - deploy/README.md
scope:
  - deploy
---

# The server trusts proxy headers only from the proxy

The server must take the client address from `X-Forwarded-For` only when the request comes from an address in the variable `FORWARDED_ALLOW_IPS`. The default is `127.0.0.1`. The server must not trust the headers from all addresses.

Reason: The rate limit (spec 000123) counts the requests per client address. When the server trusts the header from all addresses, a client can send a different address in each request and the limit has no effect.

Test: Manual test behind the proxy: a request with a false `X-Forwarded-For` from an address that is not in the list counts for the real address.
