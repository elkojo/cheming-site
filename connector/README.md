# AI Connector

MCP server for Cheming.Site on Cloudflare Workers. `worker.ts` is a thin shell; the actions are in `../src/lib/run/connector.ts`, the calculations in `../src/lib/calc` (the same code as the site).

- `npm ci && npm run dev`: runs it on http://localhost:8788/mcp
- `npm run check`: builds it without publishing
- `node check.mjs http://localhost:8788/mcp`: asks a running connector two questions and compares the answers

Every push to main publishes it (`.github/workflows/deploy.yml`), once the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set.
