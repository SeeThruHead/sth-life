FROM oven/bun:1.4.2 AS build
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile --ignore-scripts --filter habits --filter wish-farm --filter suite
ARG VITE_POCKET_ID=true
ENV VITE_POCKET_ID=$VITE_POCKET_ID
RUN cd apps/habits && bun run build:client
RUN cd apps/wish-farm && bun run build:client

FROM oven/bun:1.4.2 AS production-dependencies
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile --ignore-scripts --production --filter suite --linker hoisted

FROM oven/bun:1.4.2-slim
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
COPY packages/ynab/fixtures packages/ynab/fixtures
COPY apps/habits/package.json apps/habits/
COPY apps/habits/src apps/habits/src
COPY --from=build /repo/apps/habits/dist/client apps/habits/dist/client
COPY apps/wish-farm/package.json apps/wish-farm/
COPY apps/wish-farm/src apps/wish-farm/src
COPY --from=build /repo/apps/wish-farm/dist/client apps/wish-farm/dist/client
COPY apps/suite/package.json apps/suite/
COPY apps/suite/src apps/suite/src
RUN mkdir /data && chown bun:bun /data
USER bun
WORKDIR /repo/apps/suite
ENV NODE_ENV=production DATA_DIR=/data CLIENTS_DIR=/repo/apps
EXPOSE 3001 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD bun -e 'const ok = await Promise.all([3001, 3002].map((port) => fetch(`http://127.0.0.1:${port}/healthz`).then((r) => r.ok, () => false))); process.exit(ok.every(Boolean) ? 0 : 1)'
CMD ["bun", "src/app/server.ts"]
