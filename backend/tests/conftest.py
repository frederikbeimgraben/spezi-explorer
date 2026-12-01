# pyright: standard

"""Shared fixtures: settings with a built frontend in a temporary folder."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import httpx
import pytest
import respx
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

ORIGIN = {"origin": "http://testserver"}
PAGE = (
    '<html><head><meta name="github-client-id" content="GITHUB_CLIENT_ID">'
    '<meta name="github-app-slug" content="GITHUB_APP_SLUG"></head>'
    '<body><app-root ngCspNonce="CSP_NONCE"></app-root></body></html>'
)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    (tmp_path / "index.html").write_text(PAGE, encoding="utf-8")
    (tmp_path / "main.js").write_text("console.log(1)", encoding="utf-8")
    return Settings(
        client_id="Iv1.client",
        client_secret="the-secret",
        static_dir=tmp_path,
        app_slug="spezi-explorer",
    )


@pytest.fixture
def mock() -> Iterator[respx.MockRouter]:
    with respx.mock(assert_all_called=False) as router:
        yield router


@pytest.fixture
def client(settings: Settings, mock: respx.MockRouter) -> Iterator[TestClient]:
    with TestClient(create_app(settings, httpx.AsyncClient()), headers=ORIGIN) as test_client:
        yield test_client
