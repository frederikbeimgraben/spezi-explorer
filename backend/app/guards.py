"""The guards of the token exchange and of the log (spec 000114, 000122, 000123)."""

from __future__ import annotations

import logging
import time
from collections import deque
from collections.abc import Callable, MutableMapping
from typing import Final
from urllib.parse import urlsplit

from starlette.types import ASGIApp, Message, Receive, Scope, Send

MAX_BODY_BYTES: Final = 4096
RATE_LIMIT: Final = 10
RATE_WINDOW_SECONDS: Final = 60.0


class BodyLimit:
    """Refuse a request body larger than the limit with 413, before the app reads it.

    A body with `Content-Length` over the limit gets 413 at once. A body without it is read
    into memory up to the limit first, and the app gets it only when it fits (spec 000122).
    """

    def __init__(self, app: ASGIApp, limit: int = MAX_BODY_BYTES) -> None:
        """Wrap an ASGI app.

        Args:
            app: The wrapped app.
            limit: The largest body in bytes.
        """
        self.app = app
        self.limit = limit

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Run the wrapped app, or answer 413."""
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        length = dict(scope["headers"]).get(b"content-length")
        match length:
            case bytes() if not length.isdigit() or int(length) > self.limit:
                await too_large(send)
            case bytes():
                await self.app(scope, receive, send)
            case _:
                await self.buffered(scope, receive, send)

    async def buffered(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Read a body without `Content-Length` up to the limit, then run the app with it."""
        messages: list[Message] = []
        size = 0
        more = True
        while more:
            message = await receive()
            messages.append(message)
            size += len(message.get("body", b""))
            more = message["type"] == "http.request" and bool(message.get("more_body"))
            if size > self.limit:
                await too_large(send)
                return
        replay = iter(messages)

        async def replayed() -> Message:
            return next(replay, None) or await receive()

        await self.app(scope, replayed, send)


async def too_large(send: Send) -> None:
    """Send the answer 413 without a body."""
    await send(
        {
            "type": "http.response.start",
            "status": 413,
            "headers": [(b"content-length", b"0"), (b"cache-control", b"no-store")],
        }
    )
    await send({"type": "http.response.body", "body": b""})


class RateLimit:
    """At most `limit` requests per client in a window of `window` seconds (spec 000123)."""

    def __init__(
        self,
        limit: int = RATE_LIMIT,
        window: float = RATE_WINDOW_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        """Make an empty limit.

        Args:
            limit: The number of requests in one window.
            window: The length of the window in seconds.
            clock: The clock, in seconds.
        """
        self.limit = limit
        self.window = window
        self.clock = clock
        self.seen: MutableMapping[str, deque[float]] = {}

    def wait(self, client: str) -> int:
        """Count a request of a client.

        Args:
            client: The address of the client.

        Returns:
            0 when the request is allowed, else the seconds until the next allowed request.
        """
        now = self.clock()
        times = self.seen.setdefault(client, deque())
        while times and now - times[0] >= self.window:
            times.popleft()
        stale = [
            c for c, t in self.seen.items() if c != client and (not t or now - t[-1] >= self.window)
        ]
        for old in stale:
            del self.seen[old]
        if len(times) >= self.limit:
            return max(1, int(times[0] + self.window - now + 0.999))
        times.append(now)
        return 0


def same_origin(origin: str | None, host: str | None) -> bool:
    """Return True when the `Origin` header names the host of the request (spec 000123).

    Args:
        origin: The `Origin` header, or None.
        host: The `Host` header, or None.

    Returns:
        True for an origin with the same host and port as the request.
    """
    match (origin, host):
        case (str(o), str(h)) if o and h:
            return urlsplit(o).netloc.lower() == h.lower()
        case _:
            return False


class NoQuery(logging.Filter):
    """Remove the query of the path from each line of the access log (spec 000114).

    GitHub sends the code of the login in the query of the redirect, so the log must not hold
    the query.
    """

    def filter(self, record: logging.LogRecord) -> bool:
        """Replace the path argument of uvicorn with the path without its query."""
        match record.args:
            case (addr, method, str(path), *rest):
                record.args = (addr, method, path.split("?", 1)[0], *rest)
            case _:
                pass
        return True


def quiet_access_log(logger: logging.Logger | None = None) -> None:
    """Add the filter `NoQuery` to the access log of uvicorn once.

    Args:
        logger: The logger. The default is `uvicorn.access`.
    """
    target = logger or logging.getLogger("uvicorn.access")
    if not any(isinstance(f, NoQuery) for f in target.filters):
        target.addFilter(NoQuery())
