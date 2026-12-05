# syntax=docker/dockerfile:1.7
# Production image for the admin app (ADR-017): Next.js standalone server, non-root.
# Build from the repository root:
#   docker build -f apps/admin/Dockerfile \
#     --build-arg NEXT_PUBLIC_API_URL=https://api.example.com \
#     --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co \
#     --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key> \
#     --build-arg APP_ENV=staging -t deutschai-admin .
# NEXT_PUBLIC_* values are compiled into the browser code and the CSP, so each environment
# gets its own build. Publishable keys only: never pass a secret here.

ARG NODE_IMAGE=node:24-bookworm-slim

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

# Dependencies of this app and the workspace packages it uses, cached until a manifest or the
# lockfile changes.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/admin/package.json apps/admin/
COPY packages/api-client/package.json packages/api-client/
COPY packages/design-tokens/package.json packages/design-tokens/
COPY packages/domain/package.json packages/domain/
COPY packages/logger/package.json packages/logger/
COPY packages/tsconfig/package.json packages/tsconfig/
COPY packages/ui/package.json packages/ui/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store --filter "@deutschai/admin..."

FROM deps AS build
COPY packages packages
COPY apps/admin apps/admin
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ARG NEXT_PUBLIC_SUPABASE_URL=
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
# Error tracking (docs/LAUNCH.md): empty turns it off. The version labels the reports.
ARG NEXT_PUBLIC_SENTRY_DSN=
ARG NEXT_PUBLIC_APP_VERSION=
ARG APP_ENV=production
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    NEXT_PUBLIC_APP_VERSION=$NEXT_PUBLIC_APP_VERSION \
    NEXT_PUBLIC_APP_ENV=$APP_ENV \
    APP_ENV=$APP_ENV \
    NODE_ENV=production \
    NEXT_OUTPUT_STANDALONE=true
# Source maps for error reports (docs/LAUNCH.md): with the BuildKit secret "sentry_auth_token"
# and SENTRY_ORG / SENTRY_PROJECT, the build makes browser source maps, uploads them to Sentry
# and deletes them; without, none are made. Maps are never served.
ARG SENTRY_ORG=
ARG SENTRY_PROJECT=
COPY scripts/upload-sourcemaps.sh scripts/
RUN --mount=type=secret,id=sentry_auth_token     if [ -s /run/secrets/sentry_auth_token ] && [ -n "$SENTRY_ORG" ] && [ -n "$SENTRY_PROJECT" ]; then       export SOURCE_MAPS=true;     fi     && pnpm --filter @deutschai/admin build && mkdir -p apps/admin/public     && SENTRY_RELEASE="$NEXT_PUBLIC_APP_VERSION" sh scripts/upload-sourcemaps.sh apps/admin/.next/static

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3001 \
    HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/admin/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=build --chown=node:node /repo/apps/admin/public ./apps/admin/public
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/').then(r => process.exit(r.status < 500 ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "apps/admin/server.js"]
