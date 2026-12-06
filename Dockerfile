# syntax=docker/dockerfile:1

# Rust pinned to a minor version: a rebuild gets patches, never a new minor by surprise.
# Raise it on purpose (and the toolchain in CI) together.
ARG RUST_IMAGE=rust:1.97-slim-trixie
ARG RUNTIME_IMAGE=debian:trixie-slim

FROM ${RUST_IMAGE} AS build
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl ca-certificates cmake \
  && rm -rf /var/lib/apt/lists/*
# The Tailwind standalone CLI builds the stylesheet in build.rs (no Node).
COPY scripts/tailwind.sh scripts/tailwind.sh
RUN scripts/tailwind.sh
COPY . .
# A release build without the stylesheet would ship an unstyled site.
ENV REQUIRE_CSS=1
RUN --mount=type=cache,target=/usr/local/cargo/registry \
  --mount=type=cache,target=/app/target \
  cargo build --release --locked \
  && cp target/release/mens-circle /usr/local/bin/mens-circle

FROM ${RUNTIME_IMAGE}
# CA roots for SMTP and listmonk over TLS. Time zones are compiled into the binary.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --uid 1000 --user-group --no-create-home --home-dir /nonexistent app \
  && mkdir -p /data \
  && chown app:app /data
WORKDIR /app

COPY --from=build /usr/local/bin/mens-circle /usr/local/bin/mens-circle
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# The entrypoint starts as root only to hand /data to `app` (a volume created by an
# older image may belong to root or to Bun's uid 1000, which is the same uid), then
# runs the server as `app`. The reminders and the deletion of old registrations run
# inside the server.
ENV DATABASE_PATH=/data/mens-circle.db \
  HOST=0.0.0.0 \
  PORT=8090
VOLUME ["/data"]
EXPOSE 8090

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["mens-circle", "healthcheck"]

ENTRYPOINT ["docker-entrypoint.sh"]
