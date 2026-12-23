# syntax=docker/dockerfile:1

ARG BUN_IMAGE=oven/bun:1.5-slim
ARG RUNTIME_IMAGE=debian:trixie-slim

FROM ${BUN_IMAGE} AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile
COPY . .
RUN bun run compile

FROM ${RUNTIME_IMAGE}
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates tzdata \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --gid 1000 bun \
  && useradd --uid 1000 --gid bun --no-create-home --shell /usr/sbin/nologin bun \
  && mkdir -p /data \
  && chown bun:bun /data
ENV TZ=Europe/Berlin NODE_ENV=production HOST=0.0.0.0 PORT=8090
WORKDIR /app
COPY --from=build /app/build/mens-circle /app/mens-circle

ARG PUBLIC_SITE_URL
ARG PUBLIC_UMAMI_ID
ARG PUBLIC_UMAMI_ENDPOINT
ENV PUBLIC_SITE_URL=$PUBLIC_SITE_URL PUBLIC_UMAMI_ID=$PUBLIC_UMAMI_ID PUBLIC_UMAMI_ENDPOINT=$PUBLIC_UMAMI_ENDPOINT

ENV DATABASE_PATH=/data/mens-circle.db
VOLUME ["/data"]
EXPOSE 8090

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["/app/mens-circle", "--health"]

USER bun
ENTRYPOINT ["/app/mens-circle"]
