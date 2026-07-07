# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
COPY tsconfig.json ./
COPY packages/config/ ./packages/config/
COPY packages/shared/ ./packages/shared/
COPY apps/web/ ./apps/web/

RUN npm install --legacy-peer-deps
RUN npm run build --workspace=@fleet/shared
RUN npm run build --workspace=web

# Stage 2: Runner de Production
FROM node:20-alpine AS runner
WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/web/package*.json ./apps/web/

RUN npm install --omit=dev --legacy-peer-deps
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/web/.next ./apps/web/.next
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/package.json ./apps/web/package.json

ENV NODE_ENV=production
EXPOSE 3000

CMD ["npm", "run", "start", "--workspace=web"]
