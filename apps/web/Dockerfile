# Multi-stage build run from the repo root (see docker-compose.yml-style
# `context: .`), since this is an npm workspace and the web client imports
# packages/core + packages/shared as source, not published packages.

FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/shared/package.json packages/shared/package.json
# Only the workspaces this build actually needs are present in the build
# context at this point (apps/desktop and apps/server aren't copied in), so
# npm only installs what @e-reader/web + @e-reader/core + @e-reader/shared
# require — no Electron, no Fastify/Postgres driver, etc.
RUN npm ci
COPY apps/web apps/web
COPY packages/core packages/core
COPY packages/shared packages/shared

# Vite bakes VITE_* variables into the built JS at build time, not runtime —
# unlike the server/desktop's DATABASE_URL-style env vars, this has to be a
# Docker build ARG (set as a "Build Arg" in Dokploy, not a regular env var)
# rather than something read from the container's environment at startup.
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build -w @e-reader/web

FROM nginx:1.27-alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
