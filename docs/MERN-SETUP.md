# MERN CI setup

`.github/workflows/mern-ci.yml` detects and tests frontend and backend packages independently. It runs on pushes and pull requests targeting `main`, and on `workflow_dispatch`.

## Detection and priority

Frontend candidates are checked in this order: `frontend/`, `client/`, `web/`, `app/`. Backend candidates are checked in this order: `backend/`, `server/`, `api/`. A candidate is selected only when it is a directory inside the repository and contains `package.json`. Explicit `FRONTEND_DIR` or `BACKEND_DIR` variables override detection and are validated with the same rules. Both resolved directories must be different.

If the repository has a root `package.json` but no valid MERN directories, the workflow succeeds with a Node-only skip message. A repository with neither a root package nor valid overrides fails detection.

## Installation and variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_VERSION` | `20` | Node.js version for both jobs |
| `FRONTEND_DIR` | automatic | Frontend directory override |
| `BACKEND_DIR` | automatic | Backend directory override |
| `FRONTEND_INSTALL_CMD` | lockfile: `npm ci`, otherwise `npm install` | Frontend install command |
| `FRONTEND_TEST_CMD` | `npm test --if-present` | Frontend test command |
| `FRONTEND_BUILD_CMD` | `npm run build --if-present` | Frontend build command |
| `BACKEND_INSTALL_CMD` | lockfile: `npm ci`, otherwise `npm install` | Backend install command |
| `BACKEND_TEST_CMD` | `npm test --if-present` | Backend test command |
| `BACKEND_BUILD_CMD` | `npm run build --if-present` | Backend build command |

When `package-lock.json` exists in a selected directory, CI uses `npm ci` and caches npm using that exact lockfile. Without it, CI uses `npm install` and does not configure npm caching. Frontend and backend jobs start after detection and can run in parallel.

Custom command variables are executed as shell commands for compatibility with project-specific tooling. They must be set only by trusted repository maintainers; do not expose them to untrusted input.

## Security considerations

Absolute paths, repository root, parent-directory traversal, escaping symlinks, missing packages, and same-directory frontend/backend selections are rejected. Workflow permissions are limited to `contents: read`.
