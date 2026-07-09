# Mini Agent Issue

A Cloudflare-native issue tracker for humans and AI agents.

Mini Agent Issue is built for teams that use agents to plan, implement, and review work. It stores long Markdown requirements, comments, resolution notes, changelogs, labels, and actor attribution in Cloudflare D1/R2, then exposes the same data through a clean web UI and MCP tools.

## Features

- **Cloudflare-native deployment**: Workers + Pages + D1 + R2. No VPS required.
- **Markdown-first issues**: long requirement documents, resolution notes, and implementation changelogs.
- **Agent attribution**: track who created and updated an issue, for example `Ahao`, `claude-code`, `cursor`, or `web-user`.
- **MCP endpoint included**: agents can list, read, create, update, and comment on issues.
- **Statistics dashboard**: status distribution, recent created/closed trend, creator breakdown, and pending issues.
- **Minimal auth model**: a single `AUTH_TOKEN` protects both the web app and APIs.
- **Neutral workbench UI**: React + Base UI + Tailwind, designed as an agent work ledger instead of a colorful toy todo app.

## Architecture

```txt
Browser / Agent
   │
   ├── Cloudflare Pages: React web app
   │      └── VITE_API_BASE → Worker URL
   │
   └── Cloudflare Worker: REST API + MCP
          ├── D1: issues, comments, labels, attachments metadata
          ├── R2: file attachments
          └── Durable Object: optional SSE MCP sessions
```

## Directory structure

```txt
mini-agent-issue/
├── worker/                    # Cloudflare Worker API + MCP server
│   ├── migrations/             # D1 schema
│   ├── src/
│   │   ├── routes/             # REST routes: issues, labels, stats, attachments
│   │   ├── lib/                # auth helpers
│   │   ├── index.ts            # Hono entrypoint
│   │   ├── mcp.ts              # Streamable HTTP MCP endpoint
│   │   └── sse.ts              # optional SSE MCP transport
│   ├── wrangler.toml           # deployment config; database_id must be filled
│   └── wrangler.example.toml   # safe template
├── web/                       # Cloudflare Pages frontend
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── lib/api.ts
│   │   └── index.css
│   ├── .env.example
│   └── package.json
├── scripts/
│   ├── deploy-cloudflare.sh
│   └── deploy-cloudflare.ps1
├── LICENSE
└── README.md
```

## Requirements

- Node.js 18+
- npm 9+
- A Cloudflare account
- Wrangler login:

```bash
npx wrangler login
```

## Fast path: one-command deployment

Clone the repository, login to Cloudflare, then run one script.

### macOS / Linux

```bash
git clone https://github.com/YOUR_NAME/mini-agent-issue.git
cd mini-agent-issue
AUTH_TOKEN="change-me-to-a-long-random-password" bash scripts/deploy-cloudflare.sh
```

### Windows PowerShell

```powershell
git clone https://github.com/YOUR_NAME/mini-agent-issue.git
cd mini-agent-issue
.\scripts\deploy-cloudflare.ps1 -AuthToken "change-me-to-a-long-random-password"
```

The script will:

1. install Worker and Web dependencies;
2. create a D1 database named `mini-agent-issue`;
3. write the generated D1 `database_id` into `worker/wrangler.toml`;
4. create an R2 bucket named `mini-agent-issue-attachments`;
5. apply the D1 schema migration;
6. set the Worker secret `AUTH_TOKEN`;
7. deploy the Worker;
8. write `web/.env` with the Worker URL;
9. build and deploy the Pages frontend.

After deployment, open the Pages URL printed by Wrangler and login with the `AUTH_TOKEN` you provided.

> The scripts are intentionally small and transparent. If anything fails, use the manual deployment steps below.

## Manual deployment

### 1. Install dependencies

```bash
npm --prefix worker install
npm --prefix web install
```

### 2. Create D1 database

```bash
npx wrangler d1 create mini-agent-issue
```

Copy the generated `database_id` into `worker/wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "mini-agent-issue"
database_id = "PASTE_YOUR_DATABASE_ID_HERE"
```

### 3. Create R2 bucket

```bash
npx wrangler r2 bucket create mini-agent-issue-attachments
```

### 4. Apply D1 migration

```bash
npx wrangler d1 execute mini-agent-issue --file=./worker/migrations/0001_init.sql --remote
```

### 5. Set auth secret

```bash
cd worker
npx wrangler secret put AUTH_TOKEN
cd ..
```

Paste a long random password. This is the password used by the web login form and by MCP clients.

### 6. Deploy Worker

```bash
npx wrangler deploy --config worker/wrangler.toml
```

Save the printed Worker URL, for example:

```txt
https://mini-agent-issue.<your-subdomain>.workers.dev
```

### 7. Configure and deploy Pages

```bash
echo "VITE_API_BASE=https://mini-agent-issue.<your-subdomain>.workers.dev" > web/.env
npm --prefix web run build
npx wrangler pages deploy web/dist --project-name=mini-agent-issue
```

Open the Pages URL printed by Wrangler and login with your `AUTH_TOKEN`.

## Local development

Run the Worker locally:

```bash
cd worker
npm install
npm run dev
```

Run the frontend locally:

```bash
cd web
npm install
cp .env.example .env
npm run dev
```

For local D1 development, use:

```bash
cd worker
npm run db:apply:local
```

## REST API

All protected endpoints require:

```http
Authorization: Bearer <AUTH_TOKEN>
```

| Method | Path | Description |
|---|---|---|
| `POST` | `/auth/verify` | verify login token |
| `GET` | `/issues` | list issues; supports `status`, `label`, `q`, `created_by`, `limit`, `offset` |
| `POST` | `/issues` | create issue |
| `GET` | `/issues/:id` | get issue with comments |
| `PATCH` | `/issues/:id` | update issue, labels, status, resolution, changelog, author |
| `DELETE` | `/issues/:id` | delete issue |
| `GET` | `/issues/:id/comments` | list comments |
| `POST` | `/issues/:id/comments` | add comment |
| `GET` | `/labels` | list labels |
| `POST` | `/labels` | create label |
| `GET` | `/stats` | dashboard stats |
| `POST` | `/attachments` | upload attachment to R2 |

## MCP usage

Mini Agent Issue exposes a Streamable HTTP MCP endpoint:

```txt
https://mini-agent-issue.<your-subdomain>.workers.dev/mcp
```

Use this header:

```http
Authorization: Bearer <AUTH_TOKEN>
```

Example MCP config:

```json
{
  "mcpServers": {
    "mini-agent-issue": {
      "url": "https://mini-agent-issue.<your-subdomain>.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_AUTH_TOKEN"
      }
    }
  }
}
```

Available tools:

| Tool | Description |
|---|---|
| `list_issues` | list issues; optional filters: `status`, `label`, `q`, `created_by` |
| `get_issue` | get one issue and its comments |
| `create_issue` | create an issue with Markdown body, resolution, changelog, labels, and actor |
| `update_issue` | update title, body, status, priority, labels, resolution, changelog, author, and actor |
| `add_comment` | add a comment and record the actor |

Actor examples:

```json
{
  "title": "Ship dashboard polish",
  "body": "## Requirement\nImprove the issue dashboard.",
  "labels": ["ui", "dashboard"],
  "actor": "claude-code"
}
```

## Security notes

- Do not commit `.env`, `.dev.vars`, Wrangler local state, API tokens, or real `AUTH_TOKEN` values.
- `AUTH_TOKEN` is a simple single-user auth mechanism. Use a long random value.
- Set `CORS_ORIGIN` in `worker/wrangler.toml` to your Pages origin in production instead of `*` if you want stricter browser access.
- R2 attachments are protected by Worker routes; do not expose the bucket publicly unless you know what you are doing.
- The project is designed for small teams and personal agent workflows, not as a full multi-tenant SaaS authorization system.

## Open-source checklist

Before pushing your fork to GitHub:

```bash
git status
npm --prefix worker run typecheck
npm --prefix web run build
```

Also scan for secrets:

```bash
grep -R "AUTH_TOKEN\|database_id = \"[0-9a-f-]\{36\}\|workers.dev" . --exclude-dir=node_modules --exclude-dir=.wrangler
```

Expected public placeholders are fine; real tokens and account-specific URLs are not.

## License

MIT
