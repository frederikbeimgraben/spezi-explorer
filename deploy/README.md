# Deploy

The explorer runs as one container (`deploy/Dockerfile`). The container serves the app and `POST /api/token` on port 8000 and has no state on disk. The browser reads the forges directly, so the server makes no request to a forge except the token request of the login.

```sh
git submodule update --init
docker build -f deploy/Dockerfile -t spezi-explorer .
docker run --rm -p 8000:8000 -e GITHUB_CLIENT_ID=<id> -e GITHUB_CLIENT_SECRET=<secret> spezi-explorer
```

## Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | none | Optional. The client ID of the read-only GitHub App. Without it, the app has no login and opens only public repositories. |
| `GITHUB_CLIENT_SECRET` | none | The client secret of the GitHub App. The server sends it only to the token endpoint of GitHub and never to the browser. |
| `GITHUB_APP_SLUG` | none | The slug of the GitHub App, the last part of `https://github.com/apps/<slug>`. With it, the message for a repository without access links to the installation of the app (spec 000125). |
| `STATIC_DIR` | `/app/static` | The folder of the built app. |
| `FORWARDED_ALLOW_IPS` | `127.0.0.1` | The addresses of the reverse proxy. uvicorn takes the client address from `X-Forwarded-For` only from these addresses. The rate limit of the login counts by this address. |

## Reverse proxy

- Keep the `Host` header of the browser. `POST /api/token` compares it with the `Origin` header and refuses a different origin.
- Do not log the query of a request. After the login, GitHub sends the code in the query of `/`. The server removes the query from its own access log.
- Set `FORWARDED_ALLOW_IPS` to the address of the proxy, never to `*`.
- The server refuses a body over 4 KB and allows 10 token requests per client in 60 seconds. A limit in the proxy as well does no harm.

## GitHub App

The GitHub App needs the permission `Contents: read` and `Metadata: read`, and no other permission. Its callback URL is the root of the host, for example `https://explorer.example.org/`. Keep "Expire user authorization tokens" on (spec 000112), turn the webhook off, and allow the installation on any account.
