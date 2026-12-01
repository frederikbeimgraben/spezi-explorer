"""The HTTP server: the built frontend and the token exchange on one port.

The server has no session, no cookie and no store of users (spec 000028). It accepts only
`GET` and `HEAD`, and `POST` on `/api/token` (spec 000027). The token exchange refuses a large
body, a different origin and too many requests of one client (spec 000122, 000123).
"""

from __future__ import annotations

from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Final

import httpx
from fastapi import Body, FastAPI, Request, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse

from app.csp import new_nonce, page, policy
from app.guards import BodyLimit, RateLimit, quiet_access_log, same_origin
from app.settings import Settings, from_environment
from app.token import Exchange, TokenError, exchange_code

READ_METHODS: Final = frozenset({"GET", "HEAD"})
TOKEN_PATH: Final = "/api/token"
SECURITY_HEADERS: Final = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
}


def allowed(method: str, path: str) -> bool:
    """Return True for a method and a path that the server accepts (spec 000027)."""
    return method in READ_METHODS or (method == "POST" and path == TOKEN_PATH)


def static_file(static: Path, rest: str) -> Path | None:
    """Return the built file of a path, or None for a path that is no file below `static`.

    A path that the file system refuses, for example with a NUL byte or a name that is too
    long, is no file.

    Args:
        static: The folder of the built frontend.
        rest: The path of the request without the first `/`.

    Returns:
        The file, or None.
    """
    try:
        target = (static / rest).resolve()
        return target if rest and target.is_relative_to(static) and target.is_file() else None
    except (OSError, ValueError):
        return None


def create_app(
    settings: Settings | None = None,
    client: httpx.AsyncClient | None = None,
    limit: RateLimit | None = None,
) -> FastAPI:
    """Return the app. Tests give their own settings, HTTP client and rate limit.

    Args:
        settings: The settings. The default comes from the environment.
        client: The HTTP client for the token exchange.
        limit: The rate limit of the token exchange (spec 000123).

    Returns:
        The app.
    """
    config = settings or from_environment()
    static = config.static_dir
    rate = limit or RateLimit()
    quiet_access_log()
    state: dict[str, httpx.AsyncClient] = {}

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncGenerator[None]:
        match client:
            case None:
                async with httpx.AsyncClient(timeout=httpx.Timeout(15.0)) as own:
                    state["client"] = own
                    yield
            case given:
                state["client"] = given
                yield

    app = FastAPI(
        title="spezi-explorer",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(BodyLimit)

    @app.middleware("http")
    async def token_guard(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        if request.method != "POST" or request.url.path != TOKEN_PATH:
            return await call_next(request)
        if not same_origin(request.headers.get("origin"), request.headers.get("host")):
            return JSONResponse({"detail": "Forbidden"}, status_code=403)
        wait = rate.wait(request.client.host if request.client else "")
        return (
            await call_next(request)
            if wait == 0
            else JSONResponse(
                {"detail": "Too Many Requests"},
                status_code=429,
                headers={"Retry-After": str(wait)},
            )
        )

    @app.middleware("http")
    async def guard(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = (
            await call_next(request)
            if allowed(request.method, request.url.path)
            else JSONResponse(
                {"detail": "Method Not Allowed"},
                status_code=405,
                headers={"Allow": "GET, HEAD"},
            )
        )
        response.headers.update(SECURITY_HEADERS)
        response.headers.setdefault("Content-Security-Policy", policy(new_nonce()))
        return response

    @app.post(TOKEN_PATH)
    async def token(
        code: Annotated[str, Body(min_length=1, max_length=512)],
        verifier: Annotated[str, Body(min_length=43, max_length=128)],
        redirect_uri: Annotated[str, Body(min_length=1, max_length=2048)],
    ) -> Response:
        if not config.login:
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        try:
            fields = await exchange_code(
                state["client"], config, Exchange(code, verifier, redirect_uri)
            )
        except TokenError:
            return JSONResponse({"detail": "Bad Gateway"}, status_code=502)
        return JSONResponse(fields)

    @app.api_route("/api/{rest:path}", methods=["GET", "HEAD"])
    async def api_not_found(rest: str) -> Response:
        return JSONResponse({"detail": "Not Found"}, status_code=404)

    @app.api_route("/{rest:path}", methods=["GET", "HEAD"])
    async def frontend(rest: str) -> Response:
        """Serve a built file, or `index.html` for a route of the app."""
        target = static_file(static, rest)
        index = static / "index.html"
        match (target, index.is_file()):
            case (Path() as found, _):
                return FileResponse(found)
            case (None, False):
                return JSONResponse({"detail": "Not Found"}, status_code=404)
            case _:
                nonce = new_nonce()
                return HTMLResponse(
                    page(
                        index.read_text(encoding="utf-8"), nonce, config.client_id, config.app_slug
                    ),
                    headers={"Content-Security-Policy": policy(nonce)},
                )

    return app


app = create_app()
