# Multi-stage build para otimizar o tamanho da imagem

# Stage 1: Build do Frontend
FROM node:18-alpine AS frontend-build

WORKDIR /app/frontend

# Copiar package files
COPY frontend/package*.json ./

# Instalar dependências
RUN npm ci --only=production

# Copiar código fonte
COPY frontend/ ./

# Build da aplicação
RUN npm run build:ci

# Stage 2: Setup do Backend
FROM node:18-alpine AS backend-setup

WORKDIR /app/backend

# Copiar package files
COPY backend/package*.json ./

# Instalar dependências
RUN npm ci --only=production

# Copiar código fonte
COPY backend/ ./

# Stage 3: Imagem final
FROM node:18-alpine AS production

# Instalar dependências do sistema
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    freetype-dev \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    && rm -rf /var/cache/apk/*

# Configurar Puppeteer para usar Chromium instalado
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Criar usuário não-root
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

WORKDIR /app

# Copiar backend
COPY --from=backend-setup --chown=nextjs:nodejs /app/backend ./backend

# Copiar build do frontend
COPY --from=frontend-build --chown=nextjs:nodejs /app/frontend/build ./frontend/build

# Criar diretórios necessários
RUN mkdir -p /app/backend/uploads /app/backend/logs
RUN chown -R nextjs:nodejs /app

# Mudar para usuário não-root
USER nextjs

# Expor porta
EXPOSE 3001

# Variáveis de ambiente
ENV NODE_ENV=production
ENV PORT=3001

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node backend/healthcheck.js

# Comando de inicialização
CMD ["node", "backend/server.js"]