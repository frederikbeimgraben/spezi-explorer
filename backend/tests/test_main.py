# pyright: standard

from __future__ import annotations

import json
from pathlib import Path

import httpx
import pytest
import respx
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings
from app.token import TOKEN_URL
from tests.conftest import ORIGIN

EXCHANGE = {"code": "abc", "verifier": "v" * 43, "redirect_uri": "https://x.test/"}


def test_read_only(client: TestClient) -> None:
    for method in ("POST", "PUT", "PATCH", "DELETE"):
        assert client.request(method, "/").status_code == 405
        assert client.request(method, "/api/other").status_code == 405
    for method in ("PUT", "PATCH", "DELETE"):
        assert client.request(method, "/api/token").status_code == 405
    assert client.get("/").status_code == 200
    assert client.head("/main.js").status_code == 200


def test_no_cookie(client: TestClient, mock: respx.MockRouter) -> None:
    mock.post(TOKEN_URL).respond(json={"access_token": "t", "token_type": "bearer"})
    responses = [client.get("/"), client.get("/main.js"), client.post("/api/token", json=EXCHANGE)]
    assert all("set-cookie" not in r.headers for r in responses)


def test_token_exchange(client: TestClient, mock: respx.MockRouter) -> None:
    route = mock.post(TOKEN_URL).respond(
        json={
            "access_token": "ghu_x",
            "token_type": "bearer",
            "expires_in": 28800,
            "refresh_token": "ghr_y",
            "refresh_token_expires_in": 15897600,
        }
    )
    response = client.post("/api/token", json=EXCHANGE)
    assert response.status_code == 200
    assert response.json() == {"access_token": "ghu_x", "token_type": "bearer", "expires_in": 28800}
    sent = dict(httpx.QueryParams(route.calls.last.request.content.decode()))
    assert sent == {
        "client_id": "Iv1.client",
        "client_secret": "the-secret",
        "code": "abc",
        "code_verifier": "v" * 43,
        "redirect_uri": "https://x.test/",
    }


def test_token_refused(client: TestClient, mock: respx.MockRouter) -> None:
    mock.post(TOKEN_URL).respond(json={"error": "bad_verification_code"})
    assert client.post("/api/token", json=EXCHANGE).status_code == 502
    mock.post(TOKEN_URL).respond(500)
    assert client.post("/api/token", json=EXCHANGE).status_code == 502
    mock.post(TOKEN_URL).mock(side_effect=httpx.ConnectError("down"))
    assert client.post("/api/token", json=EXCHANGE).status_code == 502


def test_token_bad_body(client: TestClient) -> None:
    assert client.post("/api/token", json={"code": "abc"}).status_code == 422
    assert client.post("/api/token", json=EXCHANGE | {"verifier": "short"}).status_code == 422


def test_token_without_login(mock: respx.MockRouter, settings: Settings) -> None:
    bare = Settings(client_id="", client_secret="", static_dir=settings.static_dir)
    with TestClient(create_app(bare, httpx.AsyncClient()), headers=ORIGIN) as test_client:
        assert test_client.post("/api/token", json=EXCHANGE).status_code == 404


def test_token_server_only(client: TestClient, mock: respx.MockRouter) -> None:
    mock.post(TOKEN_URL).respond(json={"access_token": "t"})
    bodies = [
        client.get("/").text,
        client.get("/specs").text,
        client.get("/main.js").text,
        client.post("/api/token", json=EXCHANGE).text,
        client.get("/api/x").text,
    ]
    assert all("the-secret" not in body for body in bodies)


def test_github_hosts(client: TestClient, mock: respx.MockRouter) -> None:
    mock.post(TOKEN_URL).respond(json={"access_token": "t"})
    client.get("/")
    client.post("/api/token", json=EXCHANGE)
    assert [str(call.request.url) for call in mock.calls] == [TOKEN_URL]


def test_frontend_routes(client: TestClient) -> None:
    page = client.get("/github.com/o/r@abc/specs:000001")
    assert page.status_code == 200
    assert 'content="Iv1.client"' in page.text
    assert 'content="spezi-explorer"' in page.text
    assert client.get("/main.js").text == "console.log(1)"
    assert client.get("/api/missing").status_code == 404


def test_no_frontend(mock: respx.MockRouter, tmp_path: Path) -> None:
    bare = Settings(client_id="", client_secret="", static_dir=tmp_path)
    with TestClient(create_app(bare, httpx.AsyncClient())) as test_client:
        assert test_client.get("/").status_code == 404


@pytest.mark.parametrize("path", ["/", "/specs", "/main.js", "/api/x"])
def test_csp_on_each_response(client: TestClient, path: str) -> None:
    policy = client.get(path).headers["content-security-policy"]
    assert "script-src 'self';" in policy
    assert "unsafe-inline" not in policy
    assert "unsafe-eval" not in policy


def test_page_nonce_matches_header(client: TestClient) -> None:
    first, second = client.get("/"), client.get("/")
    nonce = first.headers["content-security-policy"].split("'nonce-")[1].split("'")[0]
    assert f'ngCspNonce="{nonce}"' in first.text
    assert nonce not in second.text
    assert "CSP_NONCE" not in first.text


def test_kept_fields_are_json(client: TestClient, mock: respx.MockRouter) -> None:
    mock.post(TOKEN_URL).respond(json={"access_token": "t", "scope": ""})
    assert json.loads(client.post("/api/token", json=EXCHANGE).text) == {
        "access_token": "t",
        "scope": "",
    }
