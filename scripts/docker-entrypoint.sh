#!/bin/sh
set -e

echo "──────────────────────────────────────────────"
echo " SocialPilot AI · container bootstrap"
echo "──────────────────────────────────────────────"

echo "→ Applying database migrations…"
npx prisma migrate deploy

if [ "${SEED_DATABASE:-false}" = "true" ]; then
  echo "→ Seeding demo workspace (idempotent)…"
  npx prisma db seed || echo "⚠ Seed skipped or failed (continuing)."
fi

echo "→ Starting: $*"
exec "$@"
