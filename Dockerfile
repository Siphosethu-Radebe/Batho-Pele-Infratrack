# Batho Pele InfraTrack — Production Container (POPIA SA Data Residency Ready)
# Target Regions: AWS Cape Town (af-south-1) | Azure South Africa North | SITA Cloud

FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV TZ=Africa/Johannesburg
ENV PORT=4000
ENV CLOUD_REGION="af-south-1 (Cape Town)"

COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server

RUN mkdir -p /app/server/data /app/server/uploads /app/server/backups && chown -R node:node /app
USER node

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

CMD ["node", "server/index.js"]
