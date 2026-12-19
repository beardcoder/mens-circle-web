# syntax=docker/dockerfile:1

# Bun pinned to a minor version: a rebuild gets patches, never a new minor by surprise.
# Raise it on purpose (and in CI's setup-bun) together.
ARG BUN_IMAGE=oven/bun:1.5-slim

# The browser's files: the stylesheet, the site's script, fonts and images (dist/assets).
FROM ${BUN_IMAGE} AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM ${BUN_IMAGE} AS production-deps
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile --production

FROM ${BUN_IMAGE}
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates tzdata \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /data \
  && chown bun:bun /data
ENV TZ=Europe/Berlin NODE_ENV=production
WORKDIR /app

# The server runs from source (Bun reads TypeScript and JSX, tsconfig.json gives the paths).
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/tsconfig.json /app/server.ts ./
COPY --from=build /app/src ./src
COPY --from=build /app/public ./public
# Applied by src/server/db/client.ts when the database opens.
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/dist/assets ./dist/assets
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Read when the server starts, so build variables (Coolify) work as well as runtime ones.
# Analytics loads only when both Umami values are given.
ARG PUBLIC_SITE_URL
ARG PUBLIC_UMAMI_ID
ARG PUBLIC_UMAMI_ENDPOINT
ENV PUBLIC_SITE_URL=$PUBLIC_SITE_URL PUBLIC_UMAMI_ID=$PUBLIC_UMAMI_ID PUBLIC_UMAMI_ENDPOINT=$PUBLIC_UMAMI_ENDPOINT

# The entrypoint starts as root only to hand /data to bun (a volume created by an
# older image is root's), then runs the server as bun. The reminders and the
# deletion of old registrations run inside the server (scheduler.ts).
ENV DATABASE_PATH=/data/mens-circle.db
VOLUME ["/data"]
EXPOSE 8090

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "process.exit((await fetch('http://127.0.0.1:8090/health')).ok ? 0 : 1)"]

ENTRYPOINT ["docker-entrypoint.sh"]
