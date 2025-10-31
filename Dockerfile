FROM node:22-alpine

WORKDIR /app

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

COPY package.json ./
RUN npm install --production && npm cache clean --force

COPY server.js ./
COPY static ./static

USER nodejs

EXPOSE 3000

CMD ["npm", "start"]

