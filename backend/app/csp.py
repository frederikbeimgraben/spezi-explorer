"""The Content-Security-Policy of each page (spec 000040, 000119)."""

from __future__ import annotations

import secrets
from typing import Final

NONCE_MARK: Final = "CSP_NONCE"
CLIENT_ID_MARK: Final = "GITHUB_CLIENT_ID"
APP_SLUG_MARK: Final = "GITHUB_APP_SLUG"
CONNECT_HOSTS: Final = (
    "https://api.github.com",
    "https://raw.githubusercontent.com",
    "https://gitlab.com",
    "https://codeberg.org",
)
IMAGE_HOSTS: Final = ("https://avatars.githubusercontent.com",)


def new_nonce() -> str:
    """Return a new random nonce for one response."""
    return secrets.token_urlsafe(18)


def policy(nonce: str) -> str:
    """Return the value of the header `Content-Security-Policy`.

    Scripts come only from the own host. Styles come from the own host, and the style tags
    of Angular carry the nonce. No directive allows `unsafe-inline` or `unsafe-eval`.

    Args:
        nonce: The nonce of the response.

    Returns:
        The policy.
    """
    return "; ".join(
        (
            "default-src 'none'",
            "script-src 'self'",
            f"style-src 'self' 'nonce-{nonce}'",
            "font-src 'self'",
            " ".join(("connect-src 'self'", *CONNECT_HOSTS)),
            " ".join(("img-src 'self'", *IMAGE_HOSTS)),
            "manifest-src 'self'",
            "base-uri 'self'",
            "form-action 'none'",
            "frame-ancestors 'none'",
        )
    )


def page(template: str, nonce: str, client_id: str, app_slug: str = "") -> str:
    """Return `index.html` with the nonce, the client ID and the slug of the GitHub App.

    Args:
        template: The built `index.html`.
        nonce: The nonce of the response.
        client_id: The client ID, or an empty text without a login.
        app_slug: The slug of the GitHub App, or an empty text (spec 000125).

    Returns:
        The page.
    """
    return (
        template.replace(NONCE_MARK, nonce)
        .replace(CLIENT_ID_MARK, client_id)
        .replace(APP_SLUG_MARK, app_slug)
    )
