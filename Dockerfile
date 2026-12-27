# syntax=docker/dockerfile:1.7

# ---------- Build stage: compile the Angular app ----------
ARG NODE_VERSION=24
ARG NGINX_VERSION=1.29
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-alpine AS build

ENV CI=true \
    NG_CLI_ANALYTICS=false \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false

WORKDIR /app

# Install exactly what the lockfile says, without running any package install scripts.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts --no-audit

COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src
# Precompress static assets once (nginx serves the .gz via gzip_static). index.html is
# left alone because nginx rewrites its CSP nonce on every response.
RUN npm run build \
 && rm -f dist/burger/config.json \
 && find dist/burger -type f \( -name '*.js' -o -name '*.css' -o -name '*.txt' -o -name '*.svg' -o -name '*.ico' \) \
      -size +1k -exec gzip -9 -k -n {} +

# ---------- Runtime stage: static files behind a hardened, non-root nginx ----------
FROM nginxinc/nginx-unprivileged:${NGINX_VERSION}-alpine AS runtime

LABEL org.opencontainers.image.title="burger" \
      org.opencontainers.image.description="Consume the borgor: random burger clips. Hand-made in 2021, modernised with AI assistance in 2026." \
      org.opencontainers.image.authors="Andrew (taghead)" \
      org.opencontainers.image.source="https://github.com/taghead/burger.andrewchander.com" \
      org.opencontainers.image.licenses="ISC"

USER root
RUN apk upgrade --no-cache \
 && rm -rf /etc/nginx/conf.d /usr/share/nginx/html/* /docker-entrypoint.d /docker-entrypoint.sh \
 && mkdir -p /etc/nginx/snippets

COPY --chmod=0644 docker/nginx.conf            /etc/nginx/nginx.conf
COPY --chmod=0644 docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --chmod=0644 docker/proxy.conf docker/local-auth.conf docker/api.conf /etc/nginx/snippets/
COPY --chmod=0755 docker/entrypoint.sh         /usr/local/bin/burger-entrypoint
# Site files are owned by root and read-only to the nginx user.
COPY --from=build /app/dist/burger/ /usr/share/nginx/html/

# Leave the image as the unprivileged nginx user (uid 101).
USER 101:101

ENV SUPABASE_URL="" \
    SUPABASE_ANON_KEY=""

EXPOSE 8080
STOPSIGNAL SIGQUIT

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]

ENTRYPOINT ["/usr/local/bin/burger-entrypoint"]
CMD ["nginx", "-g", "daemon off;"]
