"""The configuration of the server, read only from the environment (spec 000030, 000036).

- `GITHUB_CLIENT_ID`: the client ID of the GitHub App.
- `GITHUB_CLIENT_SECRET`: the client secret of the GitHub App.
- `GITHUB_APP_SLUG`: the slug of the GitHub App for the link to its installation (spec 000125).
- `STATIC_DIR`: the folder of the built frontend. The default is `static` beside `app/`.
"""

from __future__ import annotations

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

DEFAULT_STATIC = Path(__file__).resolve().parent.parent / "static"


@dataclass(frozen=True, slots=True)
class Settings:
    """The values of the environment that the server uses.

    Attributes:
        client_id: The client ID of the GitHub App, or an empty text without a login.
        client_secret: The client secret of the GitHub App, or an empty text.
        static_dir: The folder of the built frontend.
        app_slug: The slug of the GitHub App, or an empty text without the link.
    """

    client_id: str
    client_secret: str
    static_dir: Path
    app_slug: str = ""

    @property
    def login(self) -> bool:
        """Return True when the server can exchange a code for a token."""
        return bool(self.client_id and self.client_secret)


def from_environment(environ: Mapping[str, str] | None = None) -> Settings:
    """Return the settings from the environment.

    Args:
        environ: The environment. The default is `os.environ`.

    Returns:
        The settings.
    """
    env = os.environ if environ is None else environ
    return Settings(
        client_id=env.get("GITHUB_CLIENT_ID", "").strip(),
        client_secret=env.get("GITHUB_CLIENT_SECRET", "").strip(),
        static_dir=Path(env.get("STATIC_DIR") or DEFAULT_STATIC).resolve(),
        app_slug=slug(env.get("GITHUB_APP_SLUG", "")),
    )


def slug(value: str) -> str:
    """Return the slug of a GitHub App, or an empty text for a value that is no slug.

    Args:
        value: The value of the variable.

    Returns:
        The slug in lower case, or an empty text.
    """
    text = value.strip().lower()
    return text if re.fullmatch(r"[a-z0-9][a-z0-9-]{0,99}", text) else ""
