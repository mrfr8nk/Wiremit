FROM --platform=linux/amd64 node:22-bookworm-slim

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies
RUN npm install --omit=dev

# Copy application source
COPY src ./src

EXPOSE 3000

CMD ["node", "src/server.js"]
