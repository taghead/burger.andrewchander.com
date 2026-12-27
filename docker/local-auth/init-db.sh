#!/bin/sh
# Runs once when the PostgreSQL volume is first created (docker-entrypoint-initdb.d).
# Separate least-privilege roles and schemas for the auth server and the API.
set -eu
dir="${SECRETS_DIR:-/secrets}"
auth_pw="$(cat "$dir/auth_db_password")"
api_pw="$(cat "$dir/api_db_password")"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v auth_pw="$auth_pw" -v api_pw="$api_pw" <<'SQL'
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE ROLE auth_admin LOGIN PASSWORD :'auth_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE SCHEMA auth AUTHORIZATION auth_admin;
ALTER ROLE auth_admin SET search_path = auth;

CREATE ROLE burger_api LOGIN PASSWORD :'api_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE SCHEMA burger AUTHORIZATION burger_api;
ALTER ROLE burger_api SET search_path = burger;
SQL
echo "init-db: roles and schemas ready"
