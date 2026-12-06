#!/bin/sh
# Fetches the Tailwind CSS standalone CLI that build.rs runs (no Node needed).
# Pinned: raise TAILWIND_VERSION on purpose, together with CI and the Dockerfile.
set -eu

TAILWIND_VERSION="${TAILWIND_VERSION:-4.3.5}"
dir="$(cd "$(dirname "$0")/.." && pwd)/bin"

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) target=linux-x64 ;;
  Linux-aarch64 | Linux-arm64) target=linux-arm64 ;;
  Darwin-arm64) target=macos-arm64 ;;
  Darwin-x86_64) target=macos-x64 ;;
  *) echo "unsupported platform $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac

mkdir -p "$dir"
curl -fsSL -o "$dir/tailwindcss" "https://github.com/tailwindlabs/tailwindcss/releases/download/v$TAILWIND_VERSION/tailwindcss-$target"
chmod +x "$dir/tailwindcss"
"$dir/tailwindcss" --help | head -1
