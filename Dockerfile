# syntax=docker/dockerfile:1

# Bun pinned to a minor version: a rebuild gets patches, never a new minor by surprise.
# Raise it on purpose (and in CI's setup-bun) together. The runtime image is the
# Debian release the Bun image is built on, so the executable finds its glibc.
ARG BUN_IMAGE=oven/bun:1.5-slim
ARG RUNTIME_IMAGE=debian:trixie-slim

# The browser's files (dist/assets), then the server compiled to machine code with
# them inside (`bun run compile`, scripts/compile.ts): build/mens-circle.
FROM ${BUN_IMAGE} AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile
COPY . .
RUN bun run compile

# The image holds the executable and nothing else of the project: no Bun, no
# node_modules, no sources.
FROM ${RUNTIME_IMAGE}
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates tzdata \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --gid 1000 bun \
  && useradd --uid 1000 --gid bun --no-create-home --shell /usr/sbin/nologin bun \
  && mkdir -p /data \
  && chown bun:bun /data
# The server and its health probe (`--health`) both read HOST and PORT from here.
ENV TZ=Europe/Berlin NODE_ENV=production HOST=0.0.0.0 PORT=8090
WORKDIR /app
COPY --from=build /app/build/mens-circle /app/mens-circle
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

# The executable asks the running server for /health itself (server.ts, `--health`).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["/app/mens-circle", "--health"]

ENTRYPOINT ["docker-entrypoint.sh"]
