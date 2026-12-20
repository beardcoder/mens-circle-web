#!/bin/sh
set -e

export DATABASE_PATH="${DATABASE_PATH:-/data/mens-circle.db}"
data_dir="$(dirname "$DATABASE_PATH")"

# The container starts as root only to hand the data volume to `bun` (uid 1000): a
# volume first written by an older image belongs to root. Then the server runs as
# bun, never as root.
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$data_dir"
  if [ "$(stat -c %u "$data_dir")" != "1000" ] || find "$data_dir" ! -user 1000 -print -quit | grep -q .; then
    echo "→ Handing $data_dir to bun (uid 1000)"
    chown -R bun:bun "$data_dir"
  fi
  echo "→ Starting server on $HOST:$PORT as bun (db: $DATABASE_PATH)"
  exec setpriv --reuid=bun --regid=bun --init-groups /app/mens-circle
fi

if ! [ -w "$data_dir" ]; then
  echo "✗ $data_dir is not writable for $(id -un) (uid $(id -u))." >&2
  exit 1
fi

echo "→ Starting server on $HOST:$PORT (db: $DATABASE_PATH)"
exec /app/mens-circle
