# ============================================================================
# THỦY TỘC WEB — Multi-Stage Production Dockerfile (Vite React + Phaser 3 -> Nginx)
# Build context: repository root (e:\game\ca)
# ============================================================================
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/game-data/package.json packages/game-data/
COPY packages/game-core/package.json packages/game-core/
COPY apps/web/package.json apps/web/

RUN npm ci --workspace=@thuytoc/shared-types --workspace=@thuytoc/game-data --workspace=@thuytoc/game-core --workspace=@thuytoc/web

COPY packages ./packages
COPY apps/web ./apps/web

RUN npm run build -w @thuytoc/shared-types \
  && npm run build -w @thuytoc/game-data \
  && npm run build -w @thuytoc/game-core \
  && npm run build -w @thuytoc/web

FROM nginx:1.27-alpine AS runtime
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
