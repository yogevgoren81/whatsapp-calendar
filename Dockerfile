FROM node:20-slim

WORKDIR /app

ENV TZ=Asia/Jerusalem

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["node", "dist/index.js"]
