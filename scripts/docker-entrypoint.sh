#!/bin/sh
set -e

echo "──────────────────────────────────────────────"
echo " SocialPilot AI · container bootstrap"
echo "──────────────────────────────────────────────"

# Managed Postgres providers (Neon, Supabase, Render, …) expose a pooled
# endpoint that carries "-pooler" in the hostname. Prisma migrations take a
# PostgreSQL advisory lock, which pooled connections (PgBouncer, transaction
# mode) cannot hold, so `migrate deploy` fails with P1002. A single long-running
# container needs only a handful of connections, so use the direct endpoint for
# both migrations and the app.
case "$DATABASE_URL" in
  *-pooler.*)
    echo "→ Pooled database host detected — switching to the direct endpoint"
    DATABASE_URL=$(printf '%s' "$DATABASE_URL" | sed 's/-pooler\././')
    export DATABASE_URL
    ;;
esac

if [ -z "$DATABASE_URL" ]; then
  echo "✖ DATABASE_URL is not set."
  echo "  Add it in Render → your service → Environment, then redeploy."
  exit 1
fi

# Neon free computes sleep; give the first connection a little more headroom.
case "$DATABASE_URL" in
  *connect_timeout*) ;;
  *\?*) DATABASE_URL="$DATABASE_URL&connect_timeout=30" ;;
  *) DATABASE_URL="$DATABASE_URL?connect_timeout=30" ;;
esac
export DATABASE_URL

# Advisory locks are held with a hard 10s timeout by Prisma. On platforms that
# restart instances aggressively (or when several services share one database)
# a lock left behind by a killed container makes every migration fail with
# P1002. The lock only guards concurrent migrations, and this app owns its
# schema, so it is safe to disable.
export PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1

echo "→ Checking database migration state…"
if npx prisma migrate status > /tmp/migrate-status.log 2>&1; then
  echo "✓ Schema is already up to date — skipping migrate deploy"
else
  echo "… pending migrations (or check failed):"
  tail -n 12 /tmp/migrate-status.log | sed 's/^/    /'
  attempt=1
  while [ "$attempt" -le 4 ]; do
    if npx prisma migrate deploy; then
      break
    fi
    if [ "$attempt" -eq 4 ]; then
      echo "✖ Migrations failed after 4 attempts."
      exit 1
    fi
    echo "… migration attempt $attempt failed, retrying in 5s"
    attempt=$((attempt + 1))
    sleep 5
  done
fi

# Seed when asked, or automatically on a brand-new database (no users yet) so
# the live demo always has working credentials.
needs_seed() {
  if [ "${SEED_DATABASE:-false}" = "true" ]; then
    return 0
  fi
  node -e '
    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();
    prisma.user
      .count()
      .then((count) => process.exit(count === 0 ? 0 : 1))
      .catch(() => process.exit(1));
  '
}

if needs_seed; then
  echo "→ Seeding demo workspace (idempotent)…"
  npx prisma db seed || echo "⚠ Seed skipped or failed (continuing)."
fi

echo "→ Starting: $*"
exec "$@"
