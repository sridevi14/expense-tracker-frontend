# Stage 1: Build
FROM node:22-alpine AS builder
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the app (Vite inlines env variables at build time)
RUN npm run build

# Stage 2: Production (serve static files with Node)
FROM node:22-alpine
WORKDIR /app

# Install a lightweight static server
RUN npm install -g serve

# Copy built files from builder
COPY --from=builder /app/dist ./dist

# Expose port
EXPOSE 5173

# Serve static files
CMD ["serve", "-s", "dist", "-l", "5173"]