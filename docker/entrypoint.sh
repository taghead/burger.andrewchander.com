#!/bin/sh
# Validates runtime settings, writes /config.json and the CSP connect-src, then
# starts nginx. Refuses to start on anything unsafe instead of serving it.
set -eu

RUNTIME_DIR=/tmp/runtime
SUPABASE_URL="${SUPABASE_URL:-}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-}"
# Comma/space separated IPs or CIDRs of reverse proxies allowed to set X-Forwarded-For.
TRUSTED_PROXIES="${TRUSTED_PROXIES:-}"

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

  printf '%s' "$SUPABASE_ANON_KEY" | grep -Eq '^[A-Za-z0-9._-]{20,2048}$' \
    || fail "SUPABASE_ANON_KEY has an unexpected format"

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

# Values were validated above, so they cannot break out of JSON or nginx syntax.
printf '{"supabaseUrl":"%s","supabaseAnonKey":"%s"}\n' "$SUPABASE_URL" "$SUPABASE_ANON_KEY" \
  > "$RUNTIME_DIR/config.json"
# shellcheck disable=SC2016  # $supabase_connect is an nginx variable, not a shell one
printf 'set $supabase_connect "%s";\n' "$connect" > "$RUNTIME_DIR/nginx-vars.conf"
printf '%s' "$realip" > "$RUNTIME_DIR/realip.conf"

if [ -n "$connect" ]; then
  echo "burger: accounts enabled for $SUPABASE_URL"
else
  echo "burger: accounts disabled (no Supabase configured)"
fi

if [ -n "$realip" ]; then
  echo "burger: trusting X-Forwarded-For from: $TRUSTED_PROXIES"
fi

exec "$@"
