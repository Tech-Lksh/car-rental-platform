# Render deployment

The reusable `render-deploy.yml` workflow triggers a Render Deploy Hook after Node.js CI succeeds. The caller restricts deployment to a push on `main`; pull requests and manual workflow runs never deploy. This condition is a workflow restriction, not configured GitHub branch protection.

## Setup

1. Create or open a Render Web Service connected to the repository.
2. Configure its build command (`npm ci` or `npm install`) and start command (`npm start`).
3. In Render, open **Settings > Build & Deploy > Deploy Hook** and copy the hook URL.
4. In GitHub, open **Settings > Secrets and variables > Actions > Secrets**, create `RENDER_DEPLOY_HOOK_URL`, and paste the URL.
5. Disable Render Auto-Deploy if GitHub Actions should be the only deployment trigger.

The URL is passed through an environment variable and `curl` suppresses response output; the URL is never echoed. HTTP failures fail the deployment job. If the secret is absent, the job prints a skip message and succeeds.

## Troubleshooting

- A skip means the exact `RENDER_DEPLOY_HOOK_URL` Actions secret is absent or empty.
- A failed HTTP request usually means the hook was revoked or regenerated; copy the current hook again.
- Deployment does not happen for pull requests, manual runs, or failed Node CI by design.
- Check the Render service's deploy logs after a successful hook request.
