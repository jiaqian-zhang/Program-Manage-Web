#!/usr/bin/env bash
set -euo pipefail
# Run on Linux through a systemd timer every 30 minutes. Requires pg_dump and restic.
: "${DATABASE_URL:?Set DATABASE_URL}"
: "${FILE_ROOT:?Set FILE_ROOT}"
: "${RESTIC_REPOSITORY:?Set encrypted offsite repository}"
: "${RESTIC_PASSWORD_FILE:?Set restic password file}"
: "${BACKUP_STAGING:?Set private staging directory}"
umask 077
mkdir -p "$BACKUP_STAGING"
staging=$(mktemp -d "$BACKUP_STAGING/gsai-XXXXXXXX")
trap 'rm -f -- "$staging/database.dump" "$staging/manifest.txt"; rmdir -- "$staging"' EXIT
pg_dump --dbname="$DATABASE_URL" --format=custom --file="$staging/database.dump"
printf 'schema=pilot\ncreated_utc=%s\n' "$(date -u +%FT%TZ)" > "$staging/manifest.txt"
restic backup --tag gsai-pilot "$staging/database.dump" "$staging/manifest.txt" "$FILE_ROOT"
restic forget --group-by host,tags --tag gsai-pilot --keep-hourly 168 --keep-daily 30 --prune
date -u +%FT%TZ > "$BACKUP_STAGING/last-success"
