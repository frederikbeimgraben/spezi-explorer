# Spezi Explorer

A read-only web app that shows the specs of a [spezi](https://github.com/frederikbeimgraben/spezi) project at any branch, tag or commit, with their references, their issues and their structures. It opens each public repository on `github.com`, `gitlab.com` and `codeberg.org`. With the login of the user, it also opens the private repositories on `github.com` that the user can read.

The browser reads the forge directly and runs a TypeScript port of `spezi check` and `spezi list`. The server only serves the app and sends the login code of GitHub to the token endpoint, because the client secret must stay on the server.

The rules of the app are in [specs/](specs/README.md).

## Layout

| Path | What it holds |
| --- | --- |
| `frontend/` | The Angular 22 app. It includes the ui-kit as the submodule `frontend/vendor/ui-kit`. |
| `frontend/src/app/spezi/` | The port of `spezi check` and `spezi list`. |
| `frontend/src/app/source/` | The clients of the forges, the loader, the cache and the login. |
| `backend/` | The server: Python 3.13, FastAPI. It serves the app with a strict CSP and `POST /api/token`. |
| `deploy/` | The container and how to run it. |
| `scripts/parity/` | The CI job that compares the port with spezi. |
| `scripts/check_styles.py` | The check that the frontend has no styles of its own. |

## Develop

```sh
git submodule update --init

cd frontend
npm ci
npm start            # http://localhost:4200, /api goes to port 8000

cd backend           # only for the login
python3.13 -m venv .venv && .venv/bin/pip install -e '.[dev]'
GITHUB_CLIENT_ID=<id> GITHUB_CLIENT_SECRET=<secret> .venv/bin/uvicorn app.main:app --port 8000
```

## Checks

- `nix run github:frederikbeimgraben/spezi -- check`
- `python3 scripts/check_styles.py`
- `scripts/parity/run.sh`
- `backend/`: `ruff check .`, `ruff format --check .`, `basedpyright`, `pytest --cov`
- `frontend/`: `npm run typecheck`, `npx jest --coverage`, `npm run build`

## License

GPL-3.0-or-later, see [LICENSE](LICENSE).
