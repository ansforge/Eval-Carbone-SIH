# .nvmrc is the source of truth, CI passes it: docker build --build-arg NODE_VERSION=$(cat .nvmrc) .
# The default only serves the linter and a bare build.
ARG NODE_VERSION=26.13.1

FROM node:${NODE_VERSION}-alpine AS build

WORKDIR /usr/src/app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/cache/pnpm \
    npm install -g --ignore-scripts corepack@0.36.0 \
    && corepack enable \
    && pnpm install --frozen-lockfile --store-dir /cache/pnpm
COPY . .
RUN pnpm build

FROM node:${NODE_VERSION}-alpine

WORKDIR /usr/src/app

ENV HOSTNAME=0.0.0.0
COPY --from=build /usr/src/app/.next/standalone ./
COPY --from=build /usr/src/app/.next/static ./.next/static
COPY --from=build /usr/src/app/public ./public

USER node

CMD ["node", "server.js"]
