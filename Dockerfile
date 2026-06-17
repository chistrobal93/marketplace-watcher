# Imagen para el VPS. patchright descarga su propio Chromium con --with-deps.
FROM node:22-bookworm-slim

WORKDIR /app

# Instala dependencias primero (mejor cacheo de capas). Se incluye tsx (runtime).
COPY package.json package-lock.json* ./
RUN npm ci

# Navegador + librerías del sistema para Chromium.
RUN npx patchright install --with-deps chromium

COPY . .

# Datos persistentes: BD SQLite + sesión del navegador (sobreviven a reinicios).
VOLUME ["/app/data"]

ENV NODE_ENV=production

# Aplica migraciones y arranca.
CMD ["sh", "-c", "npm run db:migrate && npm start"]
