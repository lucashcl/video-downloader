FROM node:lts-alpine AS base

WORKDIR /app

COPY package.json package-lock.json ./
COPY api/package.json api/package.json

FROM base AS build

RUN npm ci --workspace api

COPY . .

RUN npm run build --workspace api

FROM node:lts-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

RUN apk add --no-cache yt-dlp

COPY package.json package-lock.json ./
COPY api/package.json api/package.json

RUN npm ci --omit=dev --workspace api

COPY --from=build /app/api/dist ./api/dist

WORKDIR /app/api

VOLUME [ "/app/downloads" ]

ENV DOWNLOADS_DIR=/app/downloads

EXPOSE 3000

CMD ["node", "dist/index.js"]
