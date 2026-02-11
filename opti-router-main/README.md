# Tour Planner Monorepo

Monorepo containing the Tour Planner app, backend API, and shared packages.

## Apps

- `apps/tour-planner`: Astro + React app deployed to Cloudflare Workers (D1 database).
- `apps/tour-planner-api`: FastAPI backend for optimization workflows.

## Packages

- `packages/tour-planner-db`: Drizzle schema, migrations, and seed utilities.
- `packages/elements`: Shared UI components (currently minimal).

## Quick Start

```bash
bun install
bun --filter ./apps/tour-planner dev
```

## Database Workflow

```bash
# Generate Drizzle files
bun db:generate

# Apply D1 migrations (uses app wrangler config)
bun db:migrate

# Seed data (requires DB_URL or SQLITE_PATH/LIBSQL_URL)
bun db:seed
```

## Useful Commands

```bash
bun --filter ./apps/tour-planner cf:dev
bun --filter ./apps/tour-planner-api dev
```
