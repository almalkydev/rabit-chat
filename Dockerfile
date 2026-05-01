FROM node:20-alpine AS build

WORKDIR /app

COPY server/package*.json ./server/
COPY server/tsconfig*.json ./server/
COPY server/nest-cli.json ./server/

RUN cd server && npm ci

COPY server ./server

RUN cd server && npm run build
RUN cd server && npm prune --omit=dev

FROM node:20-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build /app/server/package*.json ./server/
COPY --from=build /app/server/node_modules ./server/node_modules
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/nest-cli.json ./server/
COPY --from=build /app/server/tsconfig*.json ./server/

VOLUME ["/data"]

EXPOSE 3001

CMD ["node", "server/dist/main.js"]