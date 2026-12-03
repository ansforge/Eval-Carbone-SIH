#!/bin/bash
# Postgres init hook: runs once, on an empty volume. Fails loudly — a partial restore is worse than none.
# Plain .sql dumps carry `OWNER TO <prod user>`: take them with --no-owner --no-acl, or use -Fc.
set -euo pipefail
for f in /dump/*; do
  echo "restoring $f"
  case "$f" in
    *.sql)    psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "$f" ;;
    *.sql.gz) gunzip -c "$f" | psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" ;;
    *)        pg_restore --no-owner --no-acl --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$f" ;;
  esac
done
