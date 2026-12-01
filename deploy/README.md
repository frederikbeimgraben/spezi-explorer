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
| `STATIC_DIR` | `/app/static` | The folder of the built app. |

## GitHub App

The GitHub App needs the permission `Contents: read` and `Metadata: read`, and no other permission. Its callback URL is the root of the host, for example `https://explorer.example.org/`.
