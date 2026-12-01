#!/usr/bin/env bash
# Regenerates state-manager/src/database/schema.sql from the Alembic migrations.
# Applies all migrations to a temporary Postgres container, dumps the schema,
# and removes the container.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SCHEMA_FILE="$SCRIPT_DIR/src/database/schema.sql"
TMP_FILE="$SCHEMA_FILE.tmp"

CONTAINER="gs-schema-sync-$$"
IMAGE="postgres:16-alpine"
DB_USER="sync_user"
DB_PASSWORD="sync_password"
DB_NAME="sync_db"

cleanup() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  rm -f "$TMP_FILE"
}
trap cleanup EXIT

echo "temp postgres ($IMAGE)..."
docker run -d --name "$CONTAINER" \
  -e POSTGRES_USER="$DB_USER" \
  -e POSTGRES_PASSWORD="$DB_PASSWORD" \
  -e POSTGRES_DB="$DB_NAME" \
  -p 127.0.0.1::5432 \
  "$IMAGE" >/dev/null

PORT="$(docker port "$CONTAINER" 5432/tcp | head -1 | cut -d: -f2)"

until docker exec "$CONTAINER" pg_isready -U "$DB_USER" -d "$DB_NAME" >/dev/null 2>&1; do
  sleep 1
done

(
  cd "$REPO_ROOT"
  GS_DATABASE_USER="$DB_USER" \
    GS_DATABASE_PASSWORD="$DB_PASSWORD" \
    GS_DATABASE_LOCATION="127.0.0.1" \
    GS_DATABASE_PORT="$PORT" \
    GS_DATABASE_NAME="$DB_NAME" \
    uv run alembic upgrade head
)

{
  echo "-- Schema dump of the ground-station database (pg_dump --schema-only)."
  echo "-- Source of truth for sqlc code generation. Generated from the Alembic migrations;"
  echo "-- Regenerate with: ./state-manager/sync-schema.sh"
  echo
  docker exec "$CONTAINER" pg_dump \
    -U "$DB_USER" -d "$DB_NAME" \
    --schema-only --no-owner --no-privileges |
    grep -v -E '^(SET |SELECT pg_catalog\.set_config|--|\\restrict |\\unrestrict )' |
    cat -s
} >"$TMP_FILE"

mv "$TMP_FILE" "$SCHEMA_FILE"
