FROM node:24-slim

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci --omit=optional || npm install

# Copy application source (includes product images, uploads, and seeded data)
COPY . .

# Build React frontend into server/public
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3168

EXPOSE 3168

CMD ["node", "server/index.js"]
