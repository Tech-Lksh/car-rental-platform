# Node.js CI setup

`.github/workflows/node-ci.yml` runs on pushes and pull requests targeting `main`, and on manual `workflow_dispatch`. It calls the local reusable workflow and, after a successful `main` push, calls the optional Render deployment workflow.

## Reusable inputs

| Input | Default | Description |
| --- | --- | --- |
| `node-version` | `20` | Node.js version passed to setup-node |
| `working-directory` | `.` | Relative package directory inside the repository |
| `install-command` | `npm ci` | Dependency installation shell command |
| `test-command` | `npm test` | Test command; empty skips tests |
| `build-command` | empty | Optional build command |
| `cache-dependency-path` | `<working-directory>/package-lock.json` | Optional lockfile used for npm caching |

The reusable workflow validates the working directory and package file. npm caching is enabled only when the configured or default lockfile exists; otherwise setup-node runs without caching and the supplied install command remains responsible for choosing `npm install` or another strategy.

Example:

```yaml
jobs:
  ci:
    uses: Tech-Lksh/NodeJS-CICD-Template/.github/workflows/reusable-node-ci.yml@main
    with:
      node-version: "22"
      working-directory: "server"
      install-command: "npm ci"
      test-command: "npm test"
      build-command: "npm run build"
```

Inputs containing commands are shell commands and must be controlled by trusted maintainers.

## Local execution

```bash
npm ci
npm test
npm start
```

The included Express starter listens on `PORT` or `5000`, and exposes `/` and `/health`.
