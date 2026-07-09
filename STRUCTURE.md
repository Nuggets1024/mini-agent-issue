# Project structure

This repository contains two deployable applications:

- `worker/`: Cloudflare Worker API, D1/R2 integration, and MCP endpoints.
- `web/`: React + Vite frontend deployed to Cloudflare Pages.

Shared deployment scripts live in `scripts/`. The repository intentionally avoids committing local Wrangler state, `.env` files, generated builds, or real Cloudflare resource identifiers.
