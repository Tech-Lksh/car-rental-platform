# Backend Workspace (MERN Setup)

Place your Express / Node.js backend application in this directory when using the **MERN Stack CI** workflow (`.github/workflows/mern-ci.yml`).

## Expected Files

- `backend/package.json`
- `backend/package-lock.json` (recommended for `npm ci` and dependency caching)

## How Backend CI Works

When `backend/package.json` is present:

1. Installs dependencies (`npm ci` if `package-lock.json` exists, otherwise `npm install`).
2. Runs `npm run test --if-present` (or `vars.BACKEND_TEST_CMD` if configured).
3. Runs `npm run build --if-present` (or `vars.BACKEND_BUILD_CMD` if configured).

If `backend/package.json` does not exist (for example, in a single-package Node.js repository), the `backend-ci` job skips gracefully without failing.

See [docs/MERN-SETUP.md](../docs/MERN-SETUP.md) for full configuration instructions.
