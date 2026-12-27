FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server.mjs room.mjs rules.mjs ./
ENV NODE_ENV=production
USER node
CMD ["node", "server.mjs"]
