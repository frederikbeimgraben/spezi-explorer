# pyright: standard

"""The guards of the token exchange, of the static files and of the log."""

from __future__ import annotations

import logging
from collections.abc import Iterator

import httpx
import pytest
import respx
from fastapi.testclient import TestClient

from app.guards import MAX_BODY_BYTES, NoQuery, RateLimit, quiet_access_log, same_origin
from app.main import create_app
from app.settings import Settings
from app.token import TOKEN_URL
from tests.conftest import ORIGIN

EXCHANGE = {"code": "abc", "verifier": "v" * 43, "redirect_uri": "https://x.test/"}
HEADERS = ("content-security-policy", "x-content-type-options", "referrer-policy", "cache-control")


def test_body_limit(client: TestClient, mock: respx.MockRouter) -> None:
    route = mock.post(TOKEN_URL).respond(json={"access_token": "t"})
    big = b"x" * (MAX_BODY_BYTES + 1)
    declared = client.post("/api/token", content=big, headers={"content-type": "application/json"})

    def chunks() -> Iterator[bytes]:
        yield b"x" * MAX_BODY_BYTES
        yield b"x"

    streamed = client.post(
        "/api/token", content=chunks(), headers={"content-type": "application/json"}
    )
    assert [declared.status_code, streamed.status_code] == [413, 413]
    assert not route.called


def test_origin(client: TestClient, mock: respx.MockRouter) -> None:
    route = mock.post(TOKEN_URL).respond(json={"access_token": "t"})
    other = client.post("/api/token", json=EXCHANGE, headers={"origin": "https://evil.test"})
    assert other.status_code == 403
    assert not route.called
    assert same_origin("https://specs.example:8443", "specs.example:8443")
    assert not same_origin(None, "specs.example")
    assert not same_origin("https://specs.example", None)
    assert not same_origin("https://a.example", "b.example")


def test_rate_limit(settings: Settings, mock: respx.MockRouter) -> None:
    mock.post(TOKEN_URL).respond(json={"access_token": "t"})
    now = [0.0]
    limit = RateLimit(limit=2, window=60.0, clock=lambda: now[0])
    with TestClient(create_app(settings, httpx.AsyncClient(), limit), headers=ORIGIN) as client:
        codes = [client.post("/api/token", json=EXCHANGE).status_code for _ in range(3)]
        assert codes == [200, 200, 429]
        assert client.post("/api/token", json=EXCHANGE).headers["retry-after"] == "60"
        now[0] = 61.0
        assert client.post("/api/token", json=EXCHANGE).status_code == 200
    assert limit.wait("other") == 0
    now[0] = 200.0
    limit.wait("third")
    assert set(limit.seen) == {"third"}


BROKEN = ["/%00", "/" + "a" * 300, "/..%2f..%2fetc%2fpasswd", "//etc/passwd"]


@pytest.mark.parametrize("path", BROKEN)
def test_broken_paths(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert response.status_code == 200
    assert "app-root" in response.text
    assert all(h in response.headers for h in HEADERS)


def test_headers_on_refusals(client: TestClient) -> None:
    responses = [
        client.request("OPTIONS", "/api/token"),
        client.put("/api/token"),
        client.post("/api/token", json={"code": "abc"}),
        client.post("/api/token", content="code=abc", headers={"content-type": "text/plain"}),
        client.post("/api/token", content=b"x" * (MAX_BODY_BYTES + 1)),
        client.post("/api/token", json=EXCHANGE, headers={"origin": "https://evil.test"}),
    ]
    assert [r.status_code for r in responses] == [405, 405, 422, 422, 413, 403]
    assert all(h in r.headers for r in responses for h in HEADERS)


def test_no_code_in_log() -> None:
    logger = logging.getLogger("test.access")
    quiet_access_log(logger)
    quiet_access_log(logger)
    record = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        "",
        0,
        '%s - "%s %s HTTP/%s" %d',
        ("1.2.3.4:5", "GET", "/?code=SECRET&state=s", "1.1", 200),
        None,
    )
    assert [f for f in logger.filters if isinstance(f, NoQuery)][0].filter(record)
    assert "SECRET" not in record.getMessage()
    assert len([f for f in logger.filters if isinstance(f, NoQuery)]) == 1
    other = logging.LogRecord("x", logging.INFO, "", 0, "plain", None, None)
    assert NoQuery().filter(other)
