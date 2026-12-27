#!/usr/bin/env bash
# Starts the full self-hosted stack and creates (or updates) an admin account.
#
#   ./setup.sh                          # asks for an email and password
#   ./setup.sh --email you@example.com  # asks only for the password
#   ./setup.sh --list                   # lists admins
#   ./setup.sh --remove you@example.com # takes away admin rights
#
# The password is read without echo and passed to the setup container on stdin,
# never as an argument or environment variable (those show up in `ps`/`docker inspect`).
# With SUPABASE_URL set in .env, the account must already exist in your Supabase
# project: this only marks its email as an admin.
set -euo pipefail
cd "$(dirname "$0")"

die() { printf 'setup: %s\n' "$*" >&2; exit 1; }
say() { printf '\033[1m%s\033[0m\n' "$*"; }

command -v docker >/dev/null || die "Docker isn't installed: see https://docs.docker.com/get-docker/"
docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is needed (the 'docker compose' command)."

compose() { docker compose "$@"; }

email="" action="create"
while [ $# -gt 0 ]; do
  case "$1" in
    --email) email="${2:-}"; shift 2 ;;
    --email=*) email="${1#*=}"; shift ;;
    --list) action="list"; shift ;;
    --remove) action="remove"; email="${2:-}"; shift 2 ;;
    --build) export BUILD=1; shift ;;
    -h|--help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "unknown option: $1 (try --help)" ;;
  esac
done

# Pull the published images; fall back to building them here (e.g. a fork whose
# images aren't published yet, or no internet access to ghcr.io).
say "Starting the stack…"
if [ "${BUILD:-}" = 1 ] || ! compose pull --quiet burger api 2>/dev/null; then
  echo "Building the images locally (this takes a few minutes the first time)…"
  compose build burger api
  compose --profile setup build setup 2>/dev/null || true
fi
compose up -d

# Wait for the long-running services' health checks (the "secrets" one-off exits by design).
printf 'Waiting for the services to be healthy'
for _ in $(seq 1 90); do
  unhealthy=0
  for svc in db auth api burger; do
    id="$(compose ps -q "$svc")"
    status="$( [ -n "$id" ] && docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" 2>/dev/null || echo missing)"
    [ "$status" = healthy ] || unhealthy=1
  done
  [ "$unhealthy" = 0 ] && break
  printf '.'; sleep 2
done
echo
if [ "$unhealthy" != 0 ]; then
  compose ps
  die "the stack didn't become healthy in 3 minutes; see: docker compose logs auth api db"
fi

run_setup() { compose --profile setup run --rm --no-deps -T setup "$@"; }

case "$action" in
  list) run_setup --list; exit 0 ;;
  remove)
    [ -n "$email" ] || die "usage: ./setup.sh --remove you@example.com"
    run_setup --remove "$email"; exit 0 ;;
esac

if [ -z "$email" ]; then
  read -r -p "Admin email: " email
fi
case "$email" in
  *@*.*) ;;
  *) die "that doesn't look like an email address" ;;
esac

if grep -qsE '^SUPABASE_URL=.+' .env; then
  say "Marking $email as an admin (sign-in is handled by your Supabase project)…"
  printf '\n' | run_setup --email "$email"
else
  while :; do
    read -r -s -p "Password (at least 10 characters): " pw; echo
    [ "${#pw}" -ge 10 ] || { echo "Too short, try again."; continue; }
    read -r -s -p "Same password again: " pw2; echo
    [ "$pw" = "$pw2" ] && break
    echo "Those didn't match, try again."
  done
  unset pw2
  printf '%s\n' "$pw" | run_setup --email "$email"
  unset pw
fi

port="$(grep -sE '^PORT=' .env | tail -n1 | cut -d= -f2)"
site="$(grep -sE '^SITE_URL=' .env | tail -n1 | cut -d= -f2)"
site="${site:-http://localhost:${port:-8080}}"
echo
say "Done."
echo "  Site:   $site"
echo "  Admin:  $site/login"
echo "  Emails: http://localhost:8025  (password-reset emails land here unless SMTP_* is set)"
echo
echo "Tip: put /login* behind Cloudflare Zero Trust (or any SSO proxy) for a second lock on the admin area."
