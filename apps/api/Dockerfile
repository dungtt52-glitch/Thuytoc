# ============================================================================
# THỦY TỘC API — Multi-Stage Production Dockerfile (NestJS + Prisma + WS /ws)
# Build context: repository root (e:\game\ca)
# ============================================================================
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/game-data/package.json packages/game-data/
COPY packages/game-core/package.json packages/game-core/
COPY apps/api/package.json apps/api/

RUN npm ci --workspace=@thuytoc/shared-types --workspace=@thuytoc/game-data --workspace=@thuytoc/game-core --workspace=@thuytoc/api

COPY packages ./packages
COPY apps/api ./apps/api

RUN npm run build -w @thuytoc/shared-types \
  && npm run build -w @thuytoc/game-data \
  && npm run build -w @thuytoc/game-core \
  && npm run db:generate -w @thuytoc/api \
  && npm run build -w @thuytoc/api

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/dist ./apps/api/dist

WORKDIR /app/apps/api
EXPOSE 3001

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
