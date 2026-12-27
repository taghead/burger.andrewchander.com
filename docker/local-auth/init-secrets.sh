#!/bin/sh
# One-shot init container: creates random secrets the first time the stack starts
# and keeps them in the "secrets" volume. Nothing here is ever a default value.
set -eu
dir="${SECRETS_DIR:-/secrets}"
umask 022

gen() { head -c 48 /dev/urandom | base64 | tr -d '\n=+/' | cut -c1-40; }

for name in postgres_password auth_db_password api_db_password jwt_secret; do
  if [ ! -s "$dir/$name" ]; then
    gen > "$dir/$name"
    echo "secrets: created $name"
  fi
done

# The auth server (GoTrue) reads its secrets from this env file (auth -c ...).
if [ ! -s "$dir/auth.env" ]; then
  {
    printf 'GOTRUE_JWT_SECRET=%s\n' "$(cat "$dir/jwt_secret")"
    printf 'GOTRUE_DB_DATABASE_URL=postgres://auth_admin:%s@%s:5432/burger?search_path=auth&sslmode=disable\n' \
      "$(cat "$dir/auth_db_password")" "${DB_HOST:-db}"
  } > "$dir/auth.env"
  echo "secrets: created auth.env"
fi

# The API gets only its own database password, in a volume of its own: it never
# sees the JWT signing key (admins are created by the separate "setup" service).
api_dir="${API_SECRETS_DIR:-/api-secrets}"
if [ -d "$api_dir" ]; then
  cp "$dir/api_db_password" "$api_dir/db_password"
  chmod 0644 "$api_dir/db_password"
fi

# Readable inside the few containers that mount these volumes (db, auth, setup).
chmod 0644 "$dir"/*
