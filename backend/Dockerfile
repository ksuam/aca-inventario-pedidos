# Imagen de la API de StockPyme. Node 26 es la versión LTS activa (igual que en desarrollo).
# Etapa 1: compilar
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# Etapa opcional "seed": tiene las dependencias de desarrollo para cargar los datos iniciales.
# Uso: docker build --target seed -t stockpyme-seed . && docker run --rm --env-file api.env stockpyme-seed
FROM build AS seed
ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/certs/rds-global-bundle.pem
CMD ["npx", "prisma", "db", "seed"]

# Quitar dependencias de desarrollo antes de la imagen final.
FROM build AS prune
RUN npm prune --omit=dev

# Etapa final: ejecutar (solo dependencias de producción y código compilado)
FROM node:26-alpine
ENV NODE_ENV=production PRISMA_HIDE_UPDATE_MESSAGE=1
WORKDIR /app
COPY --from=prune --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --chown=node:node package.json prisma.config.ts ./
# Certificados de RDS para validar la conexión TLS (descargados de AWS al construir).
ADD --chown=node:node https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/certs/rds-global-bundle.pem
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:3000/api/v1/health || exit 1
# Aplica migraciones pendientes y arranca la API.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main.js"]
