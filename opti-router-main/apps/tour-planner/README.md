# Tour Planner App

Astro + React app deployed to Cloudflare Workers. Data comes from the D1 database defined in `apps/tour-planner/wrangler.toml`, with migrations stored in `packages/tour-planner-db/migrations`.

## Prerequisites

- Bun
- Wrangler (installed via workspace devDependencies)

## Local Development

```bash
bun install
bun dev
```

Cloudflare local worker:

```bash
bun cf:dev
```

## Database

- Migrations live in `packages/tour-planner-db/migrations`.
- Apply migrations from the repo root:

```bash
bun db:migrate
# or
bun db:migrate:local
```

- Seed data (requires `DB_URL` or `SQLITE_PATH`/`LIBSQL_URL` for SQLite/libSQL):

```bash
bun db:seed
```

## Build and Deploy

```bash
bun run build
bun cf:deploy
```
