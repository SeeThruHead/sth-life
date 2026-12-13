FROM oven/bun:1.4.2 AS build
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile --ignore-scripts --filter habits --filter wish-farm --filter budget --filter ynab-connector --filter rewards --filter suite
ARG VITE_POCKET_ID=true
ENV VITE_POCKET_ID=$VITE_POCKET_ID
ARG STH_LIFE_COMMIT=unstamped
ENV STH_LIFE_COMMIT=$STH_LIFE_COMMIT
RUN cd apps/habits && bun run build:client
RUN cd apps/wish-farm && bun run build:client
RUN cd apps/budget && bun run build:client

FROM oven/bun:1.4.2 AS production-dependencies
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile --ignore-scripts --production --filter suite --linker hoisted

FROM oven/bun:1.4.2-slim
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
WORKDIR /repo
COPY --from=production-dependencies /repo/node_modules ./node_modules
COPY packages/kernel/package.json packages/kernel/
COPY packages/kernel/src packages/kernel/src
COPY packages/framework/package.json packages/framework/
COPY packages/framework/src packages/framework/src
COPY packages/platform/package.json packages/platform/
COPY packages/platform/src packages/platform/src
COPY packages/ynab/package.json packages/ynab/
COPY packages/ynab/src packages/ynab/src
COPY packages/budget-contract/package.json packages/budget-contract/
COPY packages/budget-contract/src packages/budget-contract/src
COPY packages/habits-contract/package.json packages/habits-contract/
COPY packages/habits-contract/src packages/habits-contract/src
COPY packages/wish-farm-contract/package.json packages/wish-farm-contract/
COPY packages/wish-farm-contract/src packages/wish-farm-contract/src
COPY packages/rewards-contract/package.json packages/rewards-contract/
COPY packages/rewards-contract/src packages/rewards-contract/src
COPY packages/habits/domain/package.json packages/habits/domain/
COPY packages/habits/domain/src packages/habits/domain/src
COPY apps/habits/package.json apps/habits/
COPY apps/habits/src apps/habits/src
COPY --from=build /repo/apps/habits/dist/client apps/habits/dist/client
COPY apps/wish-farm/package.json apps/wish-farm/
COPY apps/wish-farm/src apps/wish-farm/src
COPY --from=build /repo/apps/wish-farm/dist/client apps/wish-farm/dist/client
COPY apps/budget/package.json apps/budget/
COPY apps/budget/src apps/budget/src
COPY --from=build /repo/apps/budget/dist/client apps/budget/dist/client
COPY apps/ynab-connector/package.json apps/ynab-connector/
COPY apps/ynab-connector/src apps/ynab-connector/src
COPY apps/rewards/package.json apps/rewards/
COPY apps/rewards/src apps/rewards/src
COPY apps/suite/package.json apps/suite/
COPY apps/suite/src apps/suite/src
COPY apps/suite/tools/admin.ts apps/suite/tools/admin.ts
RUN printf '#!/bin/sh\nexec bun /repo/apps/suite/tools/admin.ts "$@"\n' > /usr/local/bin/sth-life && chmod 755 /usr/local/bin/sth-life
RUN mkdir /data && chown bun:bun /data
USER bun
WORKDIR /repo/apps/suite
ENV NODE_ENV=production DATA_DIR=/data CLIENTS_DIR=/repo/apps
EXPOSE 3001 3002 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD bun -e 'const ok = await Promise.all([3001, 3002, 3003, 3004, 3005].map((port) => fetch(`http://127.0.0.1:${port}/healthz`).then((r) => r.ok, () => false))); process.exit(ok.every(Boolean) ? 0 : 1)'
CMD ["bun", "src/app/server.ts"]
