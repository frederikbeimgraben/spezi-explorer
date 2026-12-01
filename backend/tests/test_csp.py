# pyright: standard

from __future__ import annotations

from app.csp import CONNECT_HOSTS, IMAGE_HOSTS, page, policy


def test_no_third_party() -> None:
    directives = dict(part.split(" ", 1) for part in policy("n").split("; "))
    assert directives["connect-src"].split() == ["'self'", *CONNECT_HOSTS]
    assert directives["img-src"].split() == ["'self'", *IMAGE_HOSTS]
    assert directives["script-src"] == "'self'"
    assert directives["font-src"] == "'self'"
    assert directives["default-src"] == "'none'"


def test_page_marks() -> None:
    assert page("CSP_NONCE GITHUB_CLIENT_ID", "abc", "") == "abc "
