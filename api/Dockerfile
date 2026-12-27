# syntax=docker/dockerfile:1.7
# Video library API (public playlist + admin uploads). Build from the repo root:
#   docker build -f api/Dockerfile .
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false
COPY api/package.json api/package-lock.json ./
# Production dependencies only, exactly as locked, without running install scripts.
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts --no-audit

FROM node:${NODE_VERSION}-alpine AS runtime
LABEL org.opencontainers.image.title="burger-api" \
      org.opencontainers.image.description="Video library API for Consume the borgor: playlist, admin uploads and YouTube links." \
      org.opencontainers.image.authors="Andrew (taghead)" \
      org.opencontainers.image.source="https://github.com/taghead/burger.andrewchander.com" \
      org.opencontainers.image.licenses="ISC"

# npm/corepack aren't needed at runtime: removing them shrinks the attack surface.
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
 && mkdir -p /data/media \
 && chown node:node /data/media

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    MEDIA_DIR=/data/media
COPY --from=deps --chown=root:root /app/node_modules ./node_modules
COPY --chown=root:root api/package.json ./
COPY --chown=root:root api/src ./src
COPY --chown=root:root api/migrations ./migrations
# The built-in playlist seeds an empty library on first start.
COPY --chown=root:root src/app/videos.json ./seed/videos.json

# Code is owned by root and read-only to the app user; only /data/media is writable.
USER 1000:1000
VOLUME ["/data/media"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3000/api/health"]
CMD ["node", "src/server.mjs"]
