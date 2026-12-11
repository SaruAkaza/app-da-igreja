FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY dist ./dist
COPY server ./server

USER node
ENV PORT=80
EXPOSE 80

CMD ["node", "server/node-server.mjs"]
