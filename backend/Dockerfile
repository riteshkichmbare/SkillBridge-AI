FROM node:24-slim
# Prisma's migration tool needs OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json prisma.config.js ./
COPY prisma ./prisma
COPY src/core/config.js ./src/core/config.js
RUN npm ci
COPY . .
CMD ["sh", "-c", "npm run db:migrate && npm start"]
