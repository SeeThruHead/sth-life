FROM oven/bun:1.4.2 AS build
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile --ignore-scripts --filter wish-farm
ARG VITE_POCKET_ID=true
ENV VITE_POCKET_ID=$VITE_POCKET_ID
RUN cd apps/wish-farm && bun run build:client

FROM oven/bun:1.4.2 AS production-dependencies
WORKDIR /repo
COPY . .
RUN bun install --frozen-lockfile --ignore-scripts --production --filter wish-farm --linker hoisted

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
COPY apps/wish-farm/package.json apps/wish-farm/
COPY apps/wish-farm/src apps/wish-farm/src
COPY --from=build /repo/apps/wish-farm/dist/client apps/wish-farm/dist/client
RUN mkdir /data && chown bun:bun /data
USER bun
WORKDIR /repo/apps/wish-farm
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data CLIENT_DIR=/repo/apps/wish-farm/dist/client SECURE_COOKIES=true OIDC_ENABLED=true
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s CMD bun -e 'const r = await fetch("http://127.0.0.1:3000/healthz"); process.exit(r.ok ? 0 : 1)'
CMD ["bun", "src/app/server.ts"]
