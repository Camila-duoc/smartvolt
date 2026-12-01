# Imagen del microservicio SmartVolt (Node.js + SQLite).
# El contexto de build es la raíz del repositorio, así funciona igual con
# docker compose, Render y Railway.

FROM node:24-alpine

WORKDIR /app

# Variables por defecto. En Render/Railway se pueden sobrescribir.
ENV NODE_ENV=production \
    PORT=8080 \
    DB_PATH=/data/smartvolt.db \
    SEED_DEMO=false

# Sólo copiamos lo necesario: package.json y el código fuente.
# No hay dependencias externas, por lo que no hace falta npm install.
COPY backend/package.json ./package.json
COPY backend/src ./src

# Usuario sin privilegios y carpeta del volumen.
RUN addgroup -S smartvolt && adduser -S smartvolt -G smartvolt \
    && mkdir -p /data && chown -R smartvolt:smartvolt /app /data
USER smartvolt

VOLUME ["/data"]
EXPOSE 8080

CMD ["node", "src/server.js"]
