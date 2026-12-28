#!/bin/sh
# Validates runtime settings, writes /config.json and the CSP connect-src, then
# starts nginx. Refuses to start on anything unsafe instead of serving it.
set -eu

RUNTIME_DIR=/tmp/runtime
SUPABASE_URL="${SUPABASE_URL:-}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-}"
# Comma/space separated IPs or CIDRs of reverse proxies allowed to set X-Forwarded-For.
TRUSTED_PROXIES="${TRUSTED_PROXIES:-}"
# Optional self-hosted services (docker-compose.yml): the local auth server, used
# only when SUPABASE_URL is empty, and the video library API.
LOCAL_AUTH_URL="${LOCAL_AUTH_URL:-}"
API_URL="${API_URL:-}"
MAX_UPLOAD_MB="${MAX_UPLOAD_MB:-500}"
# Docker's embedded DNS, so upstream containers may start after nginx.
NGINX_RESOLVER="${NGINX_RESOLVER:-127.0.0.11}"

fail() {
  echo "burger: $*" >&2
  exit 64
}

mkdir -p "$RUNTIME_DIR"
umask 022

connect=""
if [ -n "$SUPABASE_URL" ] || [ -n "$SUPABASE_ANON_KEY" ]; then
  if [ -z "$SUPABASE_URL" ] || [ -z "$SUPABASE_ANON_KEY" ]; then
    fail "set both SUPABASE_URL and SUPABASE_ANON_KEY, or neither (accounts disabled)"
  fi

  SUPABASE_URL="${SUPABASE_URL%/}"
  if printf '%s' "$SUPABASE_URL" | grep -Eq '^https://[A-Za-z0-9.-]{1,253}(:[0-9]{1,5})?$'; then
    ws_url="wss://${SUPABASE_URL#https://}"
  elif printf '%s' "$SUPABASE_URL" | grep -Eq '^http://(localhost|127\.0\.0\.1)(:[0-9]{1,5})?$'; then
    ws_url="ws://${SUPABASE_URL#http://}"
  else
    fail "SUPABASE_URL must be an https:// origin with no path (http:// only for localhost)"
  fi

  # Validate key length separately (BusyBox grep has limited
  # support for interval repetition).
  key_length=${#SUPABASE_ANON_KEY}

  if [ "$key_length" -lt 20 ] || [ "$key_length" -gt 2048 ]; then
    fail "SUPABASE_ANON_KEY has an unexpected length"
  fi

  printf '%s' "$SUPABASE_ANON_KEY" | grep -Eq '^[A-Za-z0-9._-]+$' \
    || fail "SUPABASE_ANON_KEY has unexpected characters"

  case "$SUPABASE_ANON_KEY" in
    sb_secret_*) fail "SUPABASE_ANON_KEY is a secret key; use the anon/publishable key" ;;
  esac

  # Legacy JWT keys: the payload's role must be anon, never service_role.
  if [ "$(printf '%s' "$SUPABASE_ANON_KEY" | tr -cd '.' | wc -c | tr -d ' ')" -eq 2 ]; then
    payload=$(printf '%s' "$SUPABASE_ANON_KEY" | cut -d. -f2 | tr '_-' '/+')
    while [ $(( ${#payload} % 4 )) -ne 0 ]; do payload="${payload}="; done
    claims=$(printf '%s' "$payload" | base64 -d 2>/dev/null || true)
    if printf '%s' "$claims" | grep -q '"role"'; then
      printf '%s' "$claims" | grep -Eq '"role" *: *"anon"' \
        || fail "SUPABASE_ANON_KEY is not an anon key (refusing to expose it to browsers)"
    fi
  fi

  connect="$SUPABASE_URL $ws_url"
fi

# Real client IPs behind a reverse proxy (so rate limits apply per visitor).
realip=""
if [ -n "$TRUSTED_PROXIES" ]; then
  for proxy in $(printf '%s' "$TRUSTED_PROXIES" | tr ',' ' '); do
    if printf '%s' "$proxy" | grep -Eq '^([0-9]{1,3}\.){3}[0-9]{1,3}(/([0-9]|[12][0-9]|3[0-2]))?$' \
      || printf '%s' "$proxy" | grep -Eiq '^[0-9a-f:]*:[0-9a-f:.]*(/([0-9]{1,2}|1[01][0-9]|12[0-8]))?$'; then
      realip="${realip}set_real_ip_from ${proxy};
"
    else
      fail "TRUSTED_PROXIES entry '$proxy' is not an IP address or CIDR"
    fi
  done
  realip="${realip}real_ip_header X-Forwarded-For;
real_ip_recursive on;
"
fi

upstream_ok() { printf '%s' "$1" | grep -Eq '^http://[A-Za-z0-9.-]{1,253}:[0-9]{1,5}$'; }
[ -z "$LOCAL_AUTH_URL" ] || upstream_ok "$LOCAL_AUTH_URL" || fail "LOCAL_AUTH_URL must look like http://host:port"
[ -z "$API_URL" ] || upstream_ok "$API_URL" || fail "API_URL must look like http://host:port"
printf '%s' "$MAX_UPLOAD_MB" | grep -Eq '^[1-9][0-9]{0,4}$' || fail "MAX_UPLOAD_MB must be a whole number of megabytes"
printf '%s' "$NGINX_RESOLVER" | grep -Eq '^[0-9a-fA-F.:]{2,45}$' || fail "NGINX_RESOLVER must be an IP address"

# Hosted Supabase wins; otherwise the local auth server (same origin, under /login).
local_auth=""
if [ -z "$connect" ] && [ -n "$LOCAL_AUTH_URL" ]; then
  local_auth="$LOCAL_AUTH_URL"
fi

# Values were validated above, so they cannot break out of JSON or nginx syntax.
if [ -n "$local_auth" ]; then
  # "same-origin" tells the app to use /login/auth/v1 on this site. The local auth
  # server doesn't check API keys, so the key is only a placeholder.
  printf '{"supabaseUrl":"same-origin","supabaseAnonKey":"local-auth-no-key-needed"}\n' > "$RUNTIME_DIR/config.json"
else
  printf '{"supabaseUrl":"%s","supabaseAnonKey":"%s"}\n' "$SUPABASE_URL" "$SUPABASE_ANON_KEY" \
    > "$RUNTIME_DIR/config.json"
fi

admin_writes_off=1
[ -n "$local_auth$API_URL" ] && admin_writes_off=0
# shellcheck disable=SC2016  # these are nginx variables, not shell ones
{
  printf 'set $supabase_connect "%s";\n' "$connect"
  printf 'set $admin_writes_off "%s";\n' "$admin_writes_off"
  printf 'set $auth_upstream "%s";\n' "$local_auth"
  printf 'set $api_upstream "%s";\n' "$API_URL"
} > "$RUNTIME_DIR/nginx-vars.conf"
printf '%s' "$realip" > "$RUNTIME_DIR/realip.conf"

# Locations for the optional services (empty file when they are off).
{
  if [ -n "$local_auth$API_URL" ]; then
    printf 'resolver %s valid=10s ipv6=off;\nresolver_timeout 5s;\n' "$NGINX_RESOLVER"
  fi
  # When a service is off, its paths answer 404 instead of falling through to the
  # app's index.html (which would look like a working endpoint to scripts).
  if [ -n "$local_auth" ]; then
    sed 's/^/    /' /etc/nginx/snippets/local-auth.conf
  else
    printf '    location ^~ /login/auth/v1/ { return 404; }\n'
  fi
  if [ -n "$API_URL" ]; then
    sed -e 's/^/    /' -e "s/__MAX_UPLOAD_MB__/$((MAX_UPLOAD_MB + 1))/" /etc/nginx/snippets/api.conf
  else
    printf '    location ^~ /api/ { return 404; }\n    location ^~ /login/api/ { return 404; }\n    location ^~ /uploads/ { return 404; }\n'
  fi
} > "$RUNTIME_DIR/app-locations.conf"

if [ -n "$connect" ]; then
  echo "burger: sign-in via Supabase at $SUPABASE_URL"
elif [ -n "$local_auth" ]; then
  echo "burger: sign-in via the local auth server ($local_auth) at /login/auth/v1"
else
  echo "burger: sign-in disabled"
fi
[ -z "$API_URL" ] || echo "burger: video library API at $API_URL (uploads up to ${MAX_UPLOAD_MB} MB)"

if [ -n "$realip" ]; then
  echo "burger: trusting X-Forwarded-For from: $TRUSTED_PROXIES"
fi

exec "$@"
