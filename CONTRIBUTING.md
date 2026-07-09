# Contributing

Thanks for considering a contribution.

## Development

```bash
npm --prefix worker install
npm --prefix web install
npm --prefix worker run typecheck
npm --prefix web run build
```

## Style

- Keep the UI neutral and workbench-like.
- Avoid gradients, decorative emoji, and colorful cards.
- Prefer explicit actor fields when an agent mutates data.
- Keep Cloudflare deployment first-class: Workers, Pages, D1, and R2.

## Security

Never commit Cloudflare API tokens, account IDs, real `AUTH_TOKEN` values, `.env`, `.dev.vars`, `.wrangler/`, or database backups.
