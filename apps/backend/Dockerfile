# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app

# Copier les configurations monorepo et packages dépendants
COPY package*.json ./
COPY tsconfig.json ./
COPY packages/config/ ./packages/config/
COPY packages/shared/ ./packages/shared/
COPY apps/backend/ ./apps/backend/

# Installer toutes les dépendances et compiler
RUN npm install --legacy-peer-deps
RUN npm run build --workspace=@fleet/shared
RUN npm run build --workspace=backend

# Stage 2: Runner de Production
FROM node:20-alpine AS runner
WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/backend/package*.json ./apps/backend/

# Installer uniquement les dépendances de production
RUN npm install --omit=dev --legacy-peer-deps

# Récupérer les fichiers compilés du builder
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/backend/dist ./apps/backend/dist

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "apps/backend/dist/main.js"]
