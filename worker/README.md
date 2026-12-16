# JR Terminal CORS Proxy (Cloudflare Worker)

Enables the static Surge deployment (`https://jr-terminal-jpm.surge.sh`) to fetch live **SEC EDGAR XBRL** filings and **Yahoo Finance** quotes directly from the browser.

## Deploy in 3 commands

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

Wrangler will output your Worker URL, e.g. `https://jr-terminal-proxy.<your-subdomain>.workers.dev`.

## Connect to GitHub Actions Auto-Deploy

In your GitHub repository → **Settings → Secrets and variables → Actions → Variables**, add:

- `VITE_PROXY_BASE` = `https://jr-terminal-proxy.<your-subdomain>.workers.dev`

Every push to `main` will automatically build with `VITE_PROXY_BASE` and deploy to Surge.
