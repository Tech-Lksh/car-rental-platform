# Frontend Workspace (MERN Setup)

Place your React / Vite / Next.js / Vue / Angular frontend application in this directory when using the **MERN Stack CI** workflow (`.github/workflows/mern-ci.yml`).

## Expected Files

- `frontend/package.json`
- `frontend/package-lock.json` (recommended for `npm ci` and dependency caching)

## How Frontend CI Works

When `frontend/package.json` is present:

1. Installs dependencies (`npm ci` if `package-lock.json` exists, otherwise `npm install`).
2. Runs `npm run test --if-present` (or `vars.FRONTEND_TEST_CMD` if configured).
3. Runs `npm run build --if-present` (or `vars.FRONTEND_BUILD_CMD` if configured).

If `frontend/package.json` does not exist (for example, in a single-package Node.js repository), the `frontend-ci` job skips gracefully without failing.

See [docs/MERN-SETUP.md](../docs/MERN-SETUP.md) for full configuration instructions.
