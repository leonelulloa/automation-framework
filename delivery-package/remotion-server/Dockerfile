FROM node:20-slim

# Install ffmpeg with libass (needed for subtitle rendering)
RUN apt-get update && apt-get install -y \
    ffmpeg \
    libass-dev \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files and install dependencies
COPY package.json ./
RUN npm install --production

# Copy server files
COPY *.ts ./server/

EXPOSE 3100

# Environment variables (set via docker-compose or -e flags)
# RENDERER_API_KEY  — API key for authentication
# R2_ENDPOINT       — Cloudflare R2 S3-compatible endpoint
# R2_ACCESS_KEY     — R2 access key ID
# R2_SECRET_KEY     — R2 secret access key
# R2_BUCKET         — R2 bucket name
# R2_PUBLIC_URL     — Public URL for R2 bucket (https://pub-XXX.r2.dev)
# PORT              — Server port (default: 3100)

CMD ["npx", "tsx", "server/index.ts"]
