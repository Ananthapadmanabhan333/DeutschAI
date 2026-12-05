#!/bin/sh
# Uploads a Next.js build's browser source maps to Sentry, then deletes them so they are never
# served (docs/LAUNCH.md, "Error reporting"). Runs inside the web and admin image builds:
#
#   upload-sourcemaps.sh <dir with the built browser code, e.g. apps/web/.next/static>
#
# Uploads only when the build has a Sentry token (BuildKit secret "sentry_auth_token"),
# SENTRY_ORG and SENTRY_PROJECT; otherwise it only makes sure no .map file is left. Reports
# are matched to the maps by debug IDs, which `sourcemaps inject` writes into the code.
set -eu

dir="$1"
token_file="${SENTRY_TOKEN_FILE:-/run/secrets/sentry_auth_token}"
# Version 3 is the sentry-cli these commands belong to (4.x is a rewrite named `sentry`). Its
# binary comes from a platform package, so no install script downloads anything.
cli="@sentry/cli@3.8.3"

if [ -s "$token_file" ] && [ -n "${SENTRY_ORG:-}" ] && [ -n "${SENTRY_PROJECT:-}" ]; then
  if ! find "$dir" -name '*.map' | grep -q .; then
    echo "upload-sourcemaps: no .map files in $dir; was the build run with SOURCE_MAPS=true?" >&2
    exit 1
  fi
  SENTRY_AUTH_TOKEN="$(cat "$token_file")"
  export SENTRY_AUTH_TOKEN
  npx --yes "$cli" sourcemaps inject "$dir"
  npx --yes "$cli" sourcemaps upload \
    --org "$SENTRY_ORG" \
    --project "$SENTRY_PROJECT" \
    ${SENTRY_RELEASE:+--release "$SENTRY_RELEASE"} \
    "$dir"
  echo "upload-sourcemaps: uploaded to $SENTRY_ORG/$SENTRY_PROJECT"
else
  echo "upload-sourcemaps: skipped (no Sentry token, SENTRY_ORG or SENTRY_PROJECT)"
fi

find "$dir" -name '*.map' -delete
