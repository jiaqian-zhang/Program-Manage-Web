#!/usr/bin/env bash
set -euo pipefail
: "${PILOT_DB_PASSWORD:?Set PILOT_DB_PASSWORD}"
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres --set=app_password="$PILOT_DB_PASSWORD" <<'SQL'
CREATE ROLE pilot LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE pilot OWNER pilot;
SQL
