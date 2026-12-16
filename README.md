# NodeJS-CICD-Template

Reusable GitHub Actions workflows for Node.js, Express, and MERN repositories. The template includes a small Express starter application, configurable CI commands, npm caching when lockfiles exist, automatic MERN directory detection, and optional Render deployment.

[![Node.js CI](https://github.com/Tech-Lksh/NodeJS-CICD-Template/actions/workflows/node-ci.yml/badge.svg)](https://github.com/Tech-Lksh/NodeJS-CICD-Template/actions/workflows/node-ci.yml)
[![MERN Stack CI](https://github.com/Tech-Lksh/NodeJS-CICD-Template/actions/workflows/mern-ci.yml/badge.svg)](https://github.com/Tech-Lksh/NodeJS-CICD-Template/actions/workflows/mern-ci.yml)

## Features

- Node.js CI on pushes and pull requests targeting `main`, plus manual runs.
- Reusable inputs for Node version, working directory, install, test, build, and cache paths.
- MERN frontend and backend jobs run independently and in parallel.
- Lockfile-aware `npm ci` / `npm install` fallback and npm caching only when a lockfile exists.
- Optional Render deploy hook after successful Node CI on a push to `main`.
- Least-privilege `contents: read` permissions and repository-bound directory validation.

## Architecture

```mermaid
flowchart TD
  E[Push to main / PR to main / manual run] --> N[Node.js CI]
  E --> M[Detect MERN directories]
  M --> F[Frontend CI]
  M --> B[Backend CI]
  N --> G{Successful push to main?}
  G -->|Yes| R[Render deploy hook]
  G -->|No| S[No deployment]
```

The Node workflow calls `reusable-node-ci.yml`; its successful `main` push calls `render-deploy.yml`. `mern-ci.yml` is independent and safely skips when only a root `package.json` exists.

## Node.js CI

Use `.github/workflows/node-ci.yml` for a standard Node.js repository. To reuse the workflow from another repository:

```yaml
jobs:
  ci:
    uses: Tech-Lksh/NodeJS-CICD-Template/.github/workflows/reusable-node-ci.yml@main
    with:
      node-version: "20"
      working-directory: "."
      install-command: "npm ci"
      test-command: "npm test"
      build-command: ""
```

See [docs/NODEJS-SETUP.md](docs/NODEJS-SETUP.md) for all inputs and local commands.

## MERN CI

The detector selects the first valid directory in priority order:

- Frontend: `frontend/`, `client/`, `web/`, `app/`
- Backend: `backend/`, `server/`, `api/`

Each selected directory must contain `package.json`. Overrides are repository variables and must be relative directories inside the repository. A lockfile uses `npm ci` and npm caching; without one, CI uses `npm install` without cache configuration. A root-only Node.js repository is reported as skipped, including manual MERN runs.

Supported repository variables are `NODE_VERSION`, `FRONTEND_DIR`, `BACKEND_DIR`, `FRONTEND_INSTALL_CMD`, `FRONTEND_TEST_CMD`, `FRONTEND_BUILD_CMD`, `BACKEND_INSTALL_CMD`, `BACKEND_TEST_CMD`, and `BACKEND_BUILD_CMD`. Custom commands are shell commands and must be controlled only by trusted maintainers.

See [docs/MERN-SETUP.md](docs/MERN-SETUP.md).

## Render deployment

Configure a Render Deploy Hook and save it as the repository secret `RENDER_DEPLOY_HOOK_URL`. Deployment is gated on successful Node CI and only occurs for a push to `main`; pull requests and `workflow_dispatch` never deploy. If the secret is missing, the job exits successfully with a skip message. HTTP failures fail the deployment job, while the hook URL is kept out of logs.

See [docs/RENDER-DEPLOYMENT.md](docs/RENDER-DEPLOYMENT.md).

## Starter application

```bash
npm ci
npm test
npm start
```

The Express app serves `GET /` and `GET /health` and reads `PORT` (default `5000`). Tests use Node's built-in test runner and do not call external services.

## Security notes

Directory overrides and reusable workflow working directories are validated as repository-relative paths. Existing directories and package files are resolved and checked for symlinks escaping the repository, and frontend/backend paths cannot resolve to the same location. Shell command variables are intentionally supported for trusted maintainers; do not allow untrusted contributors to control them. Deploy hooks belong in GitHub Secrets, never variables or source files.

## Troubleshooting

- Invalid directory: ensure the override is relative, exists, stays inside the repository, and contains `package.json`.
- Missing lockfile: CI intentionally falls back to `npm install` and disables npm cache setup for that project.
- Tests hanging: configure a non-watch test command with `*_TEST_CMD`.
- Render skipped: confirm the exact `RENDER_DEPLOY_HOOK_URL` Actions secret name.
- Render failed: verify the hook has not been regenerated and inspect the HTTP status reported by `curl`.

## Contributing

Run `npm ci`, `npm test`, and the repository validation checks before opening a pull request. Keep workflow permissions least-privilege, update matching documentation when behavior changes, and never commit secrets or generated dependencies.
