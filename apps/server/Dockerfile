# Multi-stage build run from the repo root (see docker-compose.yml's
# `context: .`), since this is an npm workspace and the server imports
# packages/shared as source, not a published package.

FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/package.json
COPY packages/shared/package.json packages/shared/package.json
# Only the workspaces this build actually needs are present in the build
# context at this point (apps/desktop and apps/web aren't copied in), so npm
# only installs what @e-reader/server + @e-reader/shared require.
RUN npm ci
COPY apps/server apps/server
COPY packages/shared packages/shared
RUN npm run build -w @e-reader/server

FROM node:22-alpine AS runtime
WORKDIR /repo
COPY --from=build /repo/node_modules node_modules
COPY --from=build /repo/apps/server/dist apps/server/dist
COPY --from=build /repo/apps/server/drizzle apps/server/drizzle
COPY --from=build /repo/apps/server/package.json apps/server/package.json
WORKDIR /repo/apps/server
EXPOSE 3001
CMD ["node", "dist/index.js"]
