FROM node:24-slim
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm@11.25.0 && pnpm install --frozen-lockfile --prod --ignore-scripts
COPY src ./src
COPY config ./config
COPY miniapp ./miniapp
RUN mkdir /app/data && chown node:node /app/data
USER node
ENV DATA_DIR=/app/data
CMD ["node", "src/main.js"]
