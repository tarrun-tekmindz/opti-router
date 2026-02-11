# tour-planner-db

Database package containing Drizzle schema, migrations, and seed utilities used by the app.

## Contents

- Drizzle schema and db helpers in `src/`.
- Migrations in `migrations/` (used by the app's `wrangler.toml`).

## Scripts

```bash
# Generate Drizzle artifacts
bun --filter ./packages/tour-planner-db db:generate

# Seed data (requires DB_URL or SQLITE_PATH/LIBSQL_URL)
bun --filter ./packages/tour-planner-db db:seed
```
