# pyright: standard

from __future__ import annotations

from pathlib import Path

from app.settings import DEFAULT_STATIC, from_environment


def test_from_environment(tmp_path: Path) -> None:
    settings = from_environment(
        {"GITHUB_CLIENT_ID": " id ", "GITHUB_CLIENT_SECRET": "s", "STATIC_DIR": str(tmp_path)}
    )
    assert (settings.client_id, settings.client_secret, settings.login) == ("id", "s", True)
    assert settings.static_dir == tmp_path.resolve()


def test_defaults() -> None:
    settings = from_environment({})
    assert settings.login is False
    assert settings.static_dir == DEFAULT_STATIC


def test_app_slug() -> None:
    assert from_environment({"GITHUB_APP_SLUG": " Spezi-Explorer "}).app_slug == "spezi-explorer"
    assert from_environment({"GITHUB_APP_SLUG": '"><script>'}).app_slug == ""
    assert from_environment({}).app_slug == ""
