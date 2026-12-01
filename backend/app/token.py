"""The token exchange: the only request that the server sends (spec 000029, 000114)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Final, cast

import httpx

from app.settings import Settings

TOKEN_URL: Final = "https://github.com/login/oauth/access_token"
KEPT_FIELDS: Final = frozenset({"access_token", "token_type", "expires_in", "scope"})


class TokenError(Exception):
    """The base error of the server: the exchange of a code failed."""


@dataclass(frozen=True, slots=True)
class Exchange:
    """The fields that the browser sends for one exchange.

    Attributes:
        code: The code from the redirect of GitHub.
        verifier: The PKCE verifier of the browser.
        redirect_uri: The redirect URI of the authorize request.
    """

    code: str
    verifier: str
    redirect_uri: str


def form(settings: Settings, exchange: Exchange) -> dict[str, str]:
    """Return the form for GitHub: the fields of the browser and the secret.

    Args:
        settings: The settings with the client ID and the client secret.
        exchange: The fields of the browser.

    Returns:
        The form fields.
    """
    return {
        "client_id": settings.client_id,
        "client_secret": settings.client_secret,
        "code": exchange.code,
        "code_verifier": exchange.verifier,
        "redirect_uri": exchange.redirect_uri,
    }


def kept(answer: object) -> dict[str, object]:
    """Return the fields of the answer of GitHub that the browser gets.

    The refresh token stays out (spec 000112).

    Args:
        answer: The JSON answer of GitHub.

    Returns:
        The access token, its type, its lifetime and its scope.

    Raises:
        TokenError: When the answer holds no access token.
    """
    match answer:
        case dict():
            fields = cast("dict[str, object]", answer)
        case _:
            raise TokenError
    match fields.get("access_token"):
        case str(token) if token:
            return {key: value for key, value in fields.items() if key in KEPT_FIELDS}
        case _:
            raise TokenError


async def exchange_code(
    client: httpx.AsyncClient, settings: Settings, exchange: Exchange
) -> dict[str, object]:
    """Exchange a code for a user token at GitHub.

    Args:
        client: The HTTP client.
        settings: The settings with the client ID and the client secret.
        exchange: The fields of the browser.

    Returns:
        The token fields for the browser.

    Raises:
        TokenError: When GitHub refuses the code or cannot be reached.
    """
    try:
        response = await client.post(
            TOKEN_URL,
            data=form(settings, exchange),
            headers={"Accept": "application/json"},
            follow_redirects=False,
        )
        response.raise_for_status()
        return kept(response.json())
    except (httpx.HTTPError, ValueError) as error:
        raise TokenError from error
